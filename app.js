function techMonitor() {
"use strict";
const nav = [
  ["overview","Overview","M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ["markets","Market performance","M3 18l6-7 4 4 8-10 M3 21h18"],
  ["companies","Company financials","M4 21V7h8V3h7v18 M2 21h20 M7 10h2m-2 4h2m6-7h1m-1 4h1m-1 4h1"],
  ["products","Product comparison","M3 5h18v14H3z M3 10h18 M9 5v14 M15 5v14"],
  ["briefing","Earnings & news","M4 4h16v16H4z M7 8h10 M7 12h4m2 0h4m-10 4h10"],
  ["sources","Sources & method","M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z M12 6v14"]
];
const blue="#3566e8", slate="#71849d", main=document.getElementById("main");
let companies, filings, market, brief, returns, economics;
let overlay="", businessScope="segment";
const quotes = {};
let catalog, catalogStatus="idle", differencesOnly=false;
let range=12, rankBy="growth", theme="", view="years", measure="rev", newsTicker="", newsType="";
const charts=new Map();
const byId=id=>document.getElementById(id);
const last=a=>a[a.length-1];
const format=(v,n=1)=>Number(v).toLocaleString("en-US",{minimumFractionDigits:n,maximumFractionDigits:n});
const signed=(v,suffix="%")=>(v>0?"+":v<0?"−":"")+format(Math.abs(v))+suffix;
const pct=v=>format(v)+"%";
const money=v=>"$"+format(v/1000)+"B";
const size=v=>v>=1000000?"$"+format(v/1000000,2)+"T":money(v);
const colorClass=v=>v<0?"negative":"positive";
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const utc=d=>new Date(d+"T12:00:00Z");
const day=d=>utc(d).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const month=d=>utc(d).toLocaleDateString("en-US",{month:"short",year:"2-digit",timeZone:"UTC"});
const median=a=>{const s=[...a].sort((x,y)=>x-y),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2};
const quarters=t=>filings[t].quarters;
const opMargin=r=>100*r.op/r.rev;
const yoy=(a,i)=>100*(a[i].rev/a[i-4].rev-1);
const total=(a,field)=>a.reduce((s,r)=>s+r[field],0);
const endReturn=(rows,k)=>100*(last(rows)[k]/rows[0][k]-1);
function icon(path){return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`}
function link(url,label,cls="source"){return `<a href="${esc(url)}" class="${cls}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`}
function pills(key, options, current){return `<div class="pills" role="group" aria-label="${esc(key)}">${options.map(([v,label])=>`<button type="button" data-control="${key}" data-value="${esc(v)}" class="${v===current?"sel":""}" aria-pressed="${v===current}">${esc(label)}</button>`).join("")}</div>`}
function select(id, options,current,label){return `<select id="${id}" aria-label="${esc(label)}">${options.map(([v,l])=>`<option value="${esc(v)}" ${v===current?"selected":""}>${esc(l)}</option>`).join("")}</select>`}
function heading(title,detail,button=""){return `<div class="pagehead"><div><h1>${title}</h1><p>${detail}</p></div>${button}</div>`}
function panelhead(title,sub="",controls=""){return `<div class="panelhead"><div><h2>${title}</h2>${sub?`<p class="sub">${sub}</p>`:""}</div>${controls}</div>`}
function companyLink(c){return `#companies/${c.ticker}`}
function companyOptions(){return [["","All companies"],...companies.map(c=>[c.ticker,c.name])]}
function spark(values,stroke){
 const min=Math.min(...values),span=Math.max(...values)-min||1;
 const d=values.map((v,i)=>`${i?"L":"M"}${(2+i*68/(values.length-1)).toFixed(1)},${(27-22*(v-min)/span).toFixed(1)}`).join(" ");
 return `<svg class="mini" viewBox="0 0 72 31" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L70,31 L2,31Z" fill="${stroke}" opacity=".07"/><path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
}
function card(name,value,note,values,stroke){return `<div class="card"><div class="stat-name">${name}</div><div class="stat-value">${value}</div>${spark(values,stroke)}<div class="stat-note">${note}</div></div>`}
function marketPanel(){
 const rows=market.slice(-range-1);
 const series=[{name:"Nasdaq-100",color:blue,values:rows.map(p=>p[1]/rows[0][1]*100)},{name:"S&P 500",color:slate,values:rows.map(p=>p[2]/rows[0][2]*100)}];
 charts.set("market",{series,labels:rows.map(p=>day(p[0])),short:rows.map(p=>month(p[0])),format:v=>format(v,1)});
 return `<section class="panel">${panelhead("Benchmark performance","Month-end price indices · start = 100",pills("Range",[[12,"1Y"],[36,"3Y"],[60,"5Y"]],range))}<div class="marketlegend">${series.map((s,i)=>`<span><i class="key" style="background:${s.color}"></i>${s.name} <b>${signed(endReturn(rows,i+1))}</b></span>`).join("")}</div>${plotBox("market","Indexed Nasdaq-100 and S&P 500 levels")}<p class="caption">Through ${day(last(rows)[0])} · Dividends excluded · <a href="#sources">FRED sources</a></p></section>`;
}
function plotBox(id,description){return `<div class="plot" id="plot-${id}" tabindex="0" role="group" aria-label="${description}. Use left and right arrow keys to inspect values."></div><div class="readout" id="read-${id}" aria-live="off"></div>`}
function paintCharts(){
 for(const [id,spec] of charts){
   const box=byId("plot-"+id); if(!box)continue;
   const w=Math.max(240,Math.round(box.getBoundingClientRect().width)),h=w>800?245:208;
   const left=42,right=12,top=10,bottom=30,pw=w-left-right,ph=h-top-bottom;
   const all=spec.series.flatMap(s=>s.values),lo=Math.min(...all),hi=Math.max(...all);
   let step=(hi-lo)/4||1;
   const power=10**Math.floor(Math.log10(step));step=(step/power<=1?1:step/power<=2?2:step/power<=2.5?2.5:step/power<=5?5:10)*power;
   const min=Math.floor(lo/step)*step,max=Math.ceil(hi/step)*step+(hi===lo?step:0);
   const x=i=>left+pw*i/(spec.labels.length-1), y=v=>top+ph*(max-v)/(max-min);
   let grid="";
   for(let v=min;v<max+step*.1;v+=step){grid+=`<line x1="${left}" x2="${w-right}" y1="${y(v)}" y2="${y(v)}" stroke="#dee5ef" stroke-dasharray="3 4"/><text x="${left-7}" y="${y(v)+4}" text-anchor="end">${format(v,Number.isInteger(step)?0:step<0.1?2:1)}</text>`}
   const ticks=Math.min(w<410?3:5,spec.labels.length);
   for(let j=0;j<ticks;j++){const i=Math.round(j*(spec.labels.length-1)/(ticks-1));grid+=`<text x="${x(i)}" y="${h-6}" text-anchor="${j===0?"start":j===ticks-1?"end":"middle"}">${esc(spec.short[i])}</text>`}
   const paths=spec.series.map(s=>s.values.map((v,i)=>`${i?"L":"M"}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" "));
   box.innerHTML=`<svg viewBox="0 0 ${w} ${h}" style="height:${h}px" aria-hidden="true"><defs><linearGradient id="fill-${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${spec.series[0].color}" stop-opacity=".17"/><stop offset="1" stop-color="${spec.series[0].color}" stop-opacity=".015"/></linearGradient></defs><g fill="#617189" font-size="11" font-family="ui-monospace,monospace">${grid}</g><path d="${paths[0]}L${x(spec.labels.length-1)},${h-bottom} L${left},${h-bottom}Z" fill="url(#fill-${id})"/>${spec.series.map((s,i)=>`<path d="${paths[i]}" fill="none" stroke="${s.color}" stroke-width="${i?2.2:3}" stroke-linejoin="round" stroke-linecap="round" ${i?'stroke-dasharray="6 4"':""}/>`).reverse().join("")}<g class="cursor"></g></svg>`;
   let active=spec.labels.length-1;
   function inspect(i){
     active=Math.max(0,Math.min(spec.labels.length-1,i));
     box.querySelector(".cursor").innerHTML=`<line x1="${x(active)}" x2="${x(active)}" y1="${top}" y2="${h-bottom}" stroke="#a5b1c6" stroke-dasharray="3 4"/>`+spec.series.map(s=>`<circle cx="${x(active)}" cy="${y(s.values[active])}" r="4" fill="${s.color}" stroke="white" stroke-width="1.5"/>`).join("");
     byId("read-"+id).textContent=spec.labels[active]+" · "+spec.series.map(s=>s.name+" "+spec.format(s.values[active])).join("  /  ");
   }
   box.onpointermove=e=>inspect(Math.round((e.clientX-box.getBoundingClientRect().left-left)/pw*(spec.labels.length-1)));
   box.onpointerleave=()=>inspect(spec.labels.length-1);
   box.onkeydown=e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){e.preventDefault();inspect(e.key==="Home"?0:e.key==="End"?spec.labels.length-1:active+(e.key==="ArrowLeft"?-1:1));byId("read-"+id).setAttribute("aria-live","polite")}};
   inspect(active);
 }
}
function growthContributions() {
 const rows = companies.map(c => {
   const q = quarters(c.ticker), current = last(q);
   return {c, end: current.end, delta: current.rev - q.at(-5).rev};
 }).sort((a,b) => b.delta - a.delta);
 const net = total(rows,"delta");
 const positiveMax = Math.max(0,...rows.map(r => r.delta));
 const negativeMax = Math.max(0,...rows.map(r => -r.delta));
 const span = positiveMax + negativeMax || 1;
 const origin = 100 * negativeMax / span;
 const chart = rows.map(({c,end,delta}) => {
   const left = delta < 0 ? origin - 100 * Math.abs(delta) / span : origin;
   return `<li><a href="${companyLink(c)}"><strong>${esc(c.ticker)}</strong><small>${day(end)}</small></a>
     <span class="growth-track" aria-hidden="true" style="--origin:${origin}%"><i style="left:${left}%;width:${100*Math.abs(delta)/span}%;background:${delta<0?"#ae4351":c.color}"></i></span>
     <strong class="money">${dollars(delta,true)}</strong></li>`;
 }).join("");
 return `<section class="panel">${panelhead("Who contributed the growth?","Change in revenue from the same fiscal quarter a year earlier · USD billions")}<ol class="growth-bars">${chart}</ol>
 <p class="caption">Seven-company net change <strong>${dollars(net,true)}</strong>. Dates identify each company’s latest fiscal quarter end.</p></section>`;
}

