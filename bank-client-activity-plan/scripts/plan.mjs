export function renderPlan({
  e,
  internal,
  mark,
  meta,
  planTime,
  start,
  end,
  duration,
  a,
  costs,
  budget,
  money,
  cents,
  credit,
  asset,
  page,
  lines,
  txt,
  esc,
  img,
  table,
}) {
  const pair = (s) => {
    const i = s.indexOf('｜')
    return i < 0 ? ['', txt(s)] : [txt(s.slice(0, i)), txt(s.slice(i + 1))]
  }
  const each = (arr, render) => arr.map((s, i) => render(...pair(s), i)).join('')
  const split = (arr) =>
    '<div class="split">' +
    each(
      arr,
      (label, body, i) =>
        '<div><b>' + String(i + 1).padStart(2, '0') + '　' + label + '</b><p>' + body + '</p></div>',
    ) +
    '</div>'
  const name = internal ? '内部执行手册' : '银行沟通方案'
  const sec = []
  const add = (id, title, html) => sec.push([id, title, html])
  add('overview', '活动概览', lines([e.partner, e.takeaway]))
  add(
    'agenda',
    '活动流程',
    table(
      ['时段', '环节', '负责', '客户体验'],
      a.map((r) => [r.start + '–' + r.end, r.title, r.owner, r.task]),
    ),
  )
  add('value', '合作价值', split(e.value))
  add('roles', '双方分工', split(e.roles))
  let fees = lines([e.sharedBudget])
  if (internal) {
    const status = { estimate: '估算', quoted: '已报价', pending: '待询价' }
    const rows = costs.map((i) => [
      esc(i.name),
      i.quantity,
      money(i.unitPrice),
      money(i.unitPrice == null ? null : cents(i.unitPrice * i.quantity) / 100),
      '<span class="badge ' + esc(i.status) + '">' + esc(status[i.status]) + '</span>' + txt(i.basis),
      txt(i.owner),
    ])
    const { cap, total, knownSubtotal, contingency } = budget
    const ratio =
      cap == null
        ? null
        : cap > 0
          ? Math.round((100 * (total ?? knownSubtotal + contingency)) / cap)
          : null
    fees +=
      '<div class="fees">' +
      table(['项目', '数量', '单价', '小计', '状态与依据', '承担方'], rows, true) +
      '</div>' +
      '<div class="sum"><div>已知小计 ' +
      money(knownSubtotal) +
      ' ＋ 机动 ' +
      money(contingency) +
      '<br><strong>预计合计　' +
      money(total) +
      '</strong></div>' +
      '<div class="' +
      (ratio >= 90 ? 'near' : '') +
      '">预算上限 ' +
      (cap == null ? '待确认' : money(cap)) +
      (ratio == null
        ? ''
        : '　' +
          (total == null ? '已知及机动占 ' : '占 ') +
          ratio +
          '%<span class="track"><i style="width:' +
          Math.min(100, ratio) +
          '%"></i></span>') +
      '</div></div>'
  }
  add('budget', '费用与承担', fees)
  add(
    'confirmations',
    '需双方确认',
    '<ol>' + e.confirmations.map((s) => '<li>' + txt(s) + '</li>').join('') + '</ol>',
  )
  if (internal) {
    add(
      'preparation',
      '筹备倒排',
      '<output id="progress" data-event="' +
        esc(e.title + '|' + e.date) +
        '"></output>' +
        each(
          e.preparation,
          (l, b) =>
            '<label class="task"><input type="checkbox"><b>' + l + '</b><span>' + b + '</span></label>',
        ),
    )
    add(
      'invitation',
      '邀约与提醒',
      each(
        e.invite,
        (l, b) =>
          '<div class="quote"><div class="bar"><b>' +
          l +
          '</b><button>复制正文</button></div><p>' +
          b +
          '</p></div>',
      ),
    )
    const script = each(e.host, (l, b) => '<b>' + l + '</b><p>' + b + '</p>')
    add(
      'host',
      '主持与交接',
      '<button id="open" class="primary">打开主持稿</button><dialog aria-labelledby="hostTitle"><div class="bar"><h3 id="hostTitle">完整主持稿</h3><button id="size">大字</button><button id="close" autofocus>关闭</button></div><div tabindex="0" class="script">' +
        script +
        '</div><footer>' +
        txt(planTime) +
        '</footer></dialog><div class="print">' +
        script +
        '</div><p>' +
        txt(planTime) +
        '</p>',
    )
    add(
      'faq',
      '现场预案',
      '<p><button id="toggle">展开全部</button></p>' +
        each(
          e.faq,
          (l, b, i) =>
            '<details' +
            (i === 0 ? ' open' : '') +
            '><summary>' +
            (l || '预案 ' + (i + 1)) +
            '</summary><p>' +
            b +
            '</p></details>',
        ),
    )
    add(
      'materials',
      '物料与图源',
      lines([...e.materials, ...e.images.map((i) => i.alt + ' · ' + i.source)]),
    )
    add(
      'followup',
      '会后服务',
      each(e.followup, (l, b) => '<div class="step"><b>' + l + '</b><span>' + b + '</span></div>'),
    )
  }
  add('compliance', '活动说明', lines([e.risk, '参与和领取材料均无需开户或交易。']))
  const data = {
    version: '2.0',
    audience: internal ? 'internal' : 'bank',
    title: e.title,
    durationMinutes: duration,
    agenda: a,
    headcount: { clients: e.clients, staff: e.staff },
    confirmations: e.confirmations,
    ...(internal ? { budget } : { sharedBudget: e.sharedBudget }),
  }
  const stats = [
    ['日期与时段', e.date + '　' + start + '–' + end],
    ['地点', e.place],
    ['客户规模', e.clients + ' 位客户'],
    ['活动时长', duration + ' 分钟'],
  ]
  const head =
    '<header><div><small>' +
    mark +
    name +
    '</small><h1>' +
    txt(e.title) +
    '</h1><p>' +
    txt(e.promise) +
    '</p><dl class="meta">' +
    stats.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + txt(v) + '</dd></div>').join('') +
    '</dl></div>' +
    img(e.cover) +
    '</header>'
  const nav =
    '<nav><div>' +
    sec.map(([id, t]) => '<a href="#' + id + '">' + t + '</a>').join('') +
    '</div><button onclick="window.print()">打印 / 存 PDF</button></nav>'
  const html = page(
    name,
    head +
      nav +
      '<main>' +
      sec
        .map(
          ([id, t, b]) =>
            '<section id="' + id + '" data-section="' + id + '"><h2>' + t + '</h2>' + b + '</section>',
        )
        .join('') +
      (internal ? credit : '') +
      '</main><script id="plan-data" type="application/json">' +
      JSON.stringify(data).replaceAll('<', '\\u003c') +
      '</script><script>' +
      asset('nav.js') +
      (internal ? asset('internal.js') : '') +
      '</script>',
    asset('plan.css'),
  )
  return { name, html }
}
