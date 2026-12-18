import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
export function validate(html, template = false) {
  const errors = [], warnings = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  check(/<!doctype html/i.test(html), '缺少HTML文档声明');
  if (!template) check(!/data-template\s*=\s*["']true["']/i.test(html), '仍为模板，不能作为成品交付');
  if (!template) check(!/\{\{[^}]+\}\}|填写可执行|在此放入|TODO|示例活动/.test(html), '残留模板占位内容');
  let data;
  try {
    const raw = html.match(/<script\b(?=[^>]*\bid=["']plan-data["'])(?=[^>]*\btype=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/i)?.[1];
    data = JSON.parse(raw);
  } catch { errors.push('缺少或无效的plan-data JSON'); return { valid: false, errors, warnings }; }
  const finite = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  check(data.version === '2.0', '数据版本必须为2.0');
  check(['bank', 'internal'].includes(data.audience), 'audience必须为bank/internal');
  check(typeof data.title === 'string' && data.title.trim().length > 0, '缺少活动名称');
  check(finite(data.headcount?.clients) && Number.isInteger(data.headcount.clients) && finite(data.headcount?.staff) && Number.isInteger(data.headcount.staff), '客户及工作人员人数必须为非负整数');
  const sections = ['overview','agenda','value','roles','budget','confirmations','compliance'];
  if (data.audience === 'internal') sections.push('preparation','invitation','host','faq','followup','materials');
  for (const section of sections) {
    check(new RegExp(`data-section=["']${section}["']`).test(html), `缺少结构模块：${section}`);
  }
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m => m[1]);
  check(ids.length === new Set(ids).size, '存在重复id');
  for (const [, target] of html.matchAll(/href=["']#([^"']+)["']/g)) check(ids.includes(target), `无效锚点：${target}`);
  const minute = x => {
    if (finite(x)) return x;
    if (typeof x !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(x)) return NaN;
    return +x.slice(0,2)*60 + +x.slice(3);
  };
  const agenda = data.agenda;
  check(Array.isArray(agenda) && agenda.length > 0, '流程不能为空');
  if (Array.isArray(agenda) && agenda.length) {
    let previous = -1;
    for (const row of agenda) {
      const start = minute(row.start), end = minute(row.end);
      check(Number.isFinite(start) && Number.isFinite(end) && end > start, '流程时间无效');
      check(start >= previous, '客户主流程冲突或顺序错误');
      check(Boolean(row.owner?.trim()) && Boolean(row.title?.trim()), '流程缺负责人或环节名称');
      previous = end;
    }
    check(finite(data.durationMinutes) && data.durationMinutes > 0 && minute(agenda.at(-1).end)-minute(agenda[0].start) === data.durationMinutes, '总时长与流程跨度不符');
  }
  const b = data.budget;
  if(data.audience==='bank'){
    check(!b && Boolean(data.sharedBudget?.trim()), '银行版仅可提供费用分工摘要');
    check(!/data-section=["'](?:host|preparation|materials|followup|invitation|faq)["']/.test(html),'银行版残留内部模块');
  } else check(Boolean(b) && Array.isArray(b?.items) && b.items.length > 0, '缺少预算明细');
  if (b && Array.isArray(b.items)) {
    let cents = 0, unknown = false;
    check(finite(b.contingency), '机动费用无效');
    check(b.cap === null || finite(b.cap), '预算上限无效');
    for (const item of b.items) {
      check(Boolean(item.name?.trim()) && Boolean(item.owner?.trim()) && Boolean(item.basis?.trim()), '费用缺名称、承担方或报价依据');
      check(finite(item.quantity), '费用数量无效');
      check(['quoted','estimate','pending'].includes(item.status), '费用状态无效');
      if (item.status === 'pending') { unknown = true; check(item.unitPrice === null, '待询价单价必须为null'); }
      else { check(finite(item.unitPrice), '单价无效'); cents += Math.round(item.quantity * item.unitPrice * 100); }
    }
    check(finite(b.knownSubtotal) && Math.round(b.knownSubtotal*100) === cents, '已知费用小计错误');
    const total = cents + Math.round(b.contingency*100);
    if (unknown) { check(b.total === null, '存在待询价项目时总额必须为null'); warnings.push('有待询价项目，最终费用尚未确定'); }
    else check(finite(b.total) && Math.round(b.total*100) === total, '预算总额错误');
    if (finite(b.cap)) check(total <= Math.round(b.cap*100), '已知费用与机动费用超过预算上限');
    else warnings.push('预算上限待确认');
    if (b.items.some(i=>i.status==='estimate')) warnings.push('费用含估算，需实际询价');
  }
  check(Array.isArray(data.confirmations), '缺少待确认事项列表');
  if (data.confirmations?.length) warnings.push('存在待确认事项，交付时需明确说明');
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, '');
  check(visible.includes('不作个股推荐') && visible.includes('不作收益承诺'), '缺少投教风险边界');
  check(!/保本高收益|稳赚不赔|保证收益/.test(visible), '发现确定性收益风险表达，需人工核查');
  if (/https?:\/\//.test(html)) warnings.push('检查外部链接是否为交付依赖及其稳定性');
  if (data.audience === 'internal') {
    check(/<dialog\b/.test(html) && /\.showModal\(/.test(html) && /\.close\(/.test(html), '缺少主持弹窗或打开/关闭逻辑');
  }
  warnings.push('静态检查不能替代浏览器实测、正文核对或公司合规审批');
  return { valid: errors.length === 0, errors, warnings };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv.slice(2).find(a => !a.startsWith('--'));
  if (!file) throw new Error('用法：node validate-plan.mjs <方案.html> [--template]');
  const result = validate(await readFile(file, 'utf8'), process.argv.includes('--template'));
  console.log(JSON.stringify({ file, ...result }, null, 2));
  if (!result.valid) process.exitCode = 1;
}
