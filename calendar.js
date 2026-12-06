(() => {
'use strict';
const C=window.CALENDAR_DATA, el=id=>document.getElementById(id);
if(!C || !Array.isArray(C.rows) || C.offline_test){el('calendarCoverage').textContent='Live calendar data unavailable.';return;}
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((a,p)=>(a[p.type]=p.value,a),{});
const now=`${today.year}-${today.month}-${today.day}`, base=Date.parse(now), offset=d=>(Date.parse(d)-base)/86400000;
const rows=C.rows.filter(r=>offset(r.auction_date)>=0), money=n=>n==null?'Pending':`$${(n/1e9).toLocaleString('en-US',{maximumFractionDigits:2})}B`, sum=rs=>rs.reduce((n,r)=>n+(r.offering_dollars??0),0);
const stale=(base-Date.parse(C.as_of))/86400000>4;
el('calendarFresh').textContent=`Auction calendar: ${C.as_of}${stale?' (stale)':''}`;
const end=C.rows.map(r=>r.auction_date).sort().at(-1);
el('calendarCoverage').textContent=`TreasuryDirect snapshot ${C.as_of}; published schedule extends through ${end}. ${stale?'Warning: snapshot is more than four days old. ':''}Beyond the published horizon, coverage is unknown. Today’s entries may already have closed.`;
let selected=[];
function draw(){
const horizon=Number(el('calendarHorizon').value), key=el('calendarBasis').value;
selected=rows.filter(r=>offset(r.auction_date)<=horizon);
const r7=rows.filter(r=>offset(r.auction_date)<=7),r30=rows.filter(r=>offset(r.auction_date)<=30);
for(const [id,rs] of [['calendar7',r7],['calendar30',r30]]) el(id).textContent=rs.some(r=>r.offering_dollars!==null)?money(sum(rs)):'—';
el('calendarCount').textContent=r30.length;el('calendarPending').textContent=r30.filter(r=>r.offering_dollars===null).length;
el('calendarTable').replaceChildren(...selected.map(r=>{const tr=document.createElement('tr');for(const value of [r.auction_date,r.announcement_date,r.settlement_date,r.category,r.term,r.reopening??'—',money(r.offering_dollars),r.status]){const td=document.createElement('td');td.textContent=value;tr.append(td);}return tr;}));
el('calendarDownload').disabled=!selected.length;
const dates=[...new Set(selected.map(r=>r[key]))].sort(), cats=[...new Set(selected.map(r=>r.category))];
const plot=el('calendarChart'); Plotly.purge(plot);plot.replaceChildren();
if(!dates.length){plot.textContent='No remaining auctions in the selected published window.';return;}
const traces=cats.map(category=>({type:'bar',name:category,x:dates,y:dates.map(d=>{const rs=selected.filter(r=>r[key]===d&&r.category===category&&r.offering_dollars!==null);return rs.length?sum(rs)/1e9:null;})}));
traces.push({type:'scatter',mode:'markers',name:'Pending amounts (count)',x:dates,y:dates.map(d=>selected.filter(r=>r[key]===d&&r.offering_dollars===null).length),yaxis:'y2',marker:{symbol:'diamond',size:9,color:'#9b6718'}});
Plotly.newPlot(plot,traces,{barmode:'stack',margin:{l:60,r:65,t:20,b:85},paper_bgcolor:'#fff',plot_bgcolor:'#fff',font:{family:'Inter,system-ui,sans-serif',size:12},xaxis:{type:'category',title:key==='auction_date'?'Auction date':'Settlement date'},yaxis:{title:'Announced offerings ($B)',rangemode:'tozero'},yaxis2:{title:'Pending count',overlaying:'y',side:'right',rangemode:'tozero',dtick:1,showgrid:false},legend:{orientation:'h',y:-.3}},{responsive:true,displaylogo:false});
}
el('calendarHorizon').addEventListener('change',draw);el('calendarBasis').addEventListener('change',draw);el('calendarDownload').addEventListener('click',()=>csv('treasury_upcoming_auctions.csv',selected));draw();
})();