function dollars(value, plus=false) {
 return (value<0?"−":plus && value>0?"+":"") + money(Math.abs(value));
}

function valuation(ticker) {
 const {cash,equity} = economics[ticker];
 const cap = equity.shares.reduce((sum,s) => sum + s.millions * returns.closingPrices[s.priceTicker],0);
 const revenue = total(quarters(ticker).filter(q => q.end<=cash.end && q.start>=cash.start),"rev");
 return {cap, fcf:cash.ocf-cash.capex, yield:100*(cash.ocf-cash.capex)/cap, intensity:100*cash.capex/revenue};
}

function cashPanel(c) {
 const {cash,equity} = economics[c.ticker], v = valuation(c.ticker), priceDate = last(returns.dates);
 const stats = [["Operating cash flow",dollars(cash.ocf)],["Cash capex",dollars(cash.capex)],["Comparable free cash flow",dollars(v.fcf)],["Estimated common equity value",size(v.cap)]];
 const bridge = cash.issuerBridge;
 return `<section class="panel">${panelhead("Cash generation and valuation","Trailing 12 months ended "+day(cash.end)+" · equity valued "+day(priceDate))}
 <div class="cstats">${stats.map(([k,val])=>`<div><span>${k}</span><strong>${val}</strong></div>`).join("")}</div>
 <p>Free-cash-flow yield <strong>${pct(v.yield)}</strong> · Cash capex / revenue <strong>${pct(v.intensity)}</strong>.</p>
 ${bridge?`<p class="research-note"><strong>Amazon’s reported measure.</strong> Trailing operating cash flow rose ${format(100*(cash.ocf/bridge.priorOcf-1),0)}% year over year. Reported free cash flow moved from ${dollars(bridge.priorFcf,true)} to ${dollars(cash.ocf-bridge.netCapex)}. Amazon deducts ${dollars(bridge.netCapex)} of capex net of sales and incentives. The comparable measure above deducts ${dollars(cash.capex)} of gross cash purchases. ${link(bridge.source,"Issuer reconciliation")}</p>`:""}
 <details><summary>Calculation and evidence</summary><p>Comparable FCF = operating cash flow less cash purchases of long-lived assets. Cash capex excludes financing cash flows.${c.ticker==="NVDA"?" NVIDIA combines property, equipment and intangible purchases.":""} Yield divides comparable FCF by estimated common equity value. Share counts as of ${day(equity.shareDate)} are valued at the ${day(priceDate)} unadjusted closes.</p>
 <p>${equity.shares.map(s=>`${esc(s.class)} · ${format(s.millions,2)}M shares × $${format(returns.closingPrices[s.priceTicker],2)} (${esc(s.priceTicker)})`).join(" + ")}${["META","GOOGL"].includes(c.ticker)?" · Class B uses the traded Class A price.":""}</p>
 <p>${link(equity.source,"Shares outstanding")} · ${link("https://finance.yahoo.com/quote/"+c.ticker+"/history/","Price history")} · ${cash.sources.map((url,i)=>link(url,"Cash-flow statement "+(i+1))).join(" · ")}</p></details></section>`;
}

