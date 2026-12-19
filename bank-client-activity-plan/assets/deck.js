const $ = (id) => document.getElementById(id)
const pages = [...document.querySelectorAll('article')],
  main = document.querySelector('main')
const menu = $('menu'),
  blank = $('blank'),
  body = document.body,
  root = document.documentElement
const items = [...menu.querySelectorAll('div button')]
let n = 0,
  timer,
  point
const pad = (v) => String(v).padStart(2, '0')
function show(i) {
  n = Math.max(0, Math.min(i, pages.length - 1))
  pages.forEach((page, j) => {
    page.hidden = j !== n
    if (j === n) items[j].setAttribute('aria-current', 'page')
    else items[j].removeAttribute('aria-current')
  })
  $('pages').textContent = pad(n + 1) + ' / ' + pad(pages.length)
  $('meter').style.width = ((n + 1) / pages.length) * 100 + '%'
  $('prev').disabled = n === 0
  $('next').disabled = n === pages.length - 1
  main.scrollTop = 0
}
function openMenu() {
  menu.showModal()
  items[n].focus()
}
$('pages').onclick = openMenu
$('dismiss').onclick = () => menu.close()
menu.onclose = () => $('pages').focus()
items.forEach(
  (b, i) =>
    (b.onclick = () => {
      menu.close()
      show(i)
    }),
)
$('prev').onclick = () => show(n - 1)
$('next').onclick = () => show(n + 1)
const full = () => document.fullscreenElement || document.webkitFullscreenElement
$('screen').onclick = async () => {
  try {
    if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root)
  } catch {
    $('screen').textContent = '请用浏览器全屏'
  }
}
function wake() {
  clearTimeout(timer)
  body.classList.remove('idle')
  if (full()) timer = setTimeout(() => body.classList.add('idle'), 3000)
}
for (const evt of ['fullscreenchange', 'webkitfullscreenchange'])
  document.addEventListener(evt, () => {
    $('screen').textContent = full() ? '退出' : '全屏'
    wake()
  })
for (const evt of ['mousemove', 'pointerdown', 'touchstart'])
  document.addEventListener(evt, wake, { passive: true })
blank.onclick = () => (blank.hidden = true)
document.addEventListener('keydown', (ev) => {
  wake()
  if (!blank.hidden) {
    ev.preventDefault()
    if (!ev.repeat) blank.hidden = true
    return
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey || menu.open) return
  const k = ev.key.toLowerCase()
  if (k === 'g') openMenu()
  else if (k === 'b') blank.hidden = false
  else if (['arrowright', 'pagedown', ' '].includes(k)) show(n + 1)
  else if (['arrowleft', 'pageup'].includes(k)) show(n - 1)
  else if (k === 'home') show(0)
  else if (k === 'end') show(pages.length - 1)
  else return
  ev.preventDefault()
})
main.addEventListener('touchstart', (e) => (point = e.touches.length === 1 ? e.touches[0] : null), {
  passive: true,
})
main.addEventListener('touchcancel', () => (point = null))
main.addEventListener(
  'touchend',
  (e) => {
    if (!point) return
    const t = e.changedTouches[0],
      x = t.clientX - point.clientX,
      y = t.clientY - point.clientY
    point = null
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) show(n + (x < 0 ? 1 : -1))
  },
  { passive: true },
)
show(0)
