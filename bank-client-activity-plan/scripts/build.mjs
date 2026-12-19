// Node 18+, offline. Never fetch assets or evaluate case data.
import fs from 'node:fs'
import path from 'node:path'
import { validate } from './validate-plan.mjs'
import { createRequire } from 'node:module'
import { dimensions, makePoster } from './poster.mjs'
import { renderPlan } from './plan.mjs'
import { deck, printForms, entrance } from './pages.mjs'
const [file, out, ...flags] = process.argv.slice(2)
const assert = (c, m) => {
  if (!c) throw Error(m)
}
assert(file && out, 'node scripts/build.mjs event.json 新目录 [--pptx] [--png]')
const e = JSON.parse(fs.readFileSync(file, 'utf8')),
  base = fs.realpathSync(path.dirname(file))
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const txt = (s) => esc(s).replaceAll('\n', '<br>')
const filled = (s) => typeof s === 'string' && s.trim() && !/TODO|待填写|请在此|待讲师补充|\{\{/.test(s)
const lines = (a) => a.map((s) => '<p>' + txt(s) + '</p>').join('')
const table = (heads, rows, safe = false) =>
  '<div class="scroll"><table><thead><tr>' +
  heads.map((x) => '<th>' + esc(x) + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows
    .map((r) => '<tr>' + r.map((x) => '<td>' + (safe ? x : txt(x)) + '</td>').join('') + '</tr>')
    .join('') +
  '</tbody></table></div>'
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const pad = (n) => String(n).padStart(2, '0')
const files = new Map(),
  put = (key, data) => files.set(key, data)
assert(!fs.existsSync(out) || !fs.readdirSync(out).length, '请指定空目录，避免覆盖旧稿')
for (const k of 'title tag promise takeaway place date partner sharedBudget registration risk short answer'.split(
  ' ',
))
  assert(filled(e[k]), '缺少 ' + k)
for (const k of 'agenda value roles confirmations preparation host invite faq followup materials slides exercise columns images'.split(
  ' ',
))
  assert(
    Array.isArray(e[k]) &&
      e[k].length &&
      (['agenda', 'slides', 'images'].includes(k) || e[k].every(filled)),
    '检查 ' + k,
  )
assert(typeof e.demo === 'boolean', '需明确是否演练')
const sizes = []
function raster(file, i) {
  assert(filled(file), '请提供本地图片路径')
  const p = fs.realpathSync(path.resolve(base, file))
  assert(p.startsWith(base + path.sep) && /\.(png|jpe?g)$/i.test(p), '仅接受活动目录中的本地 PNG/JPEG')
  const b = fs.readFileSync(p)
  assert(b.length >= 4, '图片文件过短')
  const [type, w, h] = dimensions(b)
  assert(w > 0 && h > 0, '无效图片尺寸')
  if (i != null) {
    sizes[i] = { w, h }
    if (Math.min(w, h) < 800 || Math.abs(w / h - 1) > 0.1)
      console.warn(
        file + ' 为 ' + w + '×' + h + '，生产配图建议短边 ≥1024px、接近 1:1，图表请使用 contain',
      )
  }
  return 'data:image/' + type + ';base64,' + b.toString('base64')
}
const media = e.images.map(({ file, source, alt, fit = 'cover' }, i) => {
  assert(filled(source) && filled(alt) && ['contain', 'cover'].includes(fit), '检查图片来源、说明、fit')
  return raster(file, i)
})
const qr = e.qr ? raster(e.qr) : null
const img = (i) =>
  '<img class="' +
  (e.images[i].fit || 'cover') +
  '" alt="' +
  esc(e.images[i].alt) +
  '" src="' +
  media[i] +
  '">'
assert(
  e.agenda.every((r) => r.slice(0, 2).every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))),
  '时间使用同日 HH:MM',
)
const a = e.agenda.map(([start, end, title, owner, task]) => ({ start, end, title, owner, task }))
assert(a.every((r) => Object.values(r).every(filled)) && a[e.lesson], '议程或主讲索引无效')
const start = a[0].start,
  end = a.at(-1).end,
  duration = mins(end) - mins(start)
e.invite = e.invite.map((s) =>
  s.replaceAll('{start}', start).replaceAll('{end}', end).replaceAll('{duration}', String(duration)),
)
const lesson = a[e.lesson],
  len = mins(lesson.end) - mins(lesson.start)
let full = 0,
  fast = 0
for (const [label, title, body, tip, i, m, core, note] of e.slides) {
  assert(
    [label, title, body, tip, note].every(filled) &&
      note.length >= 20 &&
      typeof core === 'boolean' &&
      Number.isFinite(m) &&
      m > 0,
    '缺逐页内容、口播或时间',
  )
  assert(i === null || media[i], '无对应插图')
  full += m
  if (core) fast += m
}
assert(
  media[e.cover] &&
    new Set(e.slides.filter((s) => s[4] != null).map((s) => media[s[4]])).size >=
      Math.min(3, e.slides.length),
  '请配齐主视觉和不同情境图',
)
assert(full === len && fast > 0, '主课件分钟数与主讲环节不符')
const costs = e.budget.items.map(({ count, extra, ...i }) => {
  assert(
    ['all', 'clients', 'staff', 'fixed'].includes(count) && Number.isInteger(extra) && extra >= 0,
    '检查预算计数',
  )
  return {
    ...i,
    quantity: { all: e.clients + e.staff, clients: e.clients, staff: e.staff, fixed: 0 }[count] + extra,
  }
})
const cents = (x) => Math.round(x * 100)
const known = costs.reduce((n, i) => n + (i.unitPrice == null ? 0 : cents(i.unitPrice * i.quantity)), 0)
const budget = {
  ...e.budget,
  items: costs,
  knownSubtotal: known / 100,
  total: costs.some((i) => i.status === 'pending') ? null : (known + cents(e.budget.contingency)) / 100,
}
const money = (n) => (n == null ? '待询价' : n.toFixed(2) + ' 元')
const asset = (name) => fs.readFileSync(new URL('../assets/' + name, import.meta.url), 'utf8') + '\n'
const css = asset('base.css')
const page = (name, body, more = '') =>
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
  esc(e.title + ' · ' + name) +
  '</title><style>' +
  css +
  more +
  '</style><body>' +
  body +
  '</body></html>'
const mark = e.demo ? '演练样例 · ' : ''
const credit = e.credit === false ? '' : '<footer>〈 &nbsp; 活动工具设计 · 小于</footer>'
const meta = mark + e.date + ' · ' + start + '–' + end + ' · ' + e.place
const route = e.slides
  .map((s, i) => (s[6] ? i + 1 : null))
  .filter(Boolean)
  .join(' → ')
const planTime = '标准 ' + full + ' 分钟，压缩 ' + fast + ' 分钟。保留第 ' + route + ' 页。' + e.short
const common = {
  e,
  asset,
  page,
  txt,
  esc,
  img,
  lines,
  table,
  pad,
  meta,
  put,
  assert,
  filled,
  mark,
  full,
  fast,
  duration,
  files,
}
for (const internal of [false, true]) {
  const { name, html } = renderPlan({
    ...common,
    internal,
    planTime,
    start,
    end,
    a,
    costs,
    budget,
    money,
    cents,
    credit,
  })
  const result = validate(html)
  assert(result.valid, result.errors.join('、'))
  console.log(name, result.warnings)
  put((internal ? '内部/' : '银行/') + name + '.html', html)
}
put('客户/现场主课件.html', deck(common))
put(
  '内部/逐页讲稿.html',
  page(
    '讲师用',
    `<main><small>讲师用　/　${txt(e.title)}</small><h1>逐页讲稿</h1>${lines([planTime, '互动参考答案｜' + e.answer])}${e.slides.map(([l, t, b, q, i, m, core, note], j) => '<article><h2>' + pad(j + 1) + '　' + txt(l) + '</h2><small>' + m + ' 分钟 · ' + (core ? '必讲' : '可略') + '</small>' + lines([note]) + '</article>').join('')}</main>`,
  ),
)
printForms(common)
const review = [
  '报名人数',
  '实际到场',
  '到场率（到场÷报名，分母为零时不计算）',
  '匿名问题',
  '客户反馈',
  '获授权的后续服务需求数',
  '实际支出与凭据',
  '与预算差异及原因',
  '银行复办意愿',
  '保留和改进事项',
  '下一步、负责人、截止日',
]
put(
  '内部/会后复盘.csv',
  '\uFEFF项目,实际记录,统计口径或凭证\r\n' + review.map((r) => r + ',,').join('\r\n'),
)
put(
  '内部/费用明细.csv',
  '\uFEFF项目,数量,单价,金额,状态,承担方,依据\r\n' +
    costs
      .map((i) =>
        [
          i.name,
          i.quantity,
          i.unitPrice ?? '',
          i.unitPrice == null ? '' : cents(i.quantity * i.unitPrice) / 100,
          { estimate: '估算', quoted: '已报价', pending: '待询价' }[i.status],
          i.owner,
          i.basis,
        ]
          .map(
            (x) =>
              '"' +
              String(x)
                .replace(/^([\s]*[=+@-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n') +
    '\r\n机动费用,,,' +
    budget.contingency +
    ',,,\r\n预计合计,,,' +
    (budget.total ?? '待询价') +
    ',,,',
)
put('内部/邀约与主持.txt', [...e.invite, ...e.host].join('\n\n'))
const poster = makePoster({ e, media, mark, start, end, qr, esc, assert })
put('客户/邀约海报.svg', poster)
const req = createRequire(import.meta.url)
if (flags.includes('--png'))
  put('客户/邀约海报.png', await req('sharp')(Buffer.from(poster)).png().toBuffer())
if (flags.includes('--pptx')) {
  const Pptx = req('pptxgenjs'),
    ppt = new Pptx()
  ppt.layout = 'LAYOUT_WIDE'
  ppt.author = ''
  ppt.title = e.title
  ppt.company = ''
  e.slides.forEach(([l, t, b, q, i, m, core, note], j) => {
    const s = ppt.addSlide(),
      dark = i === null,
      ink = dark ? 'FFF7E9' : '122F47',
      gold = dark ? 'F0BB7B' : '925823',
      x = dark ? 1.1 : 0.68,
      w = dark ? 11 : 6.5
    s.background = { color: dark ? '102A42' : 'FAF6ED' }
    const text = (str, y, h, size, color, bold = false) =>
      s.addText(str, {
        x,
        y,
        w,
        h,
        fontFace: 'Microsoft YaHei',
        fontSize: size,
        color,
        bold,
        margin: 0,
        fit: 'shrink',
        valign: 'middle',
        paraSpaceAfter: 0,
        lineSpacingMultiple: 1.35,
      })
    if (!dark) {
      const contain = e.images[i].fit === 'contain',
        inset = contain ? 0.35 : 0
      const w = 5.78 - inset * 2,
        h = 7.5 - inset * 2
      if (contain)
        s.addShape('rect', {
          x: 7.55,
          y: 0,
          w: 5.78,
          h: 7.5,
          line: { transparency: 100 },
          fill: { color: 'FFFDF8' },
        })
      s.addImage({
        data: media[i],
        x: 7.55 + inset,
        y: inset,
        w: (sizes[i].w / sizes[i].h) * 7.5,
        h: 7.5,
        sizing: { type: contain ? 'contain' : 'cover', w, h },
      })
    }
    s.addShape('rect', {
      x,
      y: 0.52,
      w: 0.45,
      h: 0.03,
      fill: { color: gold },
      line: { transparency: 100 },
    })
    text(pad(j + 1) + '   /   ' + l, 0.65, 0.46, 15, gold)
    text(t, 1.3, 1.85, dark ? 39 : 33, ink, true)
    text(b, 3.32, 1.8, 20, ink)
    text(q, 5.42, 1, 17, gold, true)
    s.addText(e.risk, {
      x: 0.68,
      y: 6.71,
      w: dark ? 11 : 6.5,
      h: 0.55,
      fontFace: 'Microsoft YaHei',
      fontSize: 10,
      color: ink,
      margin: 0,
      fit: 'shrink',
    })
    s.addText(pad(j + 1) + ' / ' + pad(e.slides.length), {
      x: 12.17,
      y: 7,
      w: 0.92,
      h: 0.28,
      align: 'center',
      fontSize: 10,
      color: dark ? 'B7C1C8' : '526475',
      fill: { color: dark ? '102A42' : 'FAF7F0', transparency: 12 },
      margin: 0,
    })
    s.addNotes(m + ' 分钟 · ' + (core ? '必讲' : '可略') + '\n\n' + note)
  })
  put('内部/主课件-含演讲者备注.pptx', await ppt.write({ outputType: 'nodebuffer', compression: true }))
}
put('开始使用.html', entrance(common))
const confidential = [
  e.answer,
  ...e.slides.map((s) => s[7]),
  ...e.host,
  ...e.preparation,
  ...e.faq,
  ...e.followup,
]
  .flatMap((s) => [s, s.slice(s.indexOf('｜') + 1)])
  .flatMap((s) => [txt(s), esc(s), JSON.stringify(s).slice(1, -1)])
// Match short answers as complete fields. A single digit must not match CSS or page numbers.
const publicCopy = [
  e.title,
  e.tag,
  e.date,
  e.partner,
  e.place,
  e.promise,
  e.takeaway,
  e.risk,
  e.registration,
  e.sharedBudget,
  e.exercisePrompt,
  ...e.value,
  ...e.roles,
  ...e.confirmations,
  ...e.exercise,
  ...e.columns,
  ...(e.feedbackOptions ?? []),
  ...e.agenda.flat(),
  ...e.images.map((i) => i.alt),
  ...e.slides.flatMap((s) => s.slice(0, 4)),
].filter(Boolean)
assert(!publicCopy.some((s) => s.trim() === e.answer.trim()), '请移除内部信息：参考答案')
for (const [key, value] of files) {
  if ((key.startsWith('银行/') || key.startsWith('客户/')) && typeof value === 'string') {
    const body = value.replace(/data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+/g, '')
    assert(
      !/活动工具设计\s*[·•]?\s*小于|Designed\s+by\s*小于|费用底价|获客目标|内部执行手册|互动参考答案|讲师备注/i.test(
        body,
      ) && !confidential.some((s) => s.length >= 8 && body.includes(s)),
      '请移除内部信息：' + key,
    )
  }
}
for (const [key, value] of files) {
  const p = path.join(out, key)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, value)
}
console.log(
  files.size + ' 件，主课 ' + full + ' 分钟，短版 ' + fast + ' 分钟，费用 ' + money(budget.total),
)