function basketWindow(months) {
 const from = Math.max(0,returns.dates.length-1-months), dates = returns.dates.slice(from);
 const tickers = companies.map(c=>c.ticker);
 const levels = returns.levels;
 let holdings = tickers.map(()=>100/tickers.length);
 const wealth = [100];
 for (let i=from+1;i<returns.dates.length;i++) {
   holdings = holdings.map((v,j)=>v*levels[tickers[j]][i]/levels[tickers[j]][i-1]);
   const value = holdings.reduce((a,b)=>a+b,0);
   wealth.push(value);
   if ([3,6,9,12].includes(Number(returns.dates[i].slice(5,7)))) holdings = tickers.map(()=>value/tickers.length);
 }
 return {from, dates, wealth, tickers};
}
function returnPanel() {
 const {from,dates,wealth,tickers}=basketWindow(range), benchmark=returns.benchmark;
 const indexed = t=>returns.levels[t].slice(from).map(v=>100*v/returns.levels[t][from]);
 const bench = indexed(benchmark), benchReturn=last(bench)-100;
 const series=[{name:"Equal-weight basket",values:wealth,color:blue},{name:"S&P 500 Total Return",values:bench,color:slate}];
 if (overlay) series.push({name:overlay,values:indexed(overlay),color:"#b55b32"});
 charts.set("total",{series,labels:dates.map(day),short:dates.map(month),format:v=>format(v,1)});
 const rows=[["Seven-stock basket",last(wealth)-100],["S&P 500 Total Return",benchReturn],...tickers.map(t=>[t,last(indexed(t))-100])];
 return `<section class="panel">${panelhead("Total return on $100","Dividends reinvested · USD · "+day(dates[0])+" – "+day(last(dates)),pills("Range",[[12,"1Y"],[36,"3Y"],[60,"5Y"]],range))}
 <div class="product-toolbar"><div class="marketlegend">${series.map(s=>`<span><i class="key" style="background:${s.color}"></i>${s.name} <b>${signed(last(s.values)-100)}</b></span>`).join("")}</div>${select("return-overlay",[["","Basket and benchmark"],...tickers.map(t=>[t,"Add "+t])],overlay,"Add a stock to the total-return chart")}</div>
 ${plotBox("total","Total-return growth of 100 US dollars")}
 <div class="scroll"><table class="datatable"><thead><tr><th>Investment</th><th class="r">Cumulative total return</th><th class="r">Less S&amp;P 500 TR</th><th>Source</th></tr></thead><tbody>${rows.map(([name,v],i)=>`<tr><td>${i>1?`<a href="#companies/${name}">${name}</a>`:name}</td><td class="r money">${signed(v)}</td><td class="r money">${signed(v-benchReturn," pp")}</td><td>${i===0?'Calculated':link("https://finance.yahoo.com/quote/"+(i===1?"%5ESP500TR":name)+"/history/","History")}</td></tr>`).join("")}</tbody></table></div>
 <p class="caption">Start each selected window with 1/7 in each stock. Let weights drift and reset them to 1/7 after the March, June, September and December month-end closes. Stock returns use split- and dividend-adjusted closes. The benchmark is the S&amp;P 500 Total Return Index in USD. This retrospective uses today’s seven names, before costs and taxes.</p></section>`;
}

