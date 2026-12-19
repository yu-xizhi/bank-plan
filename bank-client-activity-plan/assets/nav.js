const links = [...document.querySelectorAll('nav a')]
const sections = links.map((a) => document.getElementById(a.hash.slice(1)))
function highlight() {
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  let i = atEnd
    ? sections.length - 1
    : sections.reduce((last, s, i) => (s.getBoundingClientRect().top <= 92 ? i : last), 0)
  if (links[i].hasAttribute('aria-current')) return
  links.forEach((a) => a.removeAttribute('aria-current'))
  const item = links[i],
    box = item.parentElement
  item.setAttribute('aria-current', 'location')
  if (
    item.offsetLeft < box.scrollLeft + box.offsetLeft ||
    item.offsetLeft + item.offsetWidth > box.scrollLeft + box.offsetLeft + box.clientWidth
  )
    box.scrollLeft = item.offsetLeft - box.offsetLeft - 10
}
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(highlight, { rootMargin: '-72px 0px -35% 0px' })
  sections.forEach((s) => spy.observe(s))
}
addEventListener('scroll', highlight, { passive: true })
highlight()
