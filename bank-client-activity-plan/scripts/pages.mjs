export function deck({ e, asset, txt, esc, img, page, pad }) {
  const panels = e.slides
    .map(
      ([l, t, b, q, i], j) =>
        '<article data-risk="' +
        esc(e.risk) +
        '" ' +
        (j ? 'hidden' : '') +
        ' class="' +
        (i == null ? 'plain' : 'photo') +
        '"><div><span>' +
        pad(j + 1) +
        '　/　' +
        txt(l) +
        '</span><h1>' +
        txt(t) +
        '</h1><p>' +
        txt(b) +
        '</p><strong>' +
        txt(q) +
        '</strong></div>' +
        (i == null ? '' : img(i)) +
        '</article>',
    )
    .join('')
  const menu = e.slides
    .map(
      ([label, title], i) =>
        '<button><small>' +
        pad(i + 1) +
        '　' +
        txt(label) +
        '</small>' +
        esc(title.replaceAll('\n', '')) +
        '</button>',
    )
    .join('')
  return page(
    '现场主课件',
    '<main>' +
      panels +
      '</main><nav><i id="meter"></i><aside title="' +
      esc(e.risk) +
      '">' +
      txt(e.risk) +
      '</aside><div><button id="pages" title="目录 (G)" aria-haspopup="dialog"></button><button id="prev">上一页</button><button id="next">下一页</button><button id="screen">全屏</button></div></nav><dialog id="menu" aria-label="页面目录"><h2>页面目录<button id="dismiss">关闭</button></h2><div>' +
      menu +
      '</div></dialog><div id="blank" hidden>' +
      txt(e.title) +
      '</div><script>' +
      asset('deck.js') +
      '</script>',
    asset('deck.css'),
  )
}
export function printForms({ e, asset, txt, page, lines, table, pad, meta, put, assert, filled }) {
  const rows = e.exerciseRows ?? 7,
    options = e.feedbackOptions ?? ['已经能自己完成', '想再练一次', '仍有疑问']
  const prompt = e.exercisePrompt ?? '今天我最想先落实的一步'
  assert(
    Number.isInteger(rows) &&
      rows > 0 &&
      Array.isArray(options) &&
      options.length &&
      options.every(filled) &&
      filled(prompt),
    '检查练习行数、提示和反馈选项',
  )
  const paper = (file, name, count, html) =>
    put(
      file,
      page(
        name,
        '<nav><span>A4 纵向　' +
          count +
          '</span><button onclick="window.print()">打印 / 存 PDF</button></nav>' +
          html,
        asset('print.css'),
      ),
    )
  const amount = e.budget.items.find((i) => i.count === 'clients' && /练习纸/.test(i.name))
  paper(
    '客户/随堂练习-A4.html',
    '练习纸',
    '建议印 ' + (e.clients + (amount?.extra ?? 0)) + ' 份',
    '<main class="sheet exercise"><small>' +
      txt(e.tag) +
      '</small><h1>' +
      txt(e.title) +
      '</h1>' +
      lines(e.exercise) +
      table(
        e.columns,
        Array.from({ length: rows }, () => e.columns.map(() => '')),
      ) +
      '<p>' +
      txt(prompt) +
      '</p><div class="write"></div><p>这张练习纸由您保管，无需填写姓名或交回。</p><small>' +
      txt(e.risk) +
      '</small></main>',
  )
  const box = '<span class="box"></span>'
  const card =
    '<div class="card"><small>' +
    txt(e.title) +
    '</small><h2>今天哪一步最有用？</h2><p>' +
    options.map((v) => '<span class="choice">' + box + txt(v) + '</span>').join('') +
    '</p><p>我最想带回去用的是</p><hr><p>下一次，我还想了解</p><hr><small>自愿匿名填写，请勿留下姓名、联系方式或账户信息。</small></div>'
  paper(
    '客户/匿名反馈-A4.html',
    '匿名反馈',
    '每页两份，建议印 ' + Math.ceil(e.clients / 2) + ' 张',
    '<main class="sheet feedback">' + card + '<div class="cut">✂ 沿虚线裁开</div>' + card + '</main>',
  )
  const total = Math.max(1, Math.ceil(e.clients / 18))
  const register = Array.from({ length: total }, (_, k) => {
    const rows = Array.from({ length: Math.min(18, e.clients - 18 * k) }, (_, j) => [
      pad(18 * k + j + 1),
      '',
      box,
      '',
    ])
    return (
      '<article class="sheet register"><small>' +
      txt(meta) +
      '</small><h1>' +
      txt(e.title) +
      ' · 到场登记</h1><p>联络人按预约编号核对，无需填写电话、证件号或资产信息。</p>' +
      table(['序号', '预约编号', '已到场', '备注'], rows, true) +
      '<p><span>本页到场 ______ 人</span><span>核对人 __________</span><span>第 ' +
      (k + 1) +
      ' / ' +
      total +
      ' 页</span></p></article>'
    )
  }).join('')
  paper('内部/到场登记-A4.html', '到场登记', '共 ' + total + ' 页，建议印 1 套', register)
}
export function entrance({ e, asset, txt, page, esc, img, mark, meta, duration, full, fast, files }) {
  const groups = [
    ['银行', '给银行（可外发）', '仅供与网点沟通。外发前请核实场次与审批状态。'],
    ['客户', '给客户（现场与邀约）', '按用途单独取用，发送前核实活动信息。'],
    ['内部', '仅内部（禁止外发）', '含预算底价与演讲备注，切勿整包转发。'],
  ]
  const usage = {
    银行沟通方案: '洽谈合作、分工与待确认事项',
    现场主课件: '投屏放映 · 方向键翻页，G 目录，B 静屏',
    '邀约海报.svg': '微信转发前先导出图片，适合高清排版',
    '邀约海报.png': '微信转发 · 分享已核准的邀请图片',
    随堂练习: 'A4 印刷 · 每人一张，个人保管',
    匿名反馈: 'A4 印刷 · 沿虚线裁成两份',
    内部执行手册: '勾选筹备任务、复制话术、查看现场预案',
    逐页讲稿: '逐页试讲，核对时长与互动答案',
    会后复盘: '记录实际到场、支出和后续反馈',
    费用明细: '核对报价、数量、费用分工与总额',
    邀约与主持: '查阅邀请、提醒与现场串词',
    '主课件-含演讲者备注': '主讲人备课 · 备注仅在个人设备显示',
    到场登记: 'A4 印刷 · 按预约编号核对人数',
  }
  const list = groups
    .map(
      ([group, title, note], i) =>
        '<section><h2>' +
        title +
        '</h2><p class="' +
        (i === 2 ? 'alert' : '') +
        '">' +
        note +
        '</p>' +
        Array.from(files.keys())
          .filter((k) => k.startsWith(group + '/'))
          .map((k) => {
            const file = k.split('/')[1],
              [name, ext] = file.split('.'),
              key = name.replace('-A4', '')
            return (
              '<a href="' +
              encodeURI(k) +
              '">' +
              esc(key) +
              '<span>' +
              (name.endsWith('-A4') ? 'A4 打印' : ext.toUpperCase()) +
              '</span><small>' +
              (usage[file] || usage[key]) +
              '</small></a>'
            )
          })
          .join('') +
        '</section>',
    )
    .join('')
  const stats = [
    ['客户规模', e.clients + ' 位'],
    ['活动总时长', duration + ' 分钟'],
    ['主课 · 标准 / 压缩', full + ' / ' + fast + ' 分钟'],
    [
      '当前状态',
      '<span class="' + (e.demo ? 'demo' : '') + '">' + (e.demo ? '演练样例' : '正式场次') + '</span>',
    ],
  ]
  return page(
    '使用目录',
    '<header><div><small>' +
      mark +
      '活动工作包</small><h1>' +
      txt(e.title) +
      '</h1><p>' +
      txt(e.promise) +
      '</p>' +
      txt(meta.slice(mark.length)) +
      '</div>' +
      img(e.cover) +
      '</header><main><dl class="metrics">' +
      stats.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') +
      '</dl><p class="hint">请先完整解压，在浏览器中打开目录。讲稿留在主讲人设备上。</p><div class="groups">' +
      list +
      '</div></main>',
    asset('index.css'),
  )
}
