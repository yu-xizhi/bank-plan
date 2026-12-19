// Offline raster headers. Skip JPEG APP segments rather than assuming a fixed offset.
export function dimensions(b) {
  if (
    b.length >= 24 &&
    b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
    b.toString('ascii', 12, 16) === 'IHDR'
  )
    return ['png', b.readUInt32BE(16), b.readUInt32BE(20)]
  if (b.length >= 4 && b.readUInt16BE(0) === 0xffd8) {
    let i = 2
    while (i + 4 <= b.length && b[i] === 255) {
      while (b[i] === 255) i++
      const code = b[i++]
      if (code === 0xda || code === 0xd9 || i + 2 > b.length) break
      const n = b.readUInt16BE(i)
      if (n < 2 || i + n > b.length) break
      if (n >= 8 && code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code))
        return ['jpeg', b.readUInt16BE(i + 5), b.readUInt16BE(i + 3)]
      i += n
    }
  }
  throw Error('无效图片或文件过短')
}
const width = (s) => Array.from(s).reduce((n, c) => n + (/[\x20-\x7e]/.test(c) ? 0.55 : 1), 0)
function wrap(s, max) {
  return s.split(/\r?\n/).flatMap((line) => {
    const rows = []
    let row = ''
    for (const c of line) {
      if (width(row + c) > max) {
        rows.push(row)
        row = ''
      }
      row += c
    }
    return [...rows, row]
  })
}
export function makePoster({ e, media, mark, start, end, qr, esc, assert }) {
  const ink = '#102a42',
    gold = '#8c5a24',
    x = 78,
    W = 924
  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1920" viewBox="0 0 1080 1920">',
    '<rect width="1080" height="1920" fill="#faf7f0"/>',
    '<image xlink:href="' +
      media[e.cover] +
      '" width="1080" height="820" preserveAspectRatio="xMidYMid slice"/>',
    '<rect y="816" width="1080" height="4" fill="' + ink + '"/>',
    '<g font-family="PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif">',
  ]
  // All blocks share one baseline cursor. Reserve the footer before placing the ticket.
  let cursorY = 858
  function block(rows, size, color, gap = 0, attrs = '', step = Math.round(size * 1.27), left = x) {
    for (const line of rows) {
      parts.push(
        '<text x="' +
          left +
          '" y="' +
          (cursorY + size) +
          '" font-size="' +
          size +
          '" fill="' +
          color +
          '" ' +
          attrs +
          '>' +
          esc(line) +
          '</text>',
      )
      cursorY += step
    }
    cursorY += gap
  }
  const title = e.title.trim()
  let size = 92,
    head
  for (; size >= 68; size--) {
    head = wrap(title, W / size)
    if (head.length <= 2) break
  }
  assert(size >= 68, '海报主标题超过两行，请缩短或调整换行')
  if (head.length === 2 && !title.includes('\n')) {
    const chars = Array.from(title),
      half = width(title) / 2
    let i = 1
    while (width(chars.slice(0, i).join('')) < half) i++
    const pair = [chars.slice(0, i).join(''), chars.slice(i).join('')]
    if (pair.every((row) => width(row) * size <= W)) head = pair
  }
  const tag = wrap(mark + e.tag, W / 34),
    hook = wrap(e.promise, W / 44),
    take = wrap(e.takeaway, W / 34)
  const ticketWidth = qr ? 704 : W
  const fields = [
    ['时间', e.date + '　' + start + '–' + end, ink],
    ['地点', e.place, ink],
    ['联合主办', e.partner, '#526475'],
    ['报名提示', e.registration, gold],
  ]
  let ticket,
    fieldsHeight,
    bodySize = 32
  for (; bodySize >= 26; bodySize--) {
    ticket = fields.map(([label, str, color], i) => [
      label,
      wrap(str, (ticketWidth - 138) / (i === 2 ? bodySize - 3 : bodySize)),
      color,
    ])
    fieldsHeight = ticket.reduce((n, [, rows]) => n + rows.length * (bodySize + 9) + 10, 0) - 10
    if (fieldsHeight <= 256) break
  }
  assert(bodySize >= 26, '海报底部信息过长，请精简场地、机构或报名说明')
  const top = 1480
  const free =
    top -
    cursorY -
    tag.length * 41 -
    head.length * Math.ceil(size * 1.18) -
    hook.length * 56 -
    take.length * 44
  assert(free >= 90, '海报正文过长，请缩短标题、引言或收获')
  const gap = Math.floor((free - 30) / 4)
  block(tag, 32, gold, 0, 'letter-spacing="2"', 41)
  parts.push('<rect x="78" y="' + (cursorY + 9) + '" width="56" height="3" fill="' + gold + '"/>')
  cursorY += gap + 20
  block(head, size, ink, gap, 'font-weight="bold"', Math.ceil(size * 1.18))
  block(hook, 44, ink, gap, '', 56)
  block(take, 34, '#3b5166', 0, '', 44)
  assert(cursorY < top, '海报主文与报名区重叠')
  parts.push(
    '<rect y="1480" width="1080" height="310" fill="#f4ede0"/><path d="M0 1480H1080" stroke="#d6cbb9"/>',
  )
  cursorY = top + Math.floor((310 - fieldsHeight) / 2)
  for (const [i, [label, rows, color]] of ticket.entries()) {
    const font = i === 2 ? bodySize - 3 : bodySize
    parts.push(
      '<text x="78" y="' + (cursorY + font) + '" font-size="26" fill="#526475">' + label + '</text>',
    )
    block(rows, font, color, 10, '', bodySize + 9, x + 138)
  }
  if (qr)
    parts.push(
      '<rect x="824" y="1542" width="186" height="186" fill="white"/><image xlink:href="' +
        qr +
        '" x="832" y="1550" width="170" height="170" preserveAspectRatio="xMidYMid meet"/>',
    )
  assert(cursorY <= 1850, '海报信息超出安全区域')
  const risk = wrap(e.risk, W / 22)
  assert(risk.length <= 2, '风险提示超过两行，请人工核定简版')
  cursorY = 1833
  block(risk, 22, '#7c6d59', 0, '', 32)
  assert(cursorY <= 1920, '海报末行越界')
  return parts.join('') + '</g></svg>'
}
