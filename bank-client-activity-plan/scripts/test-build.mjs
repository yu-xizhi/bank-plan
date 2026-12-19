import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync, execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('../', import.meta.url))
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'salon-test-'))
const input = path.join(tmp, 'input')
const full = process.argv.includes('--full')
let seq = 0
try {
  fs.cpSync(path.join(root, 'examples/日历'), input, { recursive: true })
  const json = path.join(input, 'event.json')
  const original = JSON.parse(fs.readFileSync(json))
  const build = (change = () => {}, err, exportAll = false) => {
    const e = structuredClone(original)
    change(e)
    fs.writeFileSync(json, JSON.stringify(e))
    const dir = path.join(tmp, 'result' + ++seq)
    const r = spawnSync(
      process.execPath,
      [path.join(root, 'scripts/build.mjs'), json, dir, ...(exportAll ? ['--pptx', '--png'] : [])],
      { encoding: 'utf8' },
    )
    if (err) {
      assert.notEqual(r.status, 0)
      assert.match(r.stderr, err)
      assert(!fs.existsSync(dir))
      return
    }
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stderr, /640×640/)
    const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8')
    const index = read('开始使用.html')
    assert.equal((index.match(/<a href=/g) || []).length, exportAll ? 13 : 11)
    for (const [, href] of index.matchAll(/<a href="([^"]+)"/g))
      assert(fs.existsSync(path.join(dir, decodeURI(href))))
    for (const group of ['银行', '客户', '内部'])
      for (const f of fs.readdirSync(path.join(dir, group))) {
        if (!/\.(html|svg)$/.test(f)) continue
        const s = read(group + '/' + f)
        if (group !== '内部') {
          assert.doesNotMatch(
            s,
            /活动工具设计|Designed by 小于|内部执行手册|获客目标|knownSubtotal|必讲|可略|演讲备注|unitPrice/,
          )
          for (const item of [e.answer, ...e.slides.map((row) => row[7])]) assert(!s.includes(item.length < 8 ? '>' + item + '<' : item))
        }
        for (const [, js] of s.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(js)
      }
    const html = read('内部/内部执行手册.html')
    const data = JSON.parse(html.match(/id="plan-data" type="application\/json">(.*?)<\/script>/)[1])
    const csv = read('内部/费用明细.csv')
    for (const row of csv.split('\r\n')) assert.equal(row.split(',').length, 7)
    return { read, html, budget: data.budget, csv, dir }
  }
  const demo = build(undefined, undefined, full)
  assert.equal(demo.budget.total, 229)
  assert.match(demo.read('内部/邀约与主持.txt'), /14:00/)
  const group = build((e) => {
    e.clients = 26
    e.agenda.forEach((row) => {
      for (const j of [0, 1]) row[j] = row[j].replace('14:', '15:')
    })
  })
  assert.equal(group.budget.total, 277)
  assert.deepEqual(
    group.budget.items.map((item) => item.quantity),
    [28, 29, 1, 28],
  )
  assert.deepEqual(
    [...group.read('内部/到场登记-A4.html').matchAll(/<tbody>(.*?)<\/tbody>/g)].map(
      (m) => m[1].match(/<tr>/g).length,
    ),
    [18, 8],
  )
  assert.match(group.read('客户/随堂练习-A4.html'), /28 份/)
  assert.match(group.read('内部/邀约与主持.txt'), /15:00/)
  const safe = build((e) => {
    e.slides[0][2] = e.value[0] = '余额小于 500 元'
  })
  for (const f of ['银行/银行沟通方案.html', '客户/现场主课件.html'])
    assert.match(safe.read(f), /余额小于 500 元/)
  build((e) => (e.slides[0][2] = '活动工具设计 · 小于'), /移除内部信息/)
  build((e) => (e.value[0] = e.slides[1][7]), /移除内部信息/)
  build((e) => {
    e.answer = '1'
    e.registration = e.invite[3].split('｜')[1]
  })
  build((e) => {
    e.answer = '是'
    e.value[0] = '是'
  }, /移除内部信息/)
  const pending = build((e) => Object.assign(e.budget.items[0], { status: 'pending', unitPrice: null }))
  assert.equal(pending.budget.total, null)
  assert.match(pending.html, /预计合计　待询价/)
  assert.match(pending.csv, /预计合计,,,待询价,,,/)
  const title = '家庭财务规划'.repeat(3) + '课堂'
  const extreme = build((e) =>
    Object.assign(e, {
      title,
      date: '2026年12月26日周六',
      qr: e.images[0].file,
      exerciseRows: 6,
      columns: ['一', '二', '三'],
      exercisePrompt: '从这里开始',
      feedbackOptions: ['满意', '一般'],
    }),
  )
  const poster = extreme.read('客户/邀约海报.svg')
  const fields = [
    ...poster.matchAll(/<text x="(\d+)" y="(\d+)" font-size="(\d+)"[^>]*>([^<]*)<\/text>/g),
  ]
  const titles = fields.filter((m) => Number(m[3]) >= 68)
  assert.equal(titles.map((x) => x[4]).join(''), title)
  assert(titles.length <= 2)
  assert(poster.includes(original.partner) && poster.includes(original.risk))
  assert(poster.includes('width="170" height="170"'))
  for (const m of fields) {
    assert(Number(m[2]) + Number(m[3]) * 0.25 <= 1920)
    for (const n of fields)
      if (n !== m && m[1] === n[1] && Number(m[2]) >= Number(n[2]))
        assert(Number(m[2]) - Number(n[2]) >= Number(m[3]), '海报行重叠')
  }
  const sheet = extreme.read('客户/随堂练习-A4.html')
  assert.equal(sheet.match(/<tr>/g).length, 7)
  assert.match(sheet, /从这里开始/)
  assert.match(extreme.read('客户/匿名反馈-A4.html'), /满意/)
  fs.writeFileSync(path.join(input, 'bad.jpg'), '0')
  build((e) => (e.images[0].file = 'bad.jpg'), /过短/)
  if (full) {
    const xml = (dir, name) =>
      execFileSync('unzip', ['-p', path.join(dir, '内部/主课件-含演讲者备注.pptx'), name], {
        encoding: 'utf8',
      })
    assert.match(xml(demo.dir, 'ppt/notesSlides/notesSlide1.xml'), /1 分钟 · 必讲\r?\n\r?\n请大家/)
    assert.match(xml(demo.dir, 'ppt/slides/slide1.xml'), /135000/)
    const png = fs.readFileSync(path.join(demo.dir, '客户/邀约海报.png'))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920])
    const chart = build((e) => (e.images[0].fit = 'contain'), undefined, true)
    assert.match(chart.read('客户/现场主课件.html'), /<img class="contain"/)
    assert.match(xml(chart.dir, 'ppt/slides/slide1.xml'), /srcRect[^>]*="-\d+/)
  }
  console.log(seq + ' regression builds passed' + (full ? ' with PNG and PPTX' : ' (offline)'))
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
