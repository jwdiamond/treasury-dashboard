(() => {
'use strict';
const A=window.AUCTION_DATA, el=id=>document.getElementById(id);
if(!A || !A.rows?.length) return;
const rows=[...A.rows].sort((a,b)=>a.auction_date.localeCompare(b.auction_date)||String(a.cusip).localeCompare(String(b.cusip)));
const cat=el('auctionCategory'),term=el('auctionTerm'),period=el('auctionPeriod'),mode=el('auctionAllocationMode');
const labels={'Nominal coupon':'Treasury notes & bonds','Bill':'Treasury bills','FRN':'Floating-rate notes','TIPS':'TIPS','Cash management bill':'Cash management bills'};
const order=['Bill','Nominal coupon','TIPS','FRN','Cash management bill'];
const finite=Number.isFinite, f=(v,n=2)=>finite(v)?v.toFixed(n):'—', suffix=(v,s,n=2)=>finite(v)?f(v,n)+s:'—';
const groups=new Map(), key=(c,t)=>JSON.stringify([c,t]);
for(const r of rows){const k=key(r.category,r.term);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
const metrics=['offering_billions','dealer_share_pct','direct_share_pct','indirect_share_pct'];
// Use strictly earlier auction dates, not the current auction or same-day records.
for(const g of groups.values()){
 const hist=Object.fromEntries(metrics.map(k=>[k,[]]));
 for(let i=0;i<g.length;){let j=i+1;while(j<g.length&&g[j].auction_date===g[i].auction_date)j++;
  for(let n=i;n<j;n++)for(const k of metrics){const h=hist[k];g[n][k+'_prior12_avg']=h.length===12?h.reduce((a,b)=>a+b,0)/12:null;}
  for(let n=i;n<j;n++)for(const k of metrics)if(finite(g[n][k])){hist[k].push(g[n][k]);if(hist[k].length>12)hist[k].shift();}i=j;
 }
}
const options=(e,values,names={})=>e.replaceChildren(...values.map(v=>new Option(names[v]||v,v)));
options(cat,order.filter(c=>rows.some(r=>r.category===c)),labels);if([...cat.options].some(o=>o.value==='Nominal coupon'))cat.value='Nominal coupon';
function termCompare(a,b){const unit=s=>/Year/i.test(s)?365:/Month/i.test(s)?30:/Week/i.test(s)?7:1;return (parseInt(a)*unit(a)-parseInt(b)*unit(b))||a.localeCompare(b,undefined,{numeric:true});}
function terms(){options(term,[...new Set(rows.filter(r=>r.category===cat.value).map(r=>r.term))].sort(termCompare));if(cat.value==='Nominal coupon'&&[...term.options].some(o=>o.value==='10-Year'))term.value='10-Year';}
terms();
const age=Math.floor((Date.now()-Date.parse(A.latest))/86400000);
el('auctionFresh').textContent='Auction results: '+A.latest+(age>7?' · stale':'');
el('auctionCoverage').textContent=`Observed results: ${A.earliest} to ${A.latest} · ${rows.length.toLocaleString()} completed auctions. Recent coverage not independently verified; not a complete issuance series.${age>7?' Auction snapshot is more than seven days old.':''}`;
const delta=r=>finite(r.bid_to_cover)&&finite(r.bid_to_cover_prior12_avg)&&r.bid_to_cover_prior12_avg>0?100*(r.bid_to_cover/r.bid_to_cover_prior12_avg-1):null;
const signed=v=>finite(v)?(v>0?'+':'')+f(v,1)+'%':'—';
const tone=v=>finite(v)?v>0?'above':v<0?'below':'':'';
function cell(tr,v,cls=''){const td=document.createElement('td');td.textContent=v;td.className=cls;tr.append(td);return td;}
const oneYear=new Date(A.latest+'T00:00:00Z');oneYear.setUTCFullYear(oneYear.getUTCFullYear()-1);
const overview=[...groups.values()].map(g=>g.at(-1)).filter(r=>r.category!=='Cash management bill'&&r.auction_date>=oneYear.toISOString().slice(0,10)).sort((a,b)=>order.indexOf(a.category)-order.indexOf(b.category)||termCompare(a.term,b.term));
el('auctionOverview').replaceChildren(...overview.map(r=>{const tr=document.createElement('tr');cell(tr,labels[r.category]);const td=cell(tr,'');const b=document.createElement('button');b.type='button';b.textContent=r.term;b.addEventListener('click',()=>{cat.value=r.category;terms();term.value=r.term;draw();el('auctionCategory').scrollIntoView({block:'center',behavior:'smooth'});});td.append(b);for(const v of [r.auction_date,f(r.offering_billions,1),f(r.bid_to_cover),f(r.bid_to_cover_prior12_avg)])cell(tr,v);cell(tr,signed(delta(r)),tone(delta(r)));cell(tr,f(r.dealer_share_pct));return tr;}));
let selected=[];
function draw(){
 const all=groups.get(key(cat.value,term.value))||[],last=all.at(-1);if(!last)return;
 let start=A.earliest;if(period.value==='2000')start='2000-01-01';else if(period.value!=='all'){const d=new Date(A.latest+'T00:00:00Z');d.setUTCFullYear(d.getUTCFullYear()-Number(period.value));start=d.toISOString().slice(0,10);}
 selected=all.filter(r=>r.auction_date>=start);
 const latest=selected.at(-1);const outside=!latest;
 el('auctionSelection').textContent=`${selected.length.toLocaleString()} observed auctions in selected period (${start} to ${A.latest}). `+(outside?`No matching auctions in this period. Summary cards show the last historical observation (${last.auction_date}), outside the selected range.`:selected.length<12?'Sparse series: fewer than 12 observations in the selected range. Benchmarks may use earlier history.':'Summary cards show the latest observed auction; prior averages may use earlier history.');
 el('auctionSize').textContent=finite(last.offering_billions)?'$'+f(last.offering_billions,1)+'B':'—';el('auctionDate').textContent=last.auction_date+(outside?' · outside selected range':' · latest observed');
 el('auctionRateLabel').textContent=last.rate_measure;el('auctionRate').textContent=suffix(last.auction_rate_pct,'%',3);el('auctionRateContext').textContent=last.auction_date;
 el('auctionBTC').textContent=suffix(last.bid_to_cover,'x');el('auctionBenchmark').textContent='Prior 12 avg: '+suffix(last.bid_to_cover_prior12_avg,'x');el('auctionDifference').textContent=finite(delta(last))?signed(delta(last))+' vs. prior average':'Benchmark unavailable';el('auctionDifference').className='context '+tone(delta(last));
 for(const [id,k] of [['Dealer','dealer_share_pct'],['Direct','direct_share_pct'],['Indirect','indirect_share_pct']]){el('auction'+id).textContent=suffix(last[k],'%');el('auction'+id+'Avg').textContent='Prior 12 avg: '+suffix(last[k+'_prior12_avg'],'%');}
 const L={margin:{l:58,r:20,t:20,b:65},paper_bgcolor:'#fff',plot_bgcolor:'#fff',font:{family:'Inter,system-ui,sans-serif',size:12,color:'#42515e'},legend:{orientation:'h',y:-.24},xaxis:{type:'date',tickformat:'%b %Y',hoverformat:'%Y-%m-%d'},hovermode:'x unified'};
 function plot(id,traces,y,extra={}){
  const host=el(id);const valid=traces.filter(t=>t.y.some(finite));
  if(!valid.length){Plotly.purge(host);const msg=document.createElement('div');msg.className='empty';msg.textContent='No observations available for this selection.';host.replaceChildren(msg);return;}
  if(host.querySelector('.empty'))host.replaceChildren();
  const dates=[...new Set(valid.flatMap(t=>t.x.filter((x,i)=>finite(t.y[i]))))].sort();
  const xaxis={...L.xaxis};if(dates.length===1){const t=Date.parse(dates[0]);xaxis.range=[new Date(t-7*86400000).toISOString(),new Date(t+7*86400000).toISOString()];xaxis.tickformat='%d %b %Y';}
  Plotly.react(host,valid,{...L,xaxis,yaxis:{title:y},...extra},{responsive:true,displaylogo:false});
 }
 const trace=(k,name,color,type='scatter')=>({x:selected.map(r=>r.auction_date),y:selected.map(r=>r[k]),name,type,...(type==='scatter'?{mode:'lines+markers',connectgaps:false,line:{color},marker:{color,size:4}}:{marker:{color},...(selected.length===1?{width:86400000}:{})})});
 plot('auctionDemandChart',[trace('bid_to_cover','Actual','#1d5f8a'),trace('bid_to_cover_prior12_avg','Prior 12 average','#8996a3')],'Ratio');
 const stack=mode.value==='stack', keys=['dealer_share_pct','direct_share_pct','indirect_share_pct'];
 const alloc=keys.map((k,i)=>{const t=trace(k,['Dealers','Direct','Indirect'][i],['#c9a96e','#92aabd','#1d5f8a'][i],stack?'bar':'scatter');if(stack)t.y=selected.map(r=>keys.every(k=>finite(r[k]))?r[k]:null);return t;});
 plot('auctionAllocationChart',alloc,'Percent',{yaxis:{title:'Percent',range:[0,100]},...(stack?{barmode:'stack'}:{})});
 plot('auctionSizeChart',[trace('offering_billions','Offering','#1d5f8a','bar'),trace('offering_billions_prior12_avg','Prior 12 average','#c9a96e')],'$ billions');
 el('auctionRateTitle').textContent=last.rate_measure;plot('auctionRateChart',[trace('auction_rate_pct',last.rate_measure,'#1d5f8a')],'Percent');
 el('auctionTable').replaceChildren(...selected.slice(-25).reverse().map(r=>{const tr=document.createElement('tr');for(const v of [r.auction_date,f(r.offering_billions,1),f(r.bid_to_cover),f(r.bid_to_cover_prior12_avg)])cell(tr,v);cell(tr,signed(delta(r)),tone(delta(r)));for(const v of [f(r.auction_rate_pct,3),f(r.dealer_share_pct),f(r.direct_share_pct),f(r.indirect_share_pct),r.reopening??'—'])cell(tr,v);return tr;}));
 el('auctionDownload').disabled=!selected.length;
}
cat.addEventListener('change',()=>{terms();draw();});term.addEventListener('change',draw);period.addEventListener('change',draw);mode.addEventListener('change',draw);el('auctionDownload').addEventListener('click',()=>{if(selected.length)csv('treasury_auction_selection.csv',selected.map(r=>({...r,bid_to_cover_relative_difference_pct:delta(r)})));});draw();
})();
