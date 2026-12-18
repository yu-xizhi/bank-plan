import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {validate} from './validate-plan.mjs';
const template=await readFile(new URL('../assets/bank-plan-layout.html', import.meta.url),'utf8');
const html=template.replace(' data-template="true"','');
const original=JSON.parse(html.match(/<script id="plan-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
function altered(fn){const d=structuredClone(original);fn(d);return html.replace(/(<script id="plan-data" type="application\/json">)[\s\S]*?(<\/script>)/,(_,a,b)=>a+JSON.stringify(d)+b);}
assert(validate(template,true).valid);assert(!validate(template).valid);assert(validate(html).valid);
for(const [name,change] of [
 ['wrong total',d=>d.budget.total=100],['over cap',d=>d.budget.cap=100],
 ['overlap',d=>d.agenda.push({start:'15:00',end:'16:00',owner:'主持人',title:'互动'})],
 ['wrong duration',d=>d.durationMinutes=80],['missing owner',d=>d.agenda[0].owner=''],
 ['pending has price',d=>d.budget.items[0].status='pending'],['negative price',d=>d.budget.items[0].unitPrice=-1]
]) assert(!validate(altered(change)).valid,name);
assert(!validate(html.replace('href="#agenda"','href="#absent"')).valid);
assert(!validate(html.replace('data-section="host"','data-section="other"')).valid);
assert(validate(altered(d=>{d.budget.items[0].status='pending';d.budget.items[0].unitPrice=null;d.budget.knownSubtotal=0;d.budget.total=null})).valid);
console.log('13 checks passed: valid template/draft, template rejection, budgets, timing, owners, links, modules, pending costs');
