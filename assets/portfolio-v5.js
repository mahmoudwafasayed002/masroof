/* Masroof portfolio extension — local data, isolated from monthly budget. */
(function () {
'use strict';
const KEY='masroof_portfolio_v1', LABEL={gold:'الذهب',rental:'العقارات المؤجرة',fund:'الاستثمارات المالية',fx:'العملات الأجنبية',cash:'مدخرات مستقلة',other:'أصول أخرى',debt:'الديون والالتزامات'};
const fresh=()=>({version:1,assets:[],events:[],quotes:{},goal:0});

const cents=n=>{const v=Math.round(Number(n)*100);if(!Number.isSafeInteger(v)||v<0)throw Error('أدخل مبلغًا صالحًا غير سالب');return v};
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const now=()=>new Date().toISOString();
const today=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-')};
const val=(a,s)=>a.type==='fx'?(s.fx?.rates?.[a.code]>0?Math.round(a.units*100/s.fx.rates[a.code]):null):a.type==='gold'?(s.quotes[a.karat]?.price!=null?Math.round(a.grams*s.quotes[a.karat].price):null):a.value;
const annual=a=>a.type==='safe'?Math.round(a.cost*a.rate/100):a.type==='rental'?((a.mode==='rate'?Math.round(a.cost*a.rate/100):a.mode==='year'?a.rent:a.rent*12)-(a.fees||0)):a.type==='fund'?Math.round(a.cost*a.rate/100):0;
function totals(s){let assets=0,debts=0,cost=0,expected=0,actual=0,missing=0,profits=0,alloc={};for(const a of s.assets){let v=val(a,s);if(a.type==='debt'){debts+=v||0;continue}if(v===null)missing++;else {assets+=v;alloc[a.type]=(alloc[a.type]||0)+v;profits+=v-a.cost}cost+=a.cost;expected+=annual(a)}for(const e of s.events)if(e.kind==='return')actual+=e.amount;return{assets,debts,net:assets-debts,cost,expected,actual,missing,profits,alloc}}
function record(s,source,amount,dest,date){const a=s.assets.find(x=>x.id===source);if(!a||!['safe','rental','fund'].includes(a.type)||!Number.isSafeInteger(amount)||amount<=0)throw Error('اختر مصدر عائد ومبلغًا صحيحًا');const target=dest?s.assets.find(x=>x.id===dest&&x.type==='fund'):null;if(dest&&!target)throw Error('اختر صندوقًا صالحًا');if(target?.id===source)throw Error('اختر صندوقًا مختلفًا عن مصدر العائد');s.events.push({id:id(),kind:'return',source,name:a.name,amount,date,destination:target?.name||'',target:target?.id||''});if(target){target.cost+=amount;target.value+=amount;}return s}
function valid(s){if(!s||s.version!==1||!Array.isArray(s.assets)||!Array.isArray(s.events)||!s.quotes||typeof s.quotes!=='object'||Array.isArray(s.quotes))throw Error('ملف غير صالح');const num=x=>Number.isSafeInteger(x)&&x>=0;const ids=new Set();for(const a of s.assets){if(!a||typeof a.id!=='string'||ids.has(a.id)||typeof a.name!=='string'||(!Object.hasOwn(LABEL,a.type)&&a.type!=='safe')||!num(a.cost)||!num(a.value)||!num(a.rent)||!Number.isFinite(a.rate)||a.rate<0||a.rate>1000||!Number.isFinite(a.grams)||a.grams<0||!['18','21','24'].includes(String(a.karat))||![1,2,4,12].includes(a.frequency)||typeof a.date!=='string')throw Error('بيانات أصل غير صالحة');ids.add(a.id)}for(const [k,q] of Object.entries(s.quotes))if(!['18','21','24'].includes(k)||!num(q.price)||q.price<=0||typeof q.date!=='string')throw Error('سعر غير صالح');for(const e of s.events)if(!e||!['return','create','update','delete','sell','deposit','withdraw','fee'].includes(e.kind)||!num(e.amount)||typeof e.name!=='string'||typeof e.date!=='string')throw Error('سجل غير صالح');if(s.assets.some(a=>a.type==='fx'&&(!/^[A-Z]{3}$/.test(a.code)||!Number.isFinite(a.units)||a.units<=0)||a.fees!=null&&!num(a.fees)||a.growthRate!=null&&(!Number.isFinite(a.growthRate)||a.growthRate< -100||a.growthRate>1000)||a.shares!=null&&(!Number.isSafeInteger(a.shares)||a.shares<=0||!num(a.unitCost)||!num(a.unitNow)||a.shares*a.unitCost!==a.cost||a.shares*a.unitNow!==a.value)||a.exitValue!=null&&!num(a.exitValue)||a.exitDate!=null&&typeof a.exitDate!=='string')||s.events.some(e=>e.gain!=null&&!Number.isSafeInteger(e.gain)))throw Error('بيانات غير صالحة');if(!num(s.goal))throw Error('هدف غير صالح');return s}
const GOLD_FEED='https://raw.githubusercontent.com/mahmoudwafasayed002/masroof/gold-prices/gold-prices.json';
const MAX_AGE=3*60*60*1000;
function parseQuote(data,clock=Date.now()){
 if(data?.source!=='Qintar (قنطار)'||data.currency!=='EGP'||data.unit!=='gram')throw Error('مصدر السعر غير صالح');
 const ts=Date.parse(data.updated_at);
 if(!Number.isFinite(ts)||ts>clock+600000||clock-ts>MAX_AGE)throw Error('السعر الوارد قديم أو غير صالح');
 const quotes={};
 for(const k of [18,21,24]){const q=data.prices?.[k];if(!q||typeof q.buy!=='number'||typeof q.sell!=='number'||!Number.isFinite(q.buy)||!Number.isFinite(q.sell)||q.buy<=0||q.sell<q.buy||q.sell>=1000000)throw Error('سعر غير صالح');quotes[k]={price:cents(q.buy),sell:cents(q.sell),date:new Date(ts).toISOString(),source:'Qintar (قنطار)'}}
 if(!(quotes[24].price>quotes[21].price&&quotes[21].price>quotes[18].price))throw Error('ترتيب أسعار العيارات غير صالح');
 return quotes;
}

function migrate(old){
 const s=JSON.parse(JSON.stringify(old||fresh()));
 for(const a of s.assets){
  if(a.type==='safe')Object.assign(a,{type:'rental',owner:'share',mode:'rate'});
  if(a.type==='rental'){a.mode??='month';a.owner??='full'}
 }
 s.history??={};s.closedCost??=0;
 if(!Number.isSafeInteger(s.closedCost)||s.closedCost<0||typeof s.history!=='object'||Array.isArray(s.history)||s.fx&&(!Number.isFinite(s.fx.time)||!Number.isFinite(s.fx.next)||!s.fx.rates||Object.entries(s.fx.rates).some(([k,v])=>!/^[A-Z]{3}$/.test(k)||!Number.isFinite(v)||v<=0)))throw Error('بيانات الأصول غير صالحة');
 return valid(s);
}
function dispose(a,qty,amount){
 const gold=a.type==='gold',fx=a.type==='fx',factor=gold?1000:fx?100:1;
 const basis=Math.round((gold?a.grams:fx?a.units:a.value)*factor),sold=Math.round(qty*factor);
 if(!Number.isSafeInteger(sold)||sold<=0||sold>basis||!Number.isSafeInteger(amount)||amount<0)throw Error('راجع الكمية والمبلغ المتاح');
 const cost=sold===basis?a.cost:Math.round(a.cost*(sold/basis));
 a.cost-=cost;
 if(gold)a.grams=(basis-sold)/factor;else if(fx)a.units=(basis-sold)/factor;else a.value-=sold;
 return {gain:amount-cost,cost,closed:sold===basis};
}
function annualEstimate(a){
 const rent=annual(a),growth=Math.round(a.cost*a.growthRate/100);
 return {rent,growth,total:rent+growth,percent:a.cost?(rent+growth)*100/a.cost:null}
}
function propertyRows(a){
 const shares=a.shares?pair('عدد الأسهم',num(a.shares))+pair('شراء السهم',money(a.unitCost))+pair('سعر السهم الحالي',money(a.unitNow)):'';
 if(a.growthRate==null)return shares;
 const est=annualEstimate(a);
 return shares+pair('نمو رأس المال السنوي المقدّر',pct(a.growthRate)+' · '+money(est.growth))+pair('صافي الإيجار السنوي المقدّر',pct(a.cost?est.rent*100/a.cost:null)+' · '+money(est.rent))+pair('إجمالي العائد السنوي المقدّر',pct(est.percent)+' · '+money(est.total))+'<small>تقدير لسنة واحدة على تكلفة الشراء. نمو السعر مش دخل نقدي ومش مضاف لقيمة الحصة الحالية.</small>';
}
function sellProperty(a,amount){
 if(a.type!=='rental'||!Number.isSafeInteger(amount)||amount<0)throw Error('راجع قيمة البيع');
 return {cost:a.cost,gain:amount-a.cost,closed:true};
}
function propertyIncome(s,a){
 const events=s.events.filter(e=>e.source===a.id);
 return {rent:events.filter(e=>e.kind==='return').reduce((v,e)=>v+e.amount,0),fees:events.filter(e=>e.kind==='fee').reduce((v,e)=>v+e.amount,0)};
}
function performance(s){
 const t=totals(s);
 const realized=s.events.reduce((v,e)=>v+(e.kind==='return'?e.amount:e.kind==='fee'?-e.amount:e.gain||0),0);
 const basis=t.cost+(s.closedCost||0),net=realized+t.profits;
 return {...t,realized,netGain:net,percent:basis?net*100/basis:null};
}
const monthlyRent=a=>Math.round((annual(a)+(a.fees||0))/12);
function receiveRent(state,aid,event){
 const c=state.currentCycle,{amount,date,rentMonth}=event;
 if(state.settings.currency!=='EGP'||!state.accounts.some(a=>a.id===aid)||!Number.isSafeInteger(amount)||amount<=0||date<c.startDate||date>c.endDate||date>today()||event.target)throw Error('اختار حساب بالجنيه وتاريخ استلام داخل الشهر المالي الحالي');
 const income={id:id(),sourceName:'إيجار · '+event.name+' · '+rentMonth,totalAmountPiasters:amount,expectedDate:date,isConfirmed:true,accountId:aid,receipts:[{id:id(),amountPiasters:amount,date,accountId:aid,isEarly:false}]};
 event.incomeId=income.id;
 return {...state,currentCycle:{...c,extraIncomes:[income,...c.extraIncomes]}};
}
function wallet(state,aid,delta,note,date){
 if(!aid)return state;
 const c=state.currentCycle;
 if(state.settings.currency!=='EGP'||!state.accounts.some(a=>a.id===aid)||!Number.isSafeInteger(delta)||date<c.startDate||date>c.endDate)throw Error('اختار حساب بالجنيه وتاريخ داخل الشهر المالي الحالي');
 const entry={id:id(),accountId:aid,deltaPiasters:delta,reason:'other_adjustment',date,note,createdAt:now(),portfolio:true};
 return {...state,currentCycle:{...c,adjustments:[entry,...c.adjustments]}};
}
if(typeof module!=='undefined'&&module.exports){module.exports={monthlyRent,receiveRent,fresh,cents,val,annual,totals,record,valid,parseQuote,migrate,dispose,performance,wallet,sellProperty,propertyIncome,annualEstimate};return}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds={fund:['صندوق استثمار','أسهم','شهادة أو وديعة','صكوك أو سندات','استثمار آخر'],gold:['سبيكة','جنيه ذهب','مشغولات','ذهب آخر'],other:['سيارة','أرض','عقار غير مؤجر','أخرى']};
const colors=['#d69b28','#059669','#6366f1','#0891b2','#84a344','#db7496'];
const actions={return:'عائد مستلم',create:'إضافة',update:'تعديل',delete:'حذف',sell:'بيع',deposit:'إيداع',withdraw:'سحب',fee:'مصروف صيانة'};
let root,bridge,app,s,m,view,kind,item,mode,hidden,arabic,msg='',timer,busy,fxBusy,edit=false,refreshNote='',session=0;
const fmt=(x,d=2)=>new Intl.NumberFormat(arabic?'ar-EG':'en-US',{maximumFractionDigits:d}).format(x);
const money=x=>x==null?'غير مسعّر':hidden?'••••':`<bdi>${fmt(x/100)} ج.م</bdi>`;
const num=x=>hidden?'••••':fmt(x,3);
const pct=x=>hidden?'••••':x==null?'—':`<bdi>${fmt(x)}%</bdi>`;
const opt=(v,t,sel)=>`<option value="${esc(v)}" ${String(v)===String(sel)?'selected':''}>${esc(t)}</option>`;
const select=(key,title,options,value)=>`<label>${title}<select name="${key}">${options.map(x=>Array.isArray(x)?opt(...x,value):opt(x,x,value)).join('')}</select></label>`;
const input=(key,title,value='',type='number',extra='')=>`<label>${title}<input name="${key}" type="${type}" value="${esc(value)}" ${type==='number'?'step="'+(key==='grams'?'0.001':'0.01')+'" min="0" inputmode="decimal"':''} ${extra}></label>`;
const btn=(act,title,data='',style='')=>`<button type="button" class="${style}" data-act="${act}" data-key="${esc(data)}">${title}</button>`;
const pair=(title,value)=>`<div class="line"><span>${title}</span><strong>${value}</strong></div>`;
const card=(title,content)=>`<section class="box"><h2>${title}</h2>${content}</section>`;
const saveButton=title=>`<button class="primary" type="submit">${title}</button>`;
const form=(name,title,content,submit='حفظ')=>`<form class="box" data-form="${name}"><h2>${title}</h2>${content}${saveButton(submit)}</form>`;
const sum=(arr,fn)=>arr.reduce((v,a)=>v+(fn(a)||0),0);
const netWorth=(t)=>t.net+(app.settings.currency==='EGP'?m.actualTotalBalancePiasters+m.totalSavingsVaultPiasters:0);
const holdings=k=>s.assets.filter(a=>a.type===k);
function snapshot(next,metrics){
 const t=totals(next);
 if(!t.missing&&app.settings.currency==='EGP')next.history[today().slice(0,7)]=t.net+metrics.actualTotalBalancePiasters+metrics.totalSavingsVaultPiasters;
}
function commit(next,change=app){
 valid(next);
 const metrics=bridge.metrics(change);
 snapshot(next,metrics);
 if(bridge.conflict)throw Error('اتغيرت البيانات في نافذة تانية. أعد تحميل التطبيق قبل الحفظ.');
 const nextApp={...change,portfolio:next};
 bridge.save(nextApp);app=nextApp;m=metrics;s=next;
}
function dashboard(){
 const t=performance(s),egp=app.settings.currency==='EGP';
 let slices=[],angle=0;
 const breakdown=Object.keys(LABEL).filter(k=>k!=='debt'&&t.alloc[k]>0).map((k,i)=>{
 const percent=t.alloc[k]*100/t.assets;
 slices.push(colors[i]+' '+angle+'% '+(angle+=percent)+'%');
 return pair(`<i style="background:${colors[i]}"></i>${LABEL[k]}`,pct(percent));
 }).join('');
 return `<div class="hero"><small>${egp?'صافي الثروة':'صافي الأصول بالجنيه فقط'}</small><h2>${money(netWorth(t))}</h2>
 ${t.missing?'<p>التقييم غير مكتمل · فيه أصول بدون سعر</p>':''}
 ${egp?pair('الحسابات والادخار',money(m.actualTotalBalancePiasters+m.totalSavingsVaultPiasters)):''}
 ${pair('الأصول المستقلة',money(t.assets))}${pair('الالتزامات',money(t.debts))}</div>
 ${card('أداء الأصول',pair('رأس المال الحالي',money(t.cost))+pair('صافي الربح والخسارة',money(t.netGain)+' · '+pct(t.percent))+pair('محقق',money(t.realized))+pair('غير محقق',money(t.profits))+pair('متوسط شهري متوقع',money(Math.round(t.expected/12)))+pair('سنوي متوقع',money(t.expected))+'<small>نسبة الربح على تكلفة الأصول الحالية والمباعة. العوائد المتوقعة مش مضمونة.</small>')}
 <div class="tiles">${Object.keys(LABEL).map((k,i)=>btn('category',`<i style="background:${colors[i]||'#e37878'}"></i>${LABEL[k]}<strong>${money(holdings(k).some(a=>val(a,s)==null)?null:sum(holdings(k),a=>val(a,s)))}</strong><small>${holdings(k).length?'عرض وإضافة ‹':'+ إضافة'}</small>`,k,'tile')).join('')}</div>
 ${t.assets?card('توزيع الأصول',`<div class="allocation">${hidden?'':`<div class="ring" style="background:conic-gradient(${slices.join(',')})"></div>`}<div>${breakdown}</div></div>`):''}`;
}
function goldPanel(){
 const qs=Object.values(s.quotes),dates=qs.map(q=>Date.parse(q.date)).filter(Number.isFinite);
 const stamp=dates.length?Math.min(...dates):0;
 const all=holdings('gold'),cost=sum(all,a=>a.cost),value=all.some(a=>val(a,s)==null)?null:sum(all,a=>val(a,s));
 return card('سعر شراء التاجر للجرام',`<div class="prices">${[24,21,18].map(k=>{
 const pieces=holdings('gold').filter(a=>+a.karat===k),q=s.quotes[k];
 return btn('karat',`<strong>عيار ${k}</strong><bdi>${q?fmt(q.price/100)+' ج.م':'غير متاح'}</bdi><small>${num(sum(pieces,a=>a.grams))} جم</small><span>+ إضافة</span>`,k,'tile')
 }).join('')}</div>
 <small>${stamp?'آخر تحديث '+esc(new Date(stamp).toLocaleString(arabic?'ar-EG':'ar-EG-u-nu-latn',{timeZone:'Africa/Cairo',dateStyle:'short',timeStyle:'short'}))+(Date.now()-stamp>MAX_AGE?' · قديم':''):'لم يصل سعر بعد'} · المصدر <a target="_blank" rel="noopener noreferrer" href="https://qintar.app">قنطار</a>${qs.some(q=>q.source!=='Qintar (قنطار)')?' · يشمل أسعارًا يدوية':''}</small>
 ${btn('refresh',busy?'جاري التحديث…':'تحديث الآن')} <span role="status">${esc(refreshNote)}</span>
 ${pair("إجمالي قيمة الذهب",money(value))}${pair("إجمالي تكلفة الشراء",money(cost))}${pair("فرق القيمة",money(value==null?null:value-cost))}<details><summary>إدخال يدوي مؤقت</summary>${form('manual','سعر الجرام بالجنيه',[24,21,18].map(k=>input('q'+k,'عيار '+k)).join(''))}</details>`);
}
function category(){
 const list=holdings(kind);
 return (kind==='gold'?goldPanel():'')+(kind==='fx'?card('سعر الصرف بالجنيه',`${['USD','EUR','SAR'].map(code=>pair(code,s.fx?.rates?.[code]?fmt(1/s.fx.rates[code],4):'غير متاح')).join('')}<small>${s.fx?.time?esc(new Date(s.fx.time).toLocaleDateString('en-GB'))+(Date.now()-s.fx.time>172800000?' · قديم':''):'لم يتم التحديث'} · <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates By Exchange Rate API</a></small>${btn('fx',fxBusy?'جاري التحديث…':'تحديث سعر الصرف')}`):'')+
 btn('new','+ إضافة أصل','','primary')+list.map(a=>{
 const v=val(a,s),r=annual(a);
 return card(esc(a.name),`<small>${esc(a.sub||'')} ${a.type==='gold'?num(a.grams)+' جم · عيار '+esc(a.karat):a.type==='fx'?num(a.units)+' '+esc(a.code):a.type==='rental'?a.owner==='share'?'حصة عقارية':'ملكية كاملة':''}</small>${pair('القيمة الحالية',money(v))}
 ${kind==='debt'?'':pair('التكلفة',money(a.cost))+pair(kind==='rental'?'ربح زيادة القيمة الحالي (غير محقق)':'فرق القيمة',money(v==null?null:v-a.cost))}
 ${['rental','fund'].includes(kind)?(kind==='rental'&&a.growthRate!=null?'':pair(kind==='rental'?'صافي الإيجار السنوي المتوقع':'صافي العائد السنوي المتوقع',money(r)))+pair('متوسط الدفعة · '+a.frequency+' في السنة',money(Math.round(r/a.frequency)))+(a.nextPayout?pair('الدفعة القادمة',esc(a.nextPayout)):''):''}
 ${kind==='rental'?(()=>{const inc=propertyIncome(s,a);return pair('الإيجار الشهري لحصتك قبل المصاريف',money(monthlyRent(a)))+propertyRows(a)+pair('إيجار مستلم فعليًا',money(inc.rent))+pair('صيانة مدفوعة فعليًا',money(inc.fees))+(a.exitValue!=null&&a.exitValue>0?pair('قيمة البيع الصافية المتوقعة',money(a.exitValue))+pair('ربح البيع المتوقع',money(a.exitValue-a.cost))+pair('نسبة نمو سعر البيع',pct(a.cost?(a.exitValue-a.cost)*100/a.cost:null))+(a.exitDate?pair('تاريخ البيع المتوقع',esc(a.exitDate)):'')+'<small>توقع البيع منفصل عن الإيجار والقيمة الحالية.</small>':'')})():''}
 <div class="buttons">${['rental','fund'].includes(kind)?btn('return',kind==='rental'?'استلام الإيجار':'استلام عائد',a.id,'primary'):''}${kind==='fund'?btn('deposit','إيداع',a.id)+btn('withdraw','سحب',a.id):''}${kind==='rental'?btn('fee','صيانة',a.id):''}${['gold','fx','rental'].includes(kind)?btn('sell',kind==='rental'?'بيع الحصة / العقار':'بيع',a.id):''}${btn('edit','تعديل',a.id)}${btn('delete','حذف',a.id)}</div>`)
 }).join('');
}


const account=(title)=>app.settings.currency==='EGP'?select('account',title,[['','خارج الحسابات · بدون تحويل'],...app.accounts.map(a=>[a.id,a.name])],''):'';
function editor(){
 const a=item||{},k=kind;
 return form('asset',edit?'تعديل الأصل':'إضافة · '+LABEL[k],
 (kinds[k]?select('sub','النوع',kinds[k],a.sub):'')+
 input('name','اسم الأصل',a.name||'','text','maxlength="90" placeholder="اختياري"')+
 (k==='gold'?select('karat','العيار',[24,21,18],a.karat||21)+input('grams','الوزن بالجرام',a.grams||'','number','required'):'')+
 (k==='fx'?select('code','العملة',[...new Set(['USD','EUR','SAR',a.code,...Object.keys(s.fx?.rates||{})].filter(x=>x&&x!=='EGP'))],a.code)+input('units','المبلغ بالعملة الأجنبية',a.units||'','number','required'):'')+
 (k==='rental'?select('owner','الملكية',[['full','ملكية كاملة'],['share','حصة عقارية']],a.owner)+select('basis','إدخال قيمة الحصة',[['total','المبلغ الإجمالي'],['shares','عدد الأسهم × سعر السهم']],a.shares?'shares':'total')+input('shares','عدد الأسهم المملوكة',a.shares||'','number','required')+input('unitCost','سعر شراء السهم (ج.م)',a.shares?a.unitCost/100:'','number','required')+input('unitNow','سعر السهم الحالي (ج.م)',a.shares?a.unitNow/100:'','number','placeholder="لو فارغ هنستخدم سعر الشراء"'):'')+
 (k==='debt'?'':input('cost',k==='gold'?'إجمالي تكلفة الشراء بالمصنعية (ج.م)':k==='rental'?'تكلفة شراء حصتك (ج.م)':'التكلفة بالجنيه',edit?a.cost/100:'','number','required'))+
 (['gold','fx'].includes(k)?'':input('value',k==='debt'?'المتبقي من الدين':k==='rental'?'القيمة الحالية لحصتك':'القيمة الحالية',edit?a.value/100:'','number',k==='debt'?'required':'placeholder="اتركها فارغة لاستخدام التكلفة"'))+
 (k==='rental'?select('mode','طريقة حساب الإيجار',[['month','إيجار شهري'],['year','إيجار سنوي'],['rate','نسبة سنوية على التكلفة']],a.mode)+input('rent','الإيجار الشهري لحصتك (ج.م)',a.rent/100||0)+'<small id="monthlyRent"></small>'+input('fees','مصاريف وصيانة سنوية متوقعة',a.fees/100||0)+input('growthRate','الزيادة السنوية المقدّرة لرأس المال % (اختياري)',a.growthRate??'')+input('exitValue','قيمة البيع الصافية المتوقعة لحصتك (اختياري)',a.exitValue?a.exitValue/100:'')+input('exitDate','تاريخ البيع المتوقع (اختياري)',a.exitDate,'date'):'')+
 (['rental','fund'].includes(k)?input('rate',k==='rental'?'متوسط عائد الإيجار السنوي %':'نسبة العائد السنوي المتوقعة %',a.rate||0)+select('frequency','دورية الاستلام',[[12,'شهري'],[4,'ربع سنوي'],[2,'نصف سنوي'],[1,'سنوي']],a.frequency||12)+input('nextPayout','موعد الاستلام القادم (اختياري)',a.nextPayout,'date'):'')+
 input('date','التاريخ (اختياري)',a.date,'date','max="'+today()+'"')+
 (!edit&&k!=='debt'?account('خصم التكلفة من حساب (اختياري)'):'')+
 (edit?'<small>تعديل البيانات لا يعكس تحويلات الحساب السابقة.</small>':''),'حفظ الأصل');
}
function operation(){
 let a=item,rental=mode==='return'&&kind==='rental';
 return form('transaction',(rental?'استلام الإيجار':actions[mode])+' · '+esc(a.name),
 (mode==='sell'?(kind==='rental'?'<small>تسجيل بيع كامل حصتك أو العقار وإيقاف العائد المتوقع له. اكتب المبلغ الفعلي بعد رسوم البيع.</small>':input('qty',kind==='gold'?'الجرامات المباعة':'الكمية المباعة', '', 'number','required')):'')+
 (rental?input('rentMonth','شهر الإيجار',today().slice(0,7),'month','required placeholder="YYYY-MM"'):'')+
 input('amount',rental?'الإيجار المستلم فعليًا (ج.م)':mode==='sell'?'إجمالي البيع بعد المصاريف بالجنيه':'المبلغ بالجنيه',rental?monthlyRent(a)/100||'':'','number','required')+
 input('date','تاريخ الحركة',today(),'date','required max="'+today()+'"')+
 (rental&&app.settings.currency==='EGP'?select('account','تضيف الإيجار لفلوسك؟',[['','تسجيل فقط بدون إضافة للرصيد'],...app.accounts.map(x=>[x.id,'إضافة إلى '+x.name])],'')+'<small>اختيار حساب بيسجّل الإيجار كدخل مستلم ويزوّد رصيد الحساب مرة واحدة.</small>':'')+
 (mode==='return'&&(!rental||holdings('fund').length)?select('target','إعادة استثمار العائد',[['','بدون إعادة استثمار'],...holdings('fund').filter(x=>x.id!==a.id).map(x=>[x.id,x.name])],''):'')+
 (rental?'':account(['deposit','fee'].includes(mode)?'خصم من الحساب':'إضافة للحساب'))+
 (mode==='withdraw'?'<small>حدّث القيمة الحالية قبل السحب. التكلفة تتوزع بنسبة المبلغ المسحوب.</small>':''),'تأكيد الحركة');
}
function historyView(){
 return btn('income','+ تسجيل عائد','','primary')+([...s.events].reverse().map(e=>card((e.rentMonth?'إيجار '+esc(e.rentMonth):esc(actions[e.kind]))+' · '+esc(e.name),
 `<small>${esc(e.date)} ${e.destination?' ← '+esc(e.destination):''} ${esc(e.accountName||'')}</small>`+
 (e.amount?pair('المبلغ',money(e.amount)):'')+(e.qty?pair('الكمية',num(e.qty)):'')+(e.gain!=null?pair('الربح المحقق',money(e.gain)):'')
 )).join('')||'<p>لسه مفيش حركات.</p>');
}
function plan(){
 const t=performance(s),months=Object.entries(s.history).filter(([k,v])=>/^\d{4}-\d\d$/.test(k)&&Number.isSafeInteger(v)).sort();
 return card('نمو الثروة الشهري',months.map(([k,v],i)=>pair(k,money(v)+(i?' · فرق '+money(v-months[i-1][1]):''))).join('')+'<small>آخر تقييم مكتمل في كل شهر فتحت فيه القسم بالجنيه. الفرق يشمل الإيداعات والسحوبات.</small>')+
 form('goal','هدف صافي الأصول',input('goal','الهدف بالجنيه',s.goal/100)+(s.goal?pair('الإنجاز',pct(100*t.net/s.goal)):''))
 +card('تقدير بعد سنة',money(t.net+t.expected)+'<small>بافتراض ثبات الأسعار والاحتفاظ بالعائد المتوقع.</small>')+
 form('zakat','حاسبة زكاة اختيارية',input('base','المبلغ الخاضع للزكاة بعد التحقق من النصاب والحول')+'<p id="result"></p>','احسب 2.5%');
}
function settings(){
 return card('تنسيق الأرقام',btn('digits',arabic?'استخدام 123':'استخدام ١٢٣'))+
 card('نسخة موحدة',`<p>تشمل الميزانية والأصول والحركات. احتفظ بالملف في مكان خاص.</p>${btn('backup','تنزيل النسخة الموحدة','','primary')}${btn('restore','استعادة نسخة موحدة')}`)+
 form('legacy','استيراد نسخة أصول قديمة',input('file','ملف الأصول السابق','','file','accept=".json" required')+'<small>يستبدل الأصول وحدها بدون تغيير حسابات الميزانية.</small>','استيراد');
}
function sync(){
 const f=root.querySelector('form');
 if(!f)return;
 const hide=(name,x)=>{const el=f.elements.namedItem(name);if(el){el.disabled=x;el.closest('label').hidden=x}};
 if(f.elements.basis){
 const share=f.elements.owner.value==='share',byUnit=share&&f.elements.basis.value==='shares';
 hide('basis',!share);
 for(const key of ['shares','unitCost','unitNow'])hide(key,!byUnit);
 for(const key of ['cost','value'])hide(key,byUnit);
 f.elements.shares.step='1';f.elements.shares.min='1';f.elements.growthRate.min='-100';f.elements.growthRate.max='1000';
 }
 if(f.elements.mode){const rate=f.elements.mode.value==='rate';hide('rate',!rate);hide('rent',rate);
 const monthly=f.elements.mode.value==='month',el=f.querySelector('#monthlyRent'),v=k=>Number(f.elements[k].value)||0;
 f.elements.rent.closest('label').firstChild.nodeValue=monthly?'الإيجار الشهري لحصتك (ج.م)':'الإيجار السنوي لحصتك (ج.م)';
 el.hidden=monthly;
 const cost=f.elements.shares.disabled?v('cost'):v('shares')*v('unitCost');
 el.innerHTML=monthly?'':'متوسط الإيجار الشهري قبل المصاريف · '+money(monthlyRent({type:'rental',mode:f.elements.mode.value,cost:Math.round(cost*100),rate:v('rate'),rent:Math.round(v('rent')*100)}));
 }
 if(f.elements.rentMonth)hide('target',!!f.elements.account?.value);
 if(f.elements.target)hide('account',!!f.elements.target.value);
 if(f.elements.qty&&kind==='gold')f.elements.qty.step='0.001';
}
function render(scroll=true){
 root.classList.toggle('masked',hidden);

 const tabs={home:'الأصول',gold:'الذهب',events:'السجل',plan:'الأهداف والنمو',settings:'الإعدادات'};
 const back=['category','editor','operation'].includes(view);
 const title=view==='category'?LABEL[kind]:view==='editor'||view==='operation'?LABEL[kind]:'أصولي واستثماراتي';
 root.innerHTML=`<div class="wrap"><header>${btn(back?'back':'close','رجوع')}<h1>${title}</h1>${btn('privacy',hidden?'إظهار':'إخفاء')}</header>
 ${bridge.demo?'<small>وضع تجريبي</small>':''}
 ${!back||view==='category'?`<nav>${Object.entries(tabs).map(([k,v])=>btn('tab',v,k,((view==='category'&&kind==='gold')?'gold':view)===k?'active':'')).join('')}</nav>`:''}
 <div role="status" class="status">${esc(msg)}</div>
 ${({home:dashboard,category,editor,operation,events:historyView,plan,settings})[view]()}
 <p id="err" role="alert"></p></div>`;
 sync();if(scroll)root.scrollTop=0;
}
function go(page,k,notice=''){view=page;kind=k;msg=notice;render();if(page==='category'&&k==='fx')refreshFx()}
function error(e){const el=root?.querySelector('#err');if(el){el.textContent=e.message;el.scrollIntoView({block:'center'})}}
function finish(){session++;clearInterval(timer);window.removeEventListener('online',refresh);document.removeEventListener('keydown',escape);root.remove();root=null;document.getElementById('root').inert=false;document.body.style.overflow=bridge.overflow;document.querySelector('[aria-label="فتح القائمة الجانبية"]')?.focus()}
function escape(e){if(e.key==='Escape')finish()}
function click(e){
 const b=e.target.closest('button[data-act]');if(!b)return;
 const k=b.dataset.key,act=b.dataset.act;
 try{
 switch(act){
 case 'close':finish();break;
 case 'back':go(view==='category'?'home':'category',kind);break;
 case 'tab':go(k==='gold'?'category':k,k);break;
 case 'category':go('category',k);break;
 case 'new':case 'karat':case 'edit':
 edit=act==='edit';item=edit?s.assets.find(a=>a.id===k):{karat:k||21};go('editor',kind);break;
 case 'sell':case 'return':case 'fee':case 'deposit':case 'withdraw':
 item=s.assets.find(a=>a.id===k);mode=act;go('operation',item.type);break;
 case 'income':{
 const choices=s.assets.filter(a=>['rental','fund'].includes(a.type));
 root.querySelector('.status').innerHTML=choices.length?'اختار مصدر العائد '+choices.map(a=>btn('return',esc(a.name),a.id)).join(''):'أضف عقارًا مؤجرًا أو استثمارًا ماليًا أولًا';break}
 case 'delete':if(confirm('حذف الأصل فقط؟ الحركات السابقة وأرصدة الحسابات هتفضل زي ما هي.')){
 const n=structuredClone(s),a=n.assets.find(x=>x.id===k);n.assets=n.assets.filter(x=>x.id!==k);n.events.push({kind:'delete',name:a.name,date:today(),amount:0});commit(n);go('category',kind,'تم الحذف')}break;
 case 'privacy':hidden=!hidden;localStorage.setItem('pi-hide',hidden?'1':'0');if(['editor','operation'].includes(view)){b.textContent=hidden?'إظهار':'إخفاء';root.classList.toggle('masked',hidden)}else render(false);break;
 case 'digits':arabic=!arabic;window.piArabic=arabic;localStorage.setItem('pi-ar',arabic?'1':'0');bridge.save({...app});render(false);break;
 case 'refresh':refreshGold();break;
 case 'fx':refreshFx(true);break;
 case 'backup':{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'masroof',schemaVersion:1,exportedAt:now(),data:app})],{type:'application/json'}));a.download='masroof-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break}
 case 'restore':finish();bridge.backup();break;
 }
 }catch(err){error(err)}
}


