// Node 18+, offline. Never fetch assets or evaluate case data.
import fs from 'node:fs'
import path from 'node:path'
import {validate} from './validate-plan.mjs'
import {createRequire} from 'node:module'
const [file,out,...flags]=process.argv.slice(2)
const assert=(c,m)=>{if(!c)throw Error(m)}
assert(file&&out,'node scripts/build.mjs event.json 新目录 [--pptx] [--png]')
const e=JSON.parse(fs.readFileSync(file,'utf8')), base=fs.realpathSync(path.dirname(file))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const txt=s=>esc(s).replaceAll('\n','<br>')
const filled=s=>typeof s==='string'&&s.trim()&&!/TODO|待填写|请在此|待讲师补充|\{\{/.test(s)
const lines=a=>a.map(s=>'<p>'+txt(s)+'</p>').join('')
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+txt(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
const pad=n=>String(n).padStart(2,'0')
const files=new Map(),put=(key,data)=>files.set(key,data)
assert(!fs.existsSync(out)||!fs.readdirSync(out).length,'请指定空目录，避免覆盖旧稿')
for(const k of 'title tag promise takeaway place date partner sharedBudget registration risk short answer'.split(' '))assert(filled(e[k]),'缺少 '+k)
for(const k of 'agenda value roles confirmations preparation host invite faq followup materials slides exercise columns images'.split(' '))assert(Array.isArray(e[k])&&e[k].length&&(['agenda','slides','images'].includes(k)||e[k].every(filled)),'检查 '+k)
assert(typeof e.demo==='boolean','需明确是否演练')
const media=e.images.map(({file,source,alt})=>{
 assert(filled(source)&&filled(alt),'缺图源或图注')
 const p=fs.realpathSync(path.resolve(base,file))
 assert(p.startsWith(base+path.sep)&&/\.(png|jpe?g)$/i.test(p),'仅接受活动目录中的本地 PNG/JPEG')
 const b=fs.readFileSync(p),png=b.readUInt32BE(0)===0x89504e47
 assert(png||b.readUInt16BE(0)===65535-39,'无效图片')
 return 'data:image/'+(png?'png':'jpeg')+';base64,'+b.toString('base64')
})
const img=i=>'<img alt="'+esc(e.images[i].alt)+'" src="'+media[i]+'">'
assert(e.agenda.every(r=>r.slice(0,2).every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))),'时间使用同日 HH:MM')
const a=e.agenda.map(([start,end,title,owner,task])=>({start,end,title,owner,task}))
assert(a.every(r=>Object.values(r).every(filled))&&a[e.lesson],'议程或主讲索引无效')
const start=a[0].start,end=a.at(-1).end,duration=mins(end)-mins(start)
const lesson=a[e.lesson],len=mins(lesson.end)-mins(lesson.start)
let full=0,fast=0
for(const [label,title,body,tip,i,m,core,note] of e.slides){
 assert([label,title,body,tip,note].every(filled)&&note.length>=20&&typeof core==='boolean'&&Number.isFinite(m)&&m>0,'缺逐页内容、口播或时间')
 assert(i===null||media[i],'无对应插图')
 full+=m;if(core)fast+=m
}
assert(media[e.cover]&&new Set(e.slides.filter(s=>s[4]!=null).map(s=>media[s[4]])).size>=Math.min(3,e.slides.length),'请配齐主视觉和不同情境图')
assert(full===len&&fast>0,'主课件分钟数与主讲环节不符')
const costs=e.budget.items.map(({count,extra,...i})=>{
 assert(['all','clients','staff','fixed'].includes(count)&&Number.isInteger(extra)&&extra>=0,'检查预算计数')
 return {...i,quantity:({all:e.clients+e.staff,clients:e.clients,staff:e.staff,fixed:0})[count]+extra}
})
const cents=x=>Math.round(x*100)
const known=costs.reduce((n,i)=>n+(i.unitPrice==null?0:cents(i.unitPrice*i.quantity)),0)
const budget={...e.budget,items:costs,knownSubtotal:known/100,total:costs.some(i=>i.status==='pending')?null:(known+cents(e.budget.contingency))/100}
const money=n=>n==null?'待询价':n.toFixed(2)+' 元'
const css=`*{box-sizing:border-box}body{margin:0;color:#142e46;background:#faf7f0;font:18px/1.75 "PingFang SC","Microsoft YaHei",sans-serif}main{max-width:1020px;margin:auto;padding:4vw}h1,h2,h3{font-family:"Songti SC","Noto Serif CJK SC",serif;line-height:1.34}h1{font-size:clamp(34px,5vw,66px);margin:18px 0}h2{font-size:29px}p{margin:.65em 0}small,footer{font-size:14px;color:#70532c}a{color:inherit;text-underline-offset:5px}header{display:grid;grid-template-columns:55% 45%;align-items:center;background:#102a42;color:#fff8eb}header>div{padding:4vw}header img{width:100%;height:100%;object-fit:cover;min-height:300px}header small{color:#ebc281}section{padding:22px 0;border-bottom:1px solid #c8bdac}nav{display:flex;gap:8px 22px;flex-wrap:wrap;padding:20px 0;font-size:15px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:left;vertical-align:top;padding:10px 8px;border-bottom:1px solid #c8bdac}th{color:#845825;font-size:15px}td:first-child{white-space:nowrap}footer{margin:35px 0}button{font:inherit;cursor:pointer;background:#142e46;color:white;border:0;padding:8px 18px}dialog{max-width:min(720px,92vw);border:0;padding:32px;color:inherit}dialog::backdrop{background:#102a42aa}.print{display:none}article{break-inside:avoid} @media(max-width:680px){header{display:flex;flex-direction:column-reverse}header img{min-height:0;height:220px}header>div{width:100%}body{font-size:16px}table{min-width:620px}}@page{size:A4;margin:16mm}@media print{body{background:white;font-size:11pt}main{padding:0;max-width:none}header{display:block;color:inherit;background:white}header>div{padding:0}header img,button,nav,dialog{display:none!important}section{padding:8px 0}h1{font-size:27pt}h2{font-size:16pt;break-after:avoid}tr{break-inside:avoid}.scroll{overflow:visible}table{min-width:0;font-size:10pt}td,th{padding:5px}.print{display:block}}`
const page=(name,body,more='')=>'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(e.title+' · '+name)+'</title><style>'+css+more+'</style><body>'+body+'</body></html>'
const mark=e.demo?'演练样例 · ':''
const credit=e.credit===false?'':'<footer>〈 &nbsp; 活动工具设计 · 小于</footer>'
const meta=mark+e.date+' · '+start+'–'+end+' · '+e.place
const route=e.slides.map((s,i)=>s[6]?i+1:null).filter(Boolean).join(' → ')
const planTime='标准 '+full+' 分钟，压缩 '+fast+' 分钟。保留第 '+route+' 页。'+e.short
for(const internal of [false,true]){
 const sec=[]
 const add=(id,t,body)=>sec.push([id,t,body])
 add('overview','活动概览',lines([e.partner,meta,e.clients+' 位客户，'+duration+' 分钟。'+e.takeaway]))
 add('agenda','活动流程',table(['时段','环节','负责','客户体验'],a.map(r=>[r.start+'–'+r.end,r.title,r.owner,r.task])))
 add('value','合作价值',lines(e.value))
 add('roles','双方分工',lines(e.roles))
 add('budget','费用与承担',lines([e.sharedBudget])+(internal?table(['项目','数量','单价','小计','状态与依据','承担方'],costs.map(i=>[i.name,i.quantity,money(i.unitPrice),money(i.unitPrice==null?null:cents(i.unitPrice*i.quantity)/100),({estimate:'估算',quoted:'已报价',pending:'待询价'})[i.status]+' · '+i.basis,i.owner]))+lines(['已知小计 '+money(budget.knownSubtotal)+'，机动 '+money(budget.contingency)+'，合计 '+money(budget.total)+'。上限 '+(budget.cap==null?'待确认':money(budget.cap))+'。']):''))
 add('confirmations','需双方确认',lines(e.confirmations))
 if(internal){
 add('preparation','筹备倒排',lines(e.preparation))
 add('invitation','邀约与提醒',lines(e.invite))
 add('host','主持与交接','<button id="open">打开主持稿</button><dialog><button id="close">关闭</button>'+lines(e.host)+'</dialog><div class="print">'+lines(e.host)+'</div>'+lines([planTime]))
 add('faq','现场预案',lines(e.faq))
 add('materials','物料与图源',lines([...e.materials,...e.images.map(i=>i.alt+' · '+i.source)]))
 add('followup','会后服务',lines(e.followup))
 }
 add('compliance','活动说明',lines([e.risk,'参与和领取材料均无需开户或交易。']))
 const data={version:'2.0',audience:internal?'internal':'bank',title:e.title,durationMinutes:duration,agenda:a,headcount:{clients:e.clients,staff:e.staff},confirmations:e.confirmations,...(internal?{budget}:{sharedBudget:e.sharedBudget})}
 const name=internal?'内部执行手册':'银行沟通方案'
 const html=page(name,`<header><div><small>${mark+name}</small><h1>${txt(e.title)}</h1>${txt(e.promise)}</div>${img(e.cover)}</header><main><nav>${sec.map(([id,t])=>'<a href="#'+id+'">'+t+'</a>').join('')}</nav>${sec.map(([id,t,b])=>'<section id="'+id+'" data-section="'+id+'"><h2>'+t+'</h2>'+b+'</section>').join('')}${internal?credit:''}</main><script id="plan-data" type="application/json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>`+(internal?`<script>const d=document.querySelector('dialog'),o=document.getElementById('open');o.onclick=()=>d.showModal();document.getElementById('close').onclick=()=>d.close();d.onclose=()=>o.focus()</script>`:''))
 const result=validate(html);assert(result.valid,result.errors.join('、'));console.log(name,result.warnings)
 put((internal?'内部/':'银行/')+name+'.html',html)
}
const panels=e.slides.map(([l,t,b,q,i],j)=>`<article ${j?'hidden':''} class="${i==null?'plain':'photo'}"><div><span>${pad(j+1)}　/　${txt(l)}</span><h1>${txt(t)}</h1><p>${txt(b)}</p><strong>${txt(q)}</strong></div>${i==null?'':img(i)}</article>`).join('')
put('客户/现场主课件.html',page('现场主课件',panels+`<aside>${txt(e.risk)}</aside><nav><button id="prev">上一页</button><output>1 / ${e.slides.length}</output><button id="next">下一页</button><button id="screen">全屏</button></nav><script>
const pages=[...document.querySelectorAll('article')];let n=0
function show(i){n=Math.min(pages.length-1,Math.max(0,i));pages.forEach((s,j)=>s.hidden=j!==n);document.querySelector('output').textContent=(n+1)+' / '+pages.length}
document.querySelector('#prev').onclick=()=>show(n-1);document.querySelector('#next').onclick=()=>show(n+1)
const root=document.documentElement
document.querySelector('#screen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else if(root.requestFullscreen)root.requestFullscreen();else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen();else window.print()}
document.onkeydown=ev=>{if(ev.key==='ArrowRight'||ev.key==='PageDown'||(ev.key===' '&&ev.target.tagName!=='BUTTON')){ev.preventDefault();show(n+1)}if(ev.key==='ArrowLeft'||ev.key==='PageUp')show(n-1);if(ev.key==='Home')show(0);if(ev.key==='End')show(pages.length-1)}
</script>`,`article:not([hidden]){display:grid}article{grid-template-columns:57% 43%;min-height:90svh;align-items:center}article>div{padding:5vw}article img{width:100%;height:90svh;object-fit:cover}article span{font-size:1.45vw;letter-spacing:.12em;color:#966126}article h1{font-size:min(4.3vw,8vh);margin:3vh 0}article p{font-size:min(2.12vw,4vh);line-height:1.65}strong{display:block;margin-top:3vh;font-size:min(1.77vw,3vh);color:#975520}article.plain{grid-template-columns:100%;background:#112e46;color:#fff6e5}article.plain>div{max-width:85vw;margin:auto}article.plain strong,article.plain span{color:#f2bd7d}nav{display:flex;justify-content:flex-end;align-items:center;gap:12px;padding:0 2vw;height:10svh;background:#10283e;color:white}nav button{font-size:15px;padding:5px 9px}aside{position:fixed;bottom:2.4vh;left:2vw;color:#eee;font-size:min(1.05vw,1.95vh);max-width:60%}@media(max-width:760px) and (orientation:portrait){article{grid-template-columns:100%;min-height:0}article img{height:34vh;grid-row:1}article h1{font-size:29px}article p,article span,strong{font-size:16px}aside{position:static;padding:14px;color:inherit;font-size:12px;max-width:none}nav{justify-content:center}}@page{size:landscape;margin:0}@media print{article[hidden],article:not([hidden]){display:grid!important;break-after:page;min-height:94vh;print-color-adjust:exact}article img{display:block!important;height:90vh}aside{color:#795227;position:fixed;max-width:100%;bottom:1vh;padding:0 2vw;background:white}}`))
put('内部/逐页讲稿.html',page('讲师用',`<main><small>讲师用　/　${txt(e.title)}</small><h1>逐页讲稿</h1>${lines([planTime,'互动参考答案｜'+e.answer])}${e.slides.map(([l,t,b,q,i,m,core,note],j)=>'<article><h2>'+pad(j+1)+'　'+txt(l)+'</h2><small>'+m+' 分钟 · '+(core?'必讲':'可略')+'</small>'+lines([note])+'</article>').join('')}</main>`))
put('客户/随堂练习-A4.html',page('练习纸','<main><small>'+txt(e.tag)+'</small><h1>'+txt(e.title)+'</h1>'+lines(e.exercise)+table(e.columns,Array.from({length:7},()=>e.columns.map(()=>'')))+lines(['我会先核对的日期和事项　________________________________','这张练习纸由您保管，无需填写姓名或交回。'])+'<small>'+txt(e.risk)+'</small></main>','td{height:13mm;border:1px solid #bbb}th{width:25%}@media print{h1{font-size:24pt}table{margin:6mm 0}p{font-size:12pt}}'))
const review=['报名人数','实际到场','到场率（到场÷报名，分母为零时不计算）','匿名问题','客户反馈','获授权的后续服务需求数','实际支出与凭据','与预算差异及原因','银行复办意愿','保留和改进事项','下一步、负责人、截止日']
put('内部/会后复盘.csv','\uFEFF项目,实际记录,统计口径或凭证\r\n'+review.map(r=>r+',,').join('\r\n'))
put('内部/费用明细.csv','\uFEFF项目,数量,单价,金额,状态,承担方,依据\r\n'+costs.map(i=>[i.name,i.quantity,i.unitPrice??'',i.unitPrice==null?'':cents(i.quantity*i.unitPrice)/100,({estimate:'估算',quoted:'已报价',pending:'待询价'})[i.status],i.owner,i.basis].map(x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n机动费用,,,'+budget.contingency+'\r\n预计合计,,,'+(budget.total??'待询价'))
put('内部/邀约与主持.txt',[...e.invite,...e.host].join('\n\n'))
const wrap=(s,n)=>Array.from(s).reduce((r,c,i)=>{if(i%n===0)r.push('');r[r.length-1]+=c;return r},[])
const svgText=(s,y,size,n,color='#112c44')=>wrap(s,n).map((l,i)=>'<text x="78" y="'+(y+i*size*1.38)+'" font-size="'+size+'" fill="'+color+'">'+esc(l)+'</text>').join('')
const poster=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1920" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="#FCF6E9"/><image xlink:href="${media[e.cover]}" width="1080" height="850" preserveAspectRatio="xMidYMid slice"/><g font-family="PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif">${svgText(mark+e.tag,951,34,26,'#92531d')}<g font-weight="bold">${svgText(e.title,1110,Math.min(100,Math.floor(910/Array.from(e.title).length)),32)}</g>${svgText(e.promise,1230,51,17)}${svgText(e.takeaway,1430,37,24)}${svgText(e.date+'　'+start+'–'+end,1610,38,24)}${svgText(e.place,1680,38,24)}${svgText(e.registration,1810,34,27,'#834619')}</g></svg>`
assert([e.title,e.promise,e.takeaway,e.date,e.place,e.registration,mark+e.tag].every((x,i)=>Array.from(x).length<=[22,34,48,13,23,54,26][i]),'海报长文案需缩写或重排')
put('客户/邀约海报.svg',poster)
const req=createRequire(import.meta.url)
if(flags.includes('--png'))put('客户/邀约海报.png',await req('sharp')(Buffer.from(poster)).png().toBuffer())
if(flags.includes('--pptx')){
 const Pptx=req('pptxgenjs'),ppt=new Pptx()
 ppt.layout='LAYOUT_WIDE';ppt.author='';ppt.title=e.title;ppt.company=''
 e.slides.forEach(([l,t,b,q,i,m,core,note],j)=>{
 const s=ppt.addSlide(),dark=i===null,ink=dark?'FFF7E9':'122F47',gold=dark?'F0BB7B':'925823',x=dark?1.1:.68,w=dark?11:6.5
 s.background={color:dark?'102A42':'FAF6ED'}
 const text=(str,y,h,size,color,bold=false)=>s.addText(str,{x,y,w,h,fontFace:'Microsoft YaHei',fontSize:size,color,bold,margin:0,fit:'shrink',valign:'middle',paraSpaceAfter:0})
 if(!dark)s.addImage({data:media[i],x:7.55,y:0,w:7.5,h:7.5,sizing:{type:'cover',w:5.78,h:7.5}})
 text(pad(j+1)+'   /   '+l,.65,.46,15,gold)
 text(t,1.3,1.85,dark?39:33,ink,true);text(b,3.32,1.8,20,ink);text(q,5.42,1,17,gold,true)
 s.addText(e.risk,{x:.68,y:6.71,w:dark?11:6.5,h:.55,fontFace:'Microsoft YaHei',fontSize:10,color:ink,margin:0,fit:'shrink'})
 s.addNotes([m+' 分钟 · '+(core?'必讲':'可略'),note])
 })
 put('内部/主课件-含演讲者备注.pptx',await ppt.write({outputType:'nodebuffer',compression:true}))
}
const paper='@media print{main{padding:0}h1{font-size:23pt}article{break-after:page}article:last-child{break-after:auto}td{height:9.5mm;padding:1mm 2mm}th{padding:1mm 2mm}table{min-width:0}tr{break-inside:avoid}}'
const register=Array.from({length:Math.max(1,Math.ceil(e.clients/18))},(_,k)=>{
 const rows=Array.from({length:Math.min(18,e.clients-18*k)},(_,j)=>[pad(18*k+j+1),'','□',''])
 return '<article><small>'+txt(meta)+'</small><h1>'+txt(e.title)+' · 到场登记</h1><p>联络人按预约编号核对，无需填写电话、证件号或资产信息。</p>'+table(['序号','预约编号','已到场','备注'],rows)+'<p>本页到场 ______ 人　　核对人 __________　　第 '+(k+1)+' 页</p></article>'
}).join('')
put('内部/到场登记-A4.html',page('到场登记','<main>'+register+'</main>',paper))
const card='<div class="card"><small>'+txt(e.title)+'</small><h2>今天哪一步最有用？</h2><p>□ 已经能自己完成　 □ 想再练一次　 □ 仍有疑问</p><p>我最想带回去用的是</p><hr><p>下一次，我还想了解</p><hr><small>自愿匿名填写，请勿留下姓名、联系方式或账户信息。</small></div>'
put('客户/匿名反馈-A4.html',page('匿名反馈','<main>'+card+card+'</main>',paper+'.card{padding:7mm 0}.card+.card{border-top:1px dashed #a38a6b}.card hr{margin:10mm 0 5mm;border:0;border-top:1px solid #a38a6b}'))
const index=['银行','客户','内部'].map((group,i)=>'<section><h2>'+['与银行沟通','现场放映与印刷','同事备课与执行'][i]+'</h2>'+Array.from(files.keys()).filter(k=>k.startsWith(group+'/')).map(k=>'<p><a href="'+encodeURI(k)+'">'+esc(k.slice(group.length+1))+'</a></p>').join('')+'</section>').join('')
put('开始使用.html',page('使用目录','<header><div><small>'+mark+'活动工作包</small><h1>'+txt(e.title)+'</h1>'+txt(e.promise)+'</div>'+img(e.cover)+'</header><main><p>'+txt(meta)+'</p><p>请先完整解压，再在浏览器打开目录。用方向键翻页，讲稿留在主讲人设备上。含备注的 PPTX 和内部材料仅供同事使用。</p>'+lines([planTime])+index+'</main>'))
for(const [key,value] of files){
 if((key.startsWith('银行/')||key.startsWith('客户/'))&&typeof value==='string')assert(!/小于|费用底价|获客目标|内部执行手册/.test(value),'请移除内部信息')
}
for(const [key,value] of files){
 const p=path.join(out,key);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,value)
}
console.log(files.size+' 件，主课 '+full+' 分钟，短版 '+fast+' 分钟，费用 '+money(budget.total))
