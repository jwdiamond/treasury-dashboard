(()=>{'use strict';
const D=window.ISSUANCE_DATA, e=id=>document.getElementById(id);
if(!D||!D.monthly?.length){e('issStatus').textContent='Issuance data unavailable.';return;}
const keys=['gross_issues','redemptions','net_issuance','net_bills','net_notes_bonds','net_ffb','tips_inflation_adjustment'];
const complete=D.monthly.filter(r=>r.complete_period), last=complete.at(-1), fy=D.fiscal.at(-1), rolling=complete.slice(-12);
const money=n=>n==null?'—':`${n<0?'−':''}$${(Math.abs(n)/1000).toLocaleString('en-US',{maximumFractionDigits:1})}B`;
const sum=(rs,k)=>rs.reduce((s,r)=>s+r[k],0), ratio=r=>r.gross_issues>0?r.redemptions/r.gross_issues*100:null;
const pct=n=>n==null?'—':n.toFixed(1)+'%';
e('issuanceFresh').textContent='Issuance: '+D.as_of;
e('issStatus').textContent=`Transactions through ${D.as_of}; latest completed month ${last.month}; debt stocks through ${D.stocks.at(-1).month}. Current incomplete periods are excluded from historical charts.`;
function cards(){const v=e('issSummary').value;let r,label;if(v==='month'){r=last;label=last.month;}else if(v==='fy'){r=fy;label=`FY${fy.fiscal_year}${fy.complete_period?'':' to date'} · ${fy.last_report_date}`;}else{r=Object.fromEntries(keys.map(k=>[k,sum(rolling,k)]));label=`${rolling[0].month} to ${last.month}`;} e('issSummaryLabel').textContent=label; for(const [id,k] of [['issGross','gross_issues'],['issRedeem','redemptions'],['issNet','net_issuance'],['issBills','net_bills'],['issCoupon','net_notes_bonds']])e(id).textContent=money(r[k]);e('issRatio').textContent=pct(ratio(r));}
function aggregate(mode){if(mode==='fy')return D.fiscal.filter(r=>r.complete_period).map(r=>({...r,period:'FY'+r.fiscal_year,end:r.last_report_date.slice(0,7)}));if(mode==='month')return complete.map(r=>({...r,period:r.month,end:r.month}));const groups=new Map();for(const r of complete){const [y,m]=r.month.split('-');const p=mode==='quarter'?`${y} Q${Math.ceil(+m/3)}`:y;if(!groups.has(p))groups.set(p,[]);groups.get(p).push(r);}return [...groups].filter(([p,rs])=>rs.length===(mode==='quarter'?3:12)).map(([period,rs])=>({period,end:rs.at(-1).month,...Object.fromEntries(keys.map(k=>[k,sum(rs,k)]))}));}
function cutoff(){const n=e('issRange').value;return n==='all'?'0000-00':`${Number(last.month.slice(0,4))-Number(n)+1}-${last.month.slice(5)}`;}
const colors=['#1d5f8a','#c9a96e','#649b92','#969ba5','#23435f','#9b6718'];
function chart(id,traces,yl,extra={}){const node=e(id);if(!window.Plotly){node.textContent='Chart library unavailable.';return;}Plotly.react(node,traces,{paper_bgcolor:'#fff',plot_bgcolor:'#fff',font:{family:'Inter,system-ui,sans-serif',size:12},margin:{l:65,r:20,t:20,b:90},xaxis:{type:'category',nticks:10},yaxis:{title:yl,zeroline:true},legend:{orientation:'h',y:-.3},...extra},{responsive:true,displaylogo:false});}
function trace(rs,k,name,color,type='bar',scale=1000){return {type,name,x:rs.map(r=>r.period||r.month),y:rs.map(r=>r[k]/scale),marker:{color},line:{color},...(type==='scatter'?{mode:'lines'}:{})};}
let selected=[];
function draw(){const cut=cutoff();selected=aggregate(e('issFrequency').value).filter(r=>r.end>=cut);const s=selected;
chart('issGrossChart',[trace(s,'gross_issues','Reported issues',colors[0]),trace(s,'redemptions','Redemptions',colors[1])],'$ billions',{barmode:'group'});
chart('issNetChart',[trace(s,'net_bills','Bills',colors[0]),trace(s,'net_notes_bonds','Notes & bonds',colors[1]),trace(s,'net_ffb','FFB',colors[2])],'$ billions',{barmode:'relative'});
chart('issRatioChart',[{type:'scatter',mode:'lines',name:'Redemptions / issues',x:s.map(r=>r.period),y:s.map(r=>ratio(r)),line:{color:colors[0]}}],'%');
const roll=complete.map((r,i)=>i<11?null:{month:r.month,...Object.fromEntries(keys.map(k=>[k,sum(complete.slice(i-11,i+1),k)]))}).filter(r=>r&&r.month>=cut);
chart('issRollingChart',[trace(roll,'net_issuance','Net issuance',colors[0],'scatter'),trace(roll,'net_bills','Bills',colors[1],'scatter'),trace(roll,'net_notes_bonds','Notes & bonds',colors[2],'scatter')],'$ billions');
const stocks=D.stocks.filter(r=>r.month>=cut), sk=['Bills','Notes','Bonds','Treasury Inflation-Protected Securities','Floating Rate Notes','Federal Financing Bank'];
chart('issStockChart',sk.map((k,i)=>({...trace(stocks,k,k,colors[i],'scatter',1e6),stackgroup:'one'})),'$ trillions');
chart('issShareChart',[trace(stocks,'bill_share_pct','Bill share',colors[0],'scatter',1)],'%');
const rec=D.reconciliation.filter(r=>r.month>=cut);chart('issRecChart',[trace(rec,'total_residual','Residual',colors[0],'bar',1)],'$ millions',{shapes:[-3,3].map(y=>({type:'line',xref:'paper',x0:0,x1:1,y0:y,y1:y,line:{color:'#9b6718',dash:'dot'}}))});
e('issTable').replaceChildren(...s.slice(-24).reverse().map(r=>row([r.period,...['gross_issues','redemptions','net_issuance','net_bills','net_notes_bonds','net_ffb'].map(k=>money(r[k])),pct(ratio(r))])));e('issDownload').disabled=!s.length;}
function row(values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}return tr;}
const exceptions=D.reconciliation.filter(r=>!r.within_3m_total);e('issAudit').textContent=`${D.reconciliation.length-exceptions.length} of ${D.reconciliation.length} matched completed months reconcile within $3 million. Exceptions below span the entire history, regardless of selected chart range.`;
e('issExceptions').replaceChildren(...exceptions.map(r=>row([r.month,...['total_residual','bill_residual','coupon_residual','ffb_residual'].map(k=>r[k].toFixed(3))])));
function download(name,rows){if(!rows.length)return;const fields=Object.keys(rows[0]);const blob=new Blob([[fields.join(','),...rows.map(r=>fields.map(k=>JSON.stringify(r[k]??'')).join(','))].join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
e('issDownload').onclick=()=>download('treasury_issuance_selected_usd_millions.csv',selected);e('issStockDownload').onclick=()=>download('treasury_debt_composition_usd_millions.csv',D.stocks.filter(r=>r.month>=cutoff()));e('issRecDownload').onclick=()=>download('treasury_stock_flow_reconciliation_usd_millions.csv',D.reconciliation);e('issSummary').onchange=cards;e('issFrequency').onchange=draw;e('issRange').onchange=draw;cards();draw();
})();