function segmentPeriod(ticker) {
 const segment = economics[ticker].segments;
 return quarters(ticker).find(q=>q.end===segment.end);
}
function scopeLinks(c, scope) {
 return `<nav class="product-tabs" aria-label="Financial reporting scope">${[["company","Company"],["segment","Reported segments"]].map(([s,label])=>`<a class="choice" href="${companyLink(c)}${s==="segment"?"/segment":""}" ${scope===s?'aria-current="page"':""}>${label}</a>`).join("")}</nav>`;
}
function segmentPanel(c) {
 const s=economics[c.ticker].segments, q=segmentPeriod(c.ticker);
 const stale=s.end!==last(quarters(c.ticker)).end;
 return `<section class="panel">${panelhead(c.name+" · reported segments",q.period+" ended "+day(s.end))}
 ${stale?`<p class="research-note">The latest detailed segment profit table in this edition ends ${day(s.end)}. Company financials include the subsequent quarter.</p>`:""}
 <div class="scroll"><table class="datatable"><thead><tr><th>Business / reconciliation</th><th class="r">Revenue</th><th class="r">% of company sales</th><th class="r">Operating income</th><th class="r">% of company operating income</th></tr></thead><tbody>${[...s.rows,{name:"Consolidated total",rev:q.rev,op:q.op}].map(r=>`<tr><th scope="row">${esc(r.name)}</th><td class="r money">${dollars(r.rev)}</td><td class="r money">${pct(100*r.rev/q.rev)}</td><td class="r money">${dollars(r.op)}</td><td class="r money">${pct(100*r.op/q.op)}</td></tr>`).join("")}</tbody></table></div>
 <p class="caption">Profit uses operating income. Loss-making units and corporate costs can push another unit’s share above 100%. ${c.ticker==="AAPL"?"Apple reports geographic segments. Fiscal Q4 equals the full year less the first nine months. ":""}${s.sources.map((url,i)=>link(url,"Segment disclosure"+(s.sources.length>1?" "+(i+1):""))).join(" · ")}</p></section>`;
}

function productBusiness(p) {
 const q = segmentPeriod(p.ticker), segment=economics[p.ticker].segments, unit=segment.rows.find(r=>r.name===p.business);
 const full=last(quarters(p.ticker)), company=businessScope==="company", row=company?full:unit;
 const name=company?companies.find(c=>c.ticker===p.ticker).name:p.business;
 const scope=company?full:q;
 const figures=row?`<strong>${dollars(row.rev)}</strong> revenue · <strong>${dollars(row.op)}</strong> operating income${company?"":`<small>${pct(100*row.rev/q.rev)} of company revenue · ${pct(100*row.op/q.op)} of company operating income</small>`}`:
   esc(p.ticker==="AAPL"?"Apple reports by geography. iPhone spans its geographic segments.":"Sponsored Products spans North America and International. A campaign-level split is undisclosed.");
 return `<td><b>${esc(name)}</b><small>Quarter ended ${day(scope.end)}</small>${figures}
 ${p.name==="Trainium3"?'<small><strong>Trainium-specific revenue</strong> · Undisclosed</small>':""}
 <small><a href="#companies/${p.ticker}${company?"":"/segment"}">View ${company?"company financials":"segment disclosures"} →</a></small></td>`;
}

function inferenceCalculator(products) {
 const field=(t,id,label)=>`<label>${label}<input type="number" min="0" step="any" inputmode="decimal" data-chip="${t}" data-quote="${id}" value="${esc(quotes[t]?.[id]||"")}" placeholder="Enter value"></label>`;
 return `<details class="inference"><summary>Compare your matched inference runs</summary><p>Enter the hourly price of the whole serving system and its sustained output tokens per second. Use runs satisfying every scenario target. Estimates stay in this tab.</p>
 <div class="quote-grid">${products.map(p=>`<fieldset><legend>${esc(p.name)}</legend>${field(p.ticker,"price","System USD / hour")}${field(p.ticker,"speed","Output tokens / second")}<label class="check"><input type="checkbox" data-chip="${p.ticker}" data-quote="matched" ${quotes[p.ticker]?.matched?"checked":""}> Run meets all targets</label><output id="cost-${p.ticker}" aria-live="polite">${quoteCost(p.ticker)}</output></fieldset>`).join("")}</div><p class="caption">Scenario estimate = USD per hour × 1,000,000 ÷ (3,600 × sustained output tokens per second).</p></details>`;
}
function quoteCost(ticker) {
 const q=quotes[ticker]||{}, price=Number(q.price), speed=Number(q.speed);
 if (!q.matched || !q.price || !q.speed || !Number.isFinite(price) || !Number.isFinite(speed) || price<=0 || speed<=0) return "Awaiting a qualifying run";
 return "$"+format(price*1000000/(3600*speed),3)+" / million output tokens · your estimate";
}
function scenarioPanel(group) {
 const s=group.scenario;
 return `<section class="panel buyer"><div class="meta">BUYER SCENARIO</div>${panelhead(esc(s.title),esc(s.brief))}
 <div class="case-results">${group.products.map(p=>`<article><h3>${esc(p.name)}</h3><span class="evidence ${p.evidence==="Unavailable"?"missing":""}">${esc(p.evidence)}</span><small>${esc(s.metric)}</small><p>${esc(p.result)}</p></article>`).join("")}</div>
 ${group.id==="ai-accelerators"?`<p class="caption">No sourced price and throughput pair in this edition meets every stated condition. ${link(s.source[1],s.source[0])}</p>${inferenceCalculator(group.products)}`:""}
 </section>`;
}