async function submit(e){
 e.preventDefault();const f=e.target,d=new FormData(f),g=k=>d.get(k)||'',n=structuredClone(s),date=g('date')||today(),aid=g('account'),acc=app.accounts.find(a=>a.id===aid);
 let delta=0,change=app,notice='تم الحفظ',note='';
 const row=(action,a,amount,more={})=>n.events.push({id:id(),kind:action,name:a.name,source:a.id,amount,date,accountName:acc?.name||'',...more});
 try{
 switch(f.dataset.form){
 case 'asset':{
 const byUnit=kind==='rental'&&g('basis')==='shares',shares=+g('shares'),unitCost=cents(g('unitCost')),unitNow=g('unitNow')?cents(g('unitNow')):unitCost;
 const cost=byUnit?shares*unitCost:cents(g('cost')),type=kind;
 const a={id:edit?item.id:id(),type,name:g('name').trim()||g('sub')||g('code')||LABEL[type],sub:g('sub'),date:g('date'),cost,value:g('value')?cents(g('value')):cost,karat:g('karat')||'21',grams:+g('grams'),mode:g('mode'),owner:g('owner'),fees:cents(g('fees')),rent:cents(g('rent')),rate:+g('rate'),frequency:+g('frequency')||12,nextPayout:g('nextPayout'),units:+g('units'),code:g('code'),exitValue:cents(g('exitValue')),exitDate:g('exitDate')};
 if(byUnit)Object.assign(a,{shares,unitCost,unitNow,value:shares*unitNow});
 if(type==='rental'&&g('growthRate')!=='')a.growthRate=+g('growthRate');
 if(type==='gold'&&!(a.grams>0)||type==='fx'&&!(a.units>0))throw Error('اكتب كمية أكبر من صفر');
 if(edit)n.assets=n.assets.map(x=>x.id===a.id?a:x);else {n.assets.push(a);delta=-cost}
 note='شراء '+a.name;row(edit?'update':'create',a,cost);break}
 case 'transaction':{
 const a=n.assets.find(x=>x.id===item.id),amount=cents(g('amount'));
 if(!amount)throw Error('اكتب مبلغ أكبر من صفر');
 delta=amount;note=actions[mode]+' · '+a.name;
 if(mode==='return'){record(n,a.id,amount,g('target'),date);const ev=n.events.at(-1);ev.accountName=acc?.name||'';
 if(a.type==='rental'){
 ev.rentMonth=g('rentMonth');
 if(!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(ev.rentMonth)||date>today())throw Error('راجع شهر الإيجار وتاريخ الاستلام');
 if(s.events.some(x=>x.source===a.id&&x.kind==='return'&&(x.rentMonth||x.date?.slice(0,7))===ev.rentMonth)&&!confirm('سجلت إيجار للعقار ده عن نفس الشهر قبل كده. هل دي دفعة إضافية؟'))return;
 if(aid){change=receiveRent(app,aid,ev);delta=0;notice='تم تسجيل الإيجار كدخل وإضافته إلى '+acc.name}
 }}
 if(mode==='deposit'){a.value+=amount;a.cost+=amount;delta=-amount;row(mode,a,amount)}
 if(mode==='fee'){delta=-amount;row(mode,a,amount)}
 if(mode==='withdraw'||mode==='sell'){
 const qty=mode==='withdraw'?amount:+g('qty'),result=a.type==='rental'?sellProperty(a,amount):dispose(a,qty,amount);
 n.closedCost=(n.closedCost||0)+result.cost;
 row(mode,a,amount,{gain:result.gain,qty:mode==='sell'?qty:0});
 if(result.closed)n.assets=n.assets.filter(x=>x.id!==a.id);
 notice='تم التسجيل · الربح المحقق '+(hidden?'••••':fmt(result.gain/100)+' ج.م')}
 break}
 case 'manual':for(const k of [18,21,24])if(g('q'+k))n.quotes[k]={price:cents(g('q'+k)),date:now(),source:'يدوي'};refreshNote='';break;
 case 'goal':n.goal=cents(g('goal'));break;
 case 'zakat':root.querySelector('#result').innerHTML=money(Math.round(cents(g('base'))*.025));return;
 case 'legacy':{
 const file=g('file'),start=session;if(file.size>5000000)throw Error('الملف كبير جدًا');
 const old=migrate(JSON.parse(await file.text()));if(session!==start||!confirm('استبدال الأصول بالنسخة القديمة؟'))return;
 commit(old);go('home',null,'تم الاستيراد');return}
 }
 if(aid&&delta){
 if(delta<0&&m.accountBalances[aid]<-delta)throw Error('الرصيد غير كافي في الحساب المختار');
 change=wallet(app,aid,delta,note,date)}
 commit(n,change);go(view==='plan'?'plan':'category',kind,notice)
 }catch(err){error(err)}
}
async function download(url){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),12000);
 try{const res=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!res.ok)throw Error('تعذر الاتصال');return await res.json()}finally{clearTimeout(timeout)}
}
function redraw(){if(root&&['home','category'].includes(view)&&!root.querySelector('details[open]'))render(false)}
async function refreshGold(){
 if(busy||!root)return;busy=true;const start=session;refreshNote='';redraw();
 try{const q=parseQuote(await download(GOLD_FEED+'?period='+Math.floor(Date.now()/300000)));if(session!==start)return;
 const next=structuredClone(s);
 for(const k of [18,21,24])if(next.quotes[k]?.source!=='Qintar (قنطار)'||Date.parse(q[k].date)>=Date.parse(next.quotes[k].date))next.quotes[k]=q[k];
 if(JSON.stringify(s.quotes)!==JSON.stringify(next.quotes))commit(next);
 refreshNote='آخر سعر متاح من المصدر · تحديث تلقائي';
 }catch{if(session===start)refreshNote='تعذر التحديث. راجع وقت آخر سعر.'}
 finally{if(session===start){busy=false;redraw()}}
}
async function refreshFx(force=false){
 if(fxBusy||!root||(!force&&s.fx?.time&&Date.now()<s.fx.next))return;
 fxBusy=true;const start=session;redraw();
 try{
 const data=await download('https://open.er-api.com/v6/latest/EGP');
 if(start!==session)return;
 const rates=Object.fromEntries(Object.entries(data.rates).filter(([k,v])=>/^[A-Z]{3}$/.test(k)&&Number.isFinite(v)&&v>0));
 const time=data.time_last_update_unix*1000,next=data.time_next_update_unix*1000;
 if(data.result!=='success'||data.base_code!=='EGP'||!rates.USD||!rates.EUR||!rates.SAR||!(time>0&&time<Date.now()+600000&&next>time)||time<(s.fx?.time||0))throw Error();
 commit({...s,fx:{time,next,rates}});if(kind==='fx'&&view==='category')msg='تم تحديث أسعار الصرف';
 }catch{if(session===start&&kind==='fx')msg='تعذر تحديث الصرف. راجع تاريخ الأسعار.'}
 finally{if(session===start){fxBusy=false;redraw()}}
}
function refresh(){refreshGold();if(holdings('fx').length||kind==='fx')refreshFx()}
function open(context){
 if(root)return;
 bridge=context;app=context.state;m=bridge.metrics(app);
 try{s=migrate(app.portfolio);snapshot(s,m)}catch{alert('تعذر قراءة الأصول. البيانات الأصلية محفوظة.');return}
 session++;busy=fxBusy=false;refreshNote='';arabic=localStorage.getItem('pi-ar')==='1';hidden=localStorage.getItem('pi-hide')==='1';
 bridge.overflow=document.body.style.overflow;document.body.style.overflow='hidden';
 root=document.createElement('section');root.id='masroof-portfolio';root.dir='rtl';root.setAttribute('role','dialog');root.setAttribute('aria-label','أصولي واستثماراتي');root.setAttribute('aria-modal','true');
 document.getElementById('root').inert=true;document.body.append(root);
 root.addEventListener('click',click);root.addEventListener('change',sync);root.addEventListener('input',sync);root.addEventListener('submit',submit);document.addEventListener('keydown',escape);
 go('home');if(!app.portfolio||JSON.stringify(s.history)!==JSON.stringify(app.portfolio.history))commit(s);
 root.querySelector('button').focus();window.addEventListener('online',refresh);timer=setInterval(refresh,300000);refresh();
}
try{window.piArabic=localStorage.getItem('pi-ar')==='1'}catch{}
window.addEventListener('storage',e=>{if(root&&e.key==='masroof_fallback_'+(bridge.demo?'demo_state':'real_state')){bridge.conflict=true;error(Error('اتغيرت البيانات في نافذة تانية. أعد تحميل التطبيق.'))}});
window.MasroofPortfolio={
 attach(state,demo){
 if(!state||state.portfolio||!state.onboardingCompleted)return state;
 try{const raw=localStorage.getItem(KEY+(demo?'_demo':''));return raw?{...state,portfolio:migrate(JSON.parse(raw))}:state}catch{alert('تعذر نقل نسخة الأصول القديمة. تم الاحتفاظ بها.');return state}
 },
 validate:migrate, open
};
})();

