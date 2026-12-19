const by = (id) => document.getElementById(id)
const tasks = [...document.querySelectorAll('.task input')]
const key = 'plan:' + by('progress').dataset.event
function count() {
  by('progress').textContent = '筹备进度 ' + tasks.filter((t) => t.checked).length + ' / ' + tasks.length
}
try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]')
  tasks.forEach((t) => (t.checked = saved.includes(t.parentElement.textContent)))
} catch {}
tasks.forEach(
  (t) =>
    (t.onchange = () => {
      count()
      try {
        localStorage.setItem(
          key,
          JSON.stringify(tasks.filter((t) => t.checked).map((t) => t.parentElement.textContent)),
        )
      } catch {
        by('progress').textContent += '（仅本次有效）'
      }
    }),
)
count()
document.querySelectorAll('.quote button').forEach(
  (btn) =>
    (btn.onclick = async () => {
      const p = btn.closest('.quote').querySelector('p'),
        str = p.innerText
      let ok = false
      try {
        await navigator.clipboard.writeText(str)
        ok = true
      } catch {
        const r = document.createRange(),
          s = getSelection()
        r.selectNodeContents(p)
        s.removeAllRanges()
        s.addRange(r)
        try {
          ok = document.execCommand('copy')
        } catch {}
        if (ok) s.removeAllRanges()
      }
      btn.textContent = ok ? '已复制 ✓' : '请手动复制选中文本'
      clearTimeout(btn.delay)
      btn.delay = setTimeout(() => (btn.textContent = '复制正文'), 1800)
    }),
)
const qs = [...document.querySelectorAll('details')]
const update = () => (by('toggle').textContent = qs.every((q) => q.open) ? '收起全部' : '展开全部')
qs.forEach((q) => (q.ontoggle = update))
by('toggle').onclick = () => {
  const open = qs.some((q) => !q.open)
  qs.forEach((q) => (q.open = open))
}
update()
let old = []
addEventListener('beforeprint', () => {
  old = qs.map((q) => q.open)
  qs.forEach((q) => (q.open = true))
})
addEventListener('afterprint', () => qs.forEach((q, i) => (q.open = old[i])))
const d = document.querySelector('dialog'),
  o = by('open')
o.onclick = () => d.showModal()
by('close').onclick = () => d.close()
d.onclose = () => o.focus()
d.onclick = (e) => {
  const r = d.getBoundingClientRect()
  if (
    e.target === d &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    d.close()
}
by('size').onclick = () =>
  (by('size').textContent = d.querySelector('.script').classList.toggle('large') ? '标准' : '大字')