function rankings(){
 const rows=companies.map(c=>{const q=quarters(c.ticker);return {c,v:rankBy==="growth"?yoy(q,q.length-1):opMargin(last(q))}}).sort((a,b)=>b.v-a.v);
 const ceiling=Math.max(...rows.map(r=>Math.abs(r.v)))||1;
 return `<section class="panel">${panelhead("Company rankings","Latest reported fiscal quarter",select("rank",[["growth","Revenue growth"],["margin","Operating margin"]],rankBy,"Ranking metric"))}<ol class="ranklist">${rows.map(({c,v})=>`<li><a href="${companyLink(c)}"><span class="ticker">${c.ticker}</span><span class="bar"><i style="width:${100*Math.abs(v)/ceiling}%"></i></span><span class="num">${rankBy==="growth"?signed(v):pct(v)}</span></a></li>`).join("")}</ol><p class="caption">${rankBy==="growth"?"Year-over-year revenue change.":"Operating income as a share of sales."} Select a ticker to inspect its filings.</p></section>`;
}
function companyTable(){
 const visible=companies.filter(c=>!theme||c.theme===theme).sort((a,b)=>last(quarters(b.ticker)).rev-last(quarters(a.ticker)).rev);
 const opts=[["","All themes"],...Array.from(new Set(companies.map(c=>c.theme))).sort().map(t=>[t,t])];
 return `<section class="panel">${panelhead("Company monitor","Quarterly growth and margins · trailing 12-month cash metrics",select("theme",opts,theme,"Coverage theme"))}<div class="scroll"><table class="datatable"><thead><tr><th>Company</th><th>Theme</th><th>Fiscal quarter</th><th class="r">Revenue</th><th class="r">Revenue YoY</th><th class="r">Op. margin</th><th class="r">FCF yield</th><th class="r">Capex / sales</th></tr></thead><tbody>${visible.map(c=>{const q=quarters(c.ticker),r=last(q),g=yoy(q,q.length-1);return `<tr><td><a href="${companyLink(c)}">${c.name}</a> <span class="symbol">${c.ticker}</span></td><td>${c.theme}</td><td>${r.period}<small>Ended ${day(r.end)}</small></td><td class="r money">${money(r.rev)}</td><td class="r money ${colorClass(g)}">${signed(g)}</td><td class="r money">${pct(opMargin(r))}</td><td class="r money">${pct(valuation(c.ticker).yield)}</td><td class="r money">${pct(valuation(c.ticker).intensity)}</td></tr>`}).join("")}</tbody></table></div><p class="caption">FCF yield uses common equity valued ${day(last(returns.dates))}. Select a company for the cash-flow and equity calculations.</p></section>`;
}
function eventCard(e){return `<section class="panel eventbox"><div class="meta">CONFIRMED COMPANY EVENT</div><div class="caldate"><small>${utc(e.date).toLocaleString("en-US",{month:"short",timeZone:"UTC"}).toUpperCase()}</small><strong>${Number(e.date.slice(-2))}</strong></div><h3>${esc(e.title)}</h3><div class="meta">${day(e.date)} · ${e.time}</div><p>${esc(e.body)}</p>${link(e.url,"Event announcement")}</section>`}
function newsRow(item,full){
 return `<article class="feedrow"><div class="meta">${day(item.date)} · ${item.tickers.join(" / ")} · ${item.type}</div><h3>${esc(item.title)}</h3>${full?`<p>${esc(item.body)}</p><p class="watch"><strong>Watch</strong> · ${esc(item.watch)}</p>`:""}${link(item.url,item.source,"newslink")}</article>`;
}
function overview(){
 const offsets=[7,6,5,4,3,2,1,0],roll=[],growth=[],margins=[];
 for(const offset of offsets){const rows=companies.map(c=>{const a=quarters(c.ticker),i=a.length-1-offset;return [total(a.slice(i-3,i+1),"rev"),yoy(a,i),opMargin(a[i])]});roll.push(rows.reduce((s,p)=>s+p[0],0));growth.push(median(rows.map(p=>p[1])));margins.push(median(rows.map(p=>p[2])))}
 const basket=basketWindow(12).wealth, events=brief.events.filter(e=>e.date>=brief.asOf);
 return heading("U.S. tech overview","Seven technology leaders across cloud, chips, platforms and hardware.",`<button class="action" id="export">${icon("M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4")} Export data</button>`)+
 `<div class="cards">${card("Coverage revenue",size(last(roll)),"Combined trailing 12 months",roll,blue)}${card("Median revenue growth",signed(last(growth)),"Latest fiscal quarters · YoY",growth,"#198b70")}${card("Median operating margin",pct(last(margins)),"Latest fiscal quarters",margins,"#8065c9")}${card("Seven-stock basket",signed(last(basket)-100),"Trailing 12 months · total return",basket,"#437ca1")}</div><div class="two">${growthContributions()}${rankings()}</div>${companyTable()}<p><a class="smalllink" href="#markets">Explore stock and basket total returns →</a></p>${marketPanel()}<div class="two"><section class="panel">${panelhead("Recent developments","",'<a class="smalllink" href="#briefing">All updates</a>')}${brief.items.slice(0,3).map(i=>newsRow(i,false)).join("")}</section>${events[0]?eventCard(events[0]):""}</div>`;
}
function marketPage(){
 const rows=market.slice(-range-1),start=rows[0],r1=endReturn(rows,1),r2=endReturn(rows,2);
 return heading("Market performance","Compare the seven covered stocks, their equal-weight basket and U.S. benchmarks.")+returnPanel()+marketPanel()+`<section class="panel">${panelhead("Return comparison",`${day(start[0])} to ${day(last(rows)[0])}`)}<div class="cstats"><div><span>Nasdaq-100</span><strong>${signed(r1)}</strong></div><div><span>S&P 500</span><strong>${signed(r2)}</strong></div><div><span>Nasdaq-100 less S&P 500</span><strong>${signed(r1-r2," pp")}</strong></div></div><p class="caption">Cumulative price returns. The spread is measured in percentage points.</p></section><section class="panel">${panelhead("Month-end observations","Last common trading date of each completed month")}<div class="scroll"><table class="datatable"><thead><tr><th>Close date</th><th class="r">Nasdaq-100 close</th><th class="r">S&P 500 close</th><th class="r">Nasdaq-100 indexed</th><th class="r">S&P 500 indexed</th></tr></thead><tbody>${[...rows].reverse().map(r=>`<tr><td>${day(r[0])}</td>${[r[1],r[2],100*r[1]/start[1],100*r[2]/start[2]].map(v=>`<td class="r money">${format(v,2)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
}
function companyPage(c, scope){
 const f=filings[c.ticker],r=last(f.quarters),g=yoy(f.quarters,f.quarters.length-1),list=f[view],news=brief.items.find(i=>i.type==="Earnings"&&i.tickers.includes(c.ticker));
 const fiscalCount=Number(r.period[1]);
 const currentYtd=total(f.quarters.slice(-fiscalCount),"rev");
 const priorYtd=total(f.quarters.slice(-fiscalCount-4,-4),"rev");
 const isRev=measure==="rev",metric=isRev?"Revenue":"Operating margin",vals=list.map(z=>isRev?z.rev/1000:opMargin(z));
 charts.set("history",{series:[{name:metric,color:blue,values:vals}],labels:list.map(z=>z.period),short:list.map(z=>view==="years"?z.period:month(z.end)),format:v=>isRev?"$"+format(v)+"B":pct(v)});
 const companyNav=heading("Company financials","Follow the company and the reported businesses behind its products.")+`<div class="tabrow" role="navigation" aria-label="Select company">${companies.map(v=>`<a class="choice" href="${companyLink(v)}" ${v.ticker===c.ticker?'aria-current="page"':""}>${v.ticker}</a>`).join("")}</div>`+scopeLinks(c,scope);
 if (scope==="segment") return companyNav+segmentPanel(c);
 return companyNav+`<section class="panel">${panelhead(c.name+" · "+c.ticker,c.theme+" · "+r.period+" ended "+day(r.end))}<div class="cstats">${[["Revenue",money(r.rev)],["Revenue YoY",signed(g)],["Operating margin",pct(opMargin(r))],["Net income",money(r.net)],["FCF yield · TTM",pct(valuation(c.ticker).yield)],["Capex / revenue · TTM",pct(valuation(c.ticker).intensity)]].map(([label,val])=>`<div><span>${label}</span><strong>${val}</strong></div>`).join("")}</div><p class="sub"><strong>Fiscal year to date</strong> · ${money(currentYtd)} revenue across ${fiscalCount} quarter${fiscalCount===1?"":"s"}, ${signed(100*(currentYtd/priorYtd-1))} year over year.</p>${news?`<div class="feedrow"><h3>${esc(news.title)}</h3><p>${esc(news.body)}</p>${link(news.url,day(news.date)+" earnings release")}</div>`:""}</section>
 ${cashPanel(c)}<section class="panel">${panelhead("Financial history",isRev?"Consolidated revenue · USD billions":"Operating income as a percentage of revenue",`<div class="filters">${select("metric",[["rev","Revenue"],["margin","Operating margin"]],measure,"Chart metric")}${pills("Frequency",[["years","Annual"],["quarters","Quarterly"]],view)}</div>`)}${plotBox("history",c.name+" "+metric+" history")}<div class="scroll"><table class="datatable"><thead><tr><th>Fiscal period</th><th>Ended</th><th class="r">Revenue</th><th class="r">Operating income</th><th class="r">Op. margin</th><th class="r">Net income</th><th>Evidence</th></tr></thead><tbody>${[...list].reverse().map(z=>`<tr><td>${z.period}${z.derived?" *":""}</td><td>${day(z.end)}</td><td class="r money">${money(z.rev)}</td><td class="r money">${money(z.op)}</td><td class="r money">${pct(opMargin(z))}</td><td class="r money">${money(z.net)}</td><td>${z.sources.map((s,i)=>link(s,z.sources.length>1?"Filing "+(i+1):"SEC filing")).join(" · ")}</td></tr>`).join("")}</tbody></table></div><p class="caption">USD billions. ${list.some(z=>z.derived)?"* Fourth quarter derived from full year less the first nine months.":""}</p></section>`;
}
function productPage(marketId, companyId) {
 const title = heading("Product comparison", "Compare competing products by market, specification and buying decision.");
 if (!catalog) {
   if (catalogStatus === "idle") loadCatalog();
   return title + (catalogStatus === "failed"
     ? '<section class="panel"><p>Product data could not be loaded.</p><button id="retry-products" class="action">Try again</button></section>'
     : '<p role="status">Loading product comparisons…</p>');
 }
 const focus = companies.find(c => c.ticker === companyId);
 const markets = focus ? catalog.markets.filter(m => m.products.some(p => p.ticker === focus.ticker)) : catalog.markets;
 const selected = markets.find(m => m.id === marketId) || markets[0];
 const products = selected.products;
 const companyNames = new Map(companies.map(c => [c.ticker, c.name]));
 const path = id => "#products/" + id + (focus ? "/" + focus.ticker : "");
 const tabs = markets.map(m => `<a class="choice" href="${path(m.id)}" ${m === selected ? 'aria-current="page"' : ""}>${esc(m.name)}</a>`).join("");
 const criterion = selected.fields.map((name, index) => {
   const values = products.map(p => p.values[index]);
   return {name, values, same: new Set(values).size === 1};
 });
 const shared = criterion.some(field => field.same);
 const toggle = shared ? `<label class="product-toggle"><input type="checkbox" id="only-differences" ${differencesOnly ? "checked" : ""}> Differences only</label>` : "";
 const heads = products.map(p => `<th scope="col" class="product-head${focus?.ticker === p.ticker ? " focused" : ""}"><a href="#companies/${p.ticker}">${esc(companyNames.get(p.ticker))} <span>${p.ticker}</span></a><strong>${esc(p.name)}</strong></th>`).join("");
 const rows = criterion.filter(field => !(differencesOnly && field.same)).map(field =>
   `<tr><th scope="row">${esc(field.name)}</th>${field.values.map(value => `<td>${esc(value)}</td>`).join("")}</tr>`
 ).join("");
 const sources = products.map(p => `<td>${p.sources.map(([label,url]) => link(url,label)).join("<br>")}</td>`).join("");
 return title + `<section class="panel product-select"><div class="product-toolbar"><label for="product-company">Company ${select("product-company",companyOptions(),focus?.ticker || "","Company")}</label>
   <span class="meta">Reviewed ${day(catalog.asOf)}</span></div>
   <nav class="product-tabs" aria-label="Product markets">${tabs}</nav></section>${scenarioPanel(selected)}
   <section class="panel product-comparison"><div class="product-heading"><div><h2>${esc(selected.name)}</h2><p class="sub">${esc(selected.question)}</p></div>${toggle}</div>
   <div class="product-scroll" tabindex="0" role="region" aria-label="${esc(selected.name)} comparison table">
   <table class="product-matrix" data-columns="${products.length}"><caption class="sr">${esc(selected.name)} side-by-side comparison</caption>
   <thead><tr><th scope="col">Comparison criteria</th>${heads}</tr></thead>
   <tbody><tr><th scope="row">Specifications evidence</th>${products.map(()=>'<td><span class="evidence">Vendor-reported</span></td>').join("")}</tr>${rows}<tr class="product-sources"><th scope="row">Vendor sources</th>${sources}</tr></tbody></table></div>
   <p class="caption">${esc(selected.basis)}</p></section>
   <section class="panel">${panelhead("Which business earns the profit?","Quarterly revenue and operating income · USD",pills("Reporting scope",[["company","Company"],["segment","Reported segment"]],businessScope))}
   <div class="scroll"><table class="datatable business"><thead><tr>${products.map(p=>`<th scope="col">${esc(p.name)}</th>`).join("")}</tr></thead><tbody><tr>${products.map(productBusiness).join("")}</tr></tbody></table></div>
   <p class="caption">Figures cover the named company or business. A product can represent only part of its segment.</p></section>
   <section class="panel product-takeaway"><h2>Buying considerations</h2><p>${esc(selected.insight)}</p></section>`;
}
async function loadCatalog() {
 catalogStatus = "loading";
 try {
   const response = await fetch("data/products.json?v=research-2");
   if (!response.ok) throw Error("Product data unavailable");
   catalog = await response.json();
   catalogStatus = "ready";
 } catch {
   catalogStatus = "failed";
 }
 if (location.hash.split("/")[0] === "#products") render();
}
function briefing(){
 const match=i=>(!newsTicker||i.tickers.includes(newsTicker))&&(!newsType||i.type===newsType);
 const rows=brief.items.filter(match),events=brief.events.filter(e=>(!newsTicker||e.ticker===newsTicker)&&(!newsType||newsType==="Calendar"));
 return heading("Earnings & news","Company releases, industry developments and confirmed reporting dates.")+`<section class="panel"><div class="filters">${select("news-ticker",companyOptions(),newsTicker,"Filter by company")}${select("news-type",[["","All updates"],["Earnings","Earnings"],["Industry","Industry news"],["Calendar","Calendar"]],newsType,"Update type")}<span class="caption">${rows.length+events.length} item${rows.length+events.length===1?"":"s"}</span></div></section>${events.map(eventCard).join("")}${rows.length?`<section class="panel">${panelhead("Research feed","Newest first")}${rows.map(i=>newsRow(i,true)).join("")}</section>`:!events.length?'<section class="panel"><p class="empty">No matching updates in this edition. Choose another company or update type.</p></section>':""}`;
}
function sources(){
 return heading("Sources & method","Trace each number to a filing, an index series or a calculation.")+`<section class="panel prose">${panelhead("Research scope")}<p>The coverage set includes seven U.S.-headquartered technology and technology-led businesses. Themes indicate the activity followed here. Companies report worldwide results and have different fiscal calendars. The two benchmarks have their own constituents and weights.</p><h3>Reported company results</h3><p>Revenue, operating income and net income use U.S. GAAP figures from SEC filings. Each financial history row links to its underlying filing or filings. Comparative periods use the newest available values for the selected reporting tag. The NVIDIA October 2026 quarter uses the financial statements furnished with its earnings release.</p><h3>Calculated metrics</h3><p>Operating margin divides operating income by revenue. Quarterly growth compares revenue with the same fiscal quarter one year earlier. Medians give each company one observation. Coverage revenue sums the four most recent fiscal quarters for each company, so its underlying periods can end in different months. The small charts on the overview show eight successive reporting observations, or 13 month-end basket values for the return card.</p><h3>Revenue contributions and cash yields</h3><p>Each revenue bar subtracts the same fiscal quarter a year earlier, in USD billions. Cash metrics cover each company’s four quarters ending on the displayed date. Comparable free cash flow deducts gross cash purchases of long-lived assets from operating cash flow. Yield uses estimated common equity at the latest month end. Capex intensity divides those purchases by same-period revenue. Company pages show the cash statements, share dates, class prices and issuer-specific differences.</p><h3>Product evidence and segment scope</h3><p>Independently measured means an outside party ran the matching test. Vendor-reported covers published specifications, terms and arithmetic based on those inputs. Unavailable means a comparable result could not be verified for this edition. User-entered test scenarios are estimates. Segment contributions divide each business’s revenue and operating income by the company total for the same fiscal period. Corporate reconciliation items are shown where applicable.</p><h3>Total returns</h3><p>All seven stocks use adjusted daily closes sampled on matching month ends. The USD S&amp;P 500 Total Return Index includes reinvested dividends. Each selected window begins at equal weights and rebalances after each calendar quarter end. The fixed coverage list is retrospective. No taxes or transaction costs are modeled. Each row in Market performance links to the price history.</p><h3>Price benchmarks</h3><p>Both FRED series use the last common trading close of each completed month. Charts rebase each index to 100 at the start of the selected range. Returns exclude dividends. Nasdaq-100 includes large nonfinancial Nasdaq listings across several sectors and countries.</p><p>${link("https://fred.stlouisfed.org/series/NASDAQ100","Nasdaq via FRED")} &nbsp; ${link("https://fred.stlouisfed.org/series/SP500","S&P Dow Jones Indices via FRED")}</p><h3>News and catalysts</h3><p>News items link to the issuer or another party to the announcement. Figures described as guidance reflect management expectations. Each “Watch” note identifies a question for subsequent reports. The calendar includes issuer-confirmed dates in this edition.</p></section><section class="panel">${panelhead("Source register","Latest earnings releases and SEC company records")}<div class="scroll"><table class="datatable"><thead><tr><th>Company</th><th>Latest report in coverage</th><th>Filing history</th></tr></thead><tbody>${companies.map(c=>{const n=brief.items.find(v=>v.type==="Earnings"&&v.tickers.includes(c.ticker));return `<tr><td><a href="${companyLink(c)}">${c.name}</a></td><td>${link(n.url,day(n.date)+" release")}</td><td>${link("https://www.sec.gov/edgar/browse/?CIK="+c.cik,"EDGAR filings")}</td></tr>`}).join("")}</tbody></table></div></section>`;
}
function download(){
 const rows=[["Company","Ticker","Theme","Fiscal period","Period end","Revenue USD millions","Operating income USD millions","Net income USD millions","Revenue YoY percent","Operating margin percent","SEC sources"]];
 for(const c of companies){const q=quarters(c.ticker),r=last(q);rows.push([c.name,c.ticker,c.theme,r.period,r.end,r.rev,r.op,r.net,yoy(q,q.length-1).toFixed(4),opMargin(r).toFixed(4),r.sources.join(" | ")])}
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="us-tech-company-monitor-"+brief.asOf+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function render(){
 const [requested,ticker,companyId]=location.hash.slice(1).split("/"), page=nav.some(n=>n[0]===requested)?requested:"overview";
 const currentId=document.activeElement?.id;
 charts.clear();
 byId("nav").innerHTML=nav.map(([id,name,path])=>`<a class="navitem" href="#${id}" ${page===id?'aria-current="page"':""}>${icon(path)}${name}</a>`).join("");
 const c=companies.find(co=>co.ticker===ticker)||companies[0];
 const pages={overview,markets:marketPage,companies:()=>companyPage(c,companyId==="segment"?"segment":"company"),products:()=>productPage(ticker,companyId),briefing,sources};
 main.innerHTML=pages[page]();
 document.title=(page==="companies"?c.name:nav.find(n=>n[0]===page)[1])+" · Tech Monitor";
 paintCharts();
 if(currentId&&main.contains(byId(currentId)))byId(currentId).focus({preventScroll:true});
}
main.addEventListener("input",e=>{
 const input=e.target, ticker=input.dataset.chip, key=input.dataset.quote;
 if (!ticker || !key) return;
 quotes[ticker] ||= {};
 quotes[ticker][key] = key==="matched" ? input.checked : input.value;
 byId("cost-"+ticker).textContent=quoteCost(ticker);
});
main.addEventListener("change",e=>{
 const id=e.target.id,v=e.target.value;
 if(id==="product-company"){
   const markets=catalog.markets.filter(m=>!v || m.products.some(p=>p.ticker===v));
   const current=markets.find(m=>m.id===location.hash.split("/")[1]) || markets[0];
   location.hash="products/"+current.id+(v?"/"+v:"");
   return;
 }
 if(id==="only-differences"){differencesOnly=e.target.checked;render();return}
 if(id==="return-overlay")overlay=v;else if(id==="rank")rankBy=v;else if(id==="theme")theme=v;else if(id==="metric")measure=v;else if(id==="news-ticker")newsTicker=v;else if(id==="news-type")newsType=v;else return;
 render();
});
main.addEventListener("click",e=>{
 if(e.target.closest("#retry-products")){catalogStatus="idle";render();return}
 if(e.target.closest("#export")){download();return}
 const b=e.target.closest("button[data-control]");if(!b)return;
 if(b.dataset.control==="Reporting scope")businessScope=b.dataset.value;else if(b.dataset.control==="Range")range=Number(b.dataset.value);else if(b.dataset.control==="Frequency")view=b.dataset.value;
 render();main.querySelector(`button[data-control="${b.dataset.control}"][data-value="${b.dataset.value}"]`)?.focus({preventScroll:true});
});
async function start(){
 try{
   [companies,filings,market,brief,returns,economics]=await Promise.all(["universe","financials","market","briefing","total_returns","economics"].map(async file=>{
     const r=await fetch("data/"+file+".json");if(!r.ok)throw Error("Could not load "+file);return r.json()
   }));
   byId("edition").textContent="Edition · "+day(brief.asOf);
   render();
   window.addEventListener("hashchange",()=>{render();window.scrollTo(0,0);main.focus({preventScroll:true})});
   let timer;window.addEventListener("resize",()=>{clearTimeout(timer);timer=setTimeout(paintCharts,100)});
 }catch(err){main.innerHTML='<h1>Research data unavailable</h1><p>Reload the page to retrieve the financial and market snapshots.</p>';console.error(err)}
}
start();
}
techMonitor();
