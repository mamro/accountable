const M=(n)=>'$'+n.toLocaleString('en-US')+'<span class="cur">USD</span>';
const K=(n)=>'$'+(n>=1e6?(n/1e6).toFixed(2)+'M':Math.round(n/1e3)+'K')+'<span class="cur">USD</span>';
const ICON={
 dash:'<path d="M3 12l9-8 9 8M5 10v10h14V10"/>',org:'<path d="M4 21V5l8-2v18M12 9h8v12M8 8h1M8 12h1M8 16h1"/>',
 people:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M17 5a3.5 3.5 0 010 6M22 20c0-3-2-5-4-5.5"/>',
 deal:'<path d="M3 7h18v13H3zM8 7V4h8v3"/>',pipe:'<path d="M4 4v16M10 4v10M16 4v13M21 4v6"/>',
 coin:'<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5c0-1.5 5-1.5 5 0s-5 1.5-5 3 5 1.5 5 0"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',trophy:'<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H3c0 3 1 4 4 4M17 6h4c0 3-1 4-4 4M12 14v4M8 21h8"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',note:'<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>',
 call:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
 mail:'<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>',move:'<path d="M5 12h14M14 7l5 5-5 5"/>'};
const ic=(k,c='')=>`<span class="ring ${c}"><svg viewBox="0 0 24 24">${ICON[k]}</svg></span>`;
const NAV=[['dash','Dashboard'],['org','Organizations'],['people','Contacts'],['deal','Deals'],['pipe','Pipeline']];
const STAGES=[['new','New',10],['qualified','Qualified',25],['proposal','Proposal',50],['negotiation','Negotiation',75],['won','Won',100],['lost','Lost',0]];
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const REV=[18,24,22,31,28,40,36,47,52,49,62,71].map(x=>x*1000);
const CNT=[1,2,2,3,2,3,3,4,4,3,4,2];
const FOLLOW=[['Send revised quote','Northwind Freight','Deal',11,true],['Call about contract terms','Priya Nair','Contact',6,true],['Check pilot feedback','Harbor Clinics','Deal',3,true],['Confirm demo date','Tomas Weber','Contact',1,true],['Share case study','Brightside Schools','Deal',-2,false],['Review security form','Alder Energy','Deal',-5,false]];
const RECENT=[['move','Moved from Proposal to Negotiation','Alder Energy rollout','2 hours ago'],['call','Call: agreed next steps for pilot','Priya Nair','Yesterday'],['mail','Email: sent revised pricing','Northwind Freight','2 days ago'],['note','Note: wants SSO before signing','Harbor Clinics','3 days ago'],['move','Moved from Negotiation to Won','Stonebridge fit-out','4 days ago']];
const DEALS={
new:[['Bakery POS pilot','Rye & Co',12000,10,'Jan 28',0],['Route planner','Northwind Freight',64000,10,'Feb 12',0],['Staff training suite','Brightside Schools',9000,10,'Dec 02',1],['Smart meters','Alder Energy',48000,10,'Mar 04',0]],
qualified:[['Clinic booking','Harbor Clinics',38000,25,'Jan 20',0],['Site safety app','Stonebridge',27000,25,'Dec 09',1],['Store analytics','Kestrel Retail',55000,25,'Feb 26',0]],
proposal:[['Fleet tracking','Northwind Freight',92000,50,'Jan 15',0],['Campus portal','Brightside Schools',41000,60,'Jan 31',0],['Supplier hub','Rye & Co',18000,50,'Dec 14',1]],
negotiation:[['Grid rollout','Alder Energy',180000,75,'Jan 09',0],['Patient intake','Harbor Clinics',72000,75,'Dec 21',0]],
won:[['Stonebridge fit-out','Stonebridge',46000,100,'Dec 14',0],['Kestrel loyalty','Kestrel Retail',25000,100,'Dec 03',0]],
lost:[['Depot scheduling','Northwind Freight',33000,0,'Nov 20',0],['Teacher app','Brightside Schools',14000,0,'Oct 30',0]]};
const OPEN=['new','qualified','proposal','negotiation'];
const sum=(l,i)=>l.reduce((a,d)=>a+d[i],0);
const stageTot=k=>{const l=DEALS[k];return{n:l.length,v:sum(l,2),e:l.reduce((a,d)=>a+d[2]*d[3]/100,0)}};
/* charts */
function line(w,h){const p=44,max=80000,x=i=>p+i*(w-p-14)/11,y=v=>h-26-(v/max)*(h-44);
 let g=[0,20,40,60,80].map(t=>`<line x1="${p}" x2="${w-8}" y1="${y(t*1000)}" y2="${y(t*1000)}" stroke="#E3E6E8"/><text x="${p-6}" y="${y(t*1000)+4}" text-anchor="end">$${t}K</text>`).join('');
 const pts=REV.map((v,i)=>`${x(i)},${y(v)}`).join(' ');
 const lab=MONTHS.map((m,i)=>i%2==0?`<text x="${x(i)}" y="${h-8}" text-anchor="middle">${m}</text>`:'').join('');
 return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by month, rising from $18,000 USD in January to $71,000 USD in December">${g}<polyline fill="none" stroke="#A74B1F" stroke-width="2.5" points="${pts}"/><circle cx="${x(11)}" cy="${y(REV[11])}" r="5" fill="#A74B1F"/><text x="${x(11)-8}" y="${y(REV[11])-10}" text-anchor="end" style="fill:#893E19;font-weight:600">$71K USD</text>${lab}</svg>`}
function bars(w,h){const p=30,x=i=>p+i*(w-p-10)/12,bw=(w-p-10)/12*0.6;
 let g=[0,2,4].map(t=>`<line x1="${p}" x2="${w-8}" y1="${h-26-t*(h-44)/5}" y2="${h-26-t*(h-44)/5}" stroke="#E3E6E8"/><text x="${p-6}" y="${h-22-t*(h-44)/5}" text-anchor="end">${t}</text>`).join('');
 const b=CNT.map((v,i)=>`<rect x="${x(i)}" y="${h-26-v*(h-44)/5}" width="${bw}" height="${v*(h-44)/5}" rx="3" fill="#A74B1F"/><text x="${x(i)+bw/2}" y="${h-8}" text-anchor="middle">${MONTHS[i][0]}</text>`).join('');
 return `<svg class="chart" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won per month, 1 to 5">${g}${b}</svg>`}
function funnel(w=520){const max=FUNNEL[0][1];
 return FUNNEL.map((f,i)=>{const pc=Math.round(f[1]/max*100);return `<div style="display:grid;grid-template-columns:96px 1fr 150px;gap:10px;align-items:center;margin:9px 0"><span>${f[0]}</span><div style="background:var(--page);border-radius:6px;height:26px"><div style="width:${pc}%;height:100%;background:${i==4?'var(--accent)':'var(--accent)'};opacity:${1-i*.14};border-radius:6px"></div></div><span class="mono" style="font-size:13px;text-align:right">${K(f[1])} · ${pc}%</span></div>`}).join('')}
function stagebars(){const max=Math.max(...BYSTAGE.map(b=>b[1]));return BYSTAGE.map(s=>`<div style="margin:12px 0"><div style="display:flex;justify-content:space-between"><b style="color:var(--ink);font-weight:600">${s[0]}</b><span class="mono" style="font-size:13px">${K(s[1])}</span></div><div style="background:var(--page);height:14px;border-radius:5px;margin:4px 0"><div style="width:${s[1]/max*100}%;height:100%;background:var(--accent);border-radius:5px"></div></div><div style="background:var(--page);height:8px;border-radius:4px;width:100%"><div style="width:${s[2]/max*100}%;height:100%;background:var(--line-strong);border-radius:4px"></div></div><div class="muted" style="font-size:12px;margin-top:2px">Expected <span class="mono">${K(s[2])}</span> · ${s[3]} deals</div></div>`).join('')}
function follow(){return FOLLOW.map(f=>`<div style="display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--hairline)"><span style="width:18px;height:18px;border:2px solid var(--line-pale);border-radius:5px;flex:none"></span><div style="flex:1"><div style="color:var(--ink);font-weight:500">${f[0]}</div><a style="color:var(--accent-text);font-size:13px">${f[1]}</a></div><span style="font-size:13px;font-weight:600" class="${f[4]?'red':'muted'}">${f[4]?f[3]+(f[3]==1?' day':' days')+' overdue':'Due in '+(-f[3])+' days'}</span></div>`).join('')}
function recent(){return RECENT.map(r=>`<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--hairline)">${ic(r[0])}<div style="flex:1"><div style="color:var(--ink)">${r[1]}</div><a style="color:var(--accent-text);font-size:13px">${r[2]}</a></div><span class="muted" style="font-size:13px">${r[3]}</span></div>`).join('')}
function card(d,k,style=''){const late=d[5];return `<div class="deal" style="background:#fff;border:${late?'2px solid var(--error)':'1px solid var(--hairline)'};border-radius:10px;padding:11px 12px;margin-bottom:10px;box-shadow:0 1px 2px rgba(33,37,44,.06);${style}"><a style="color:var(--ink);font-weight:600">${d[0]}</a>${late?' <span class="pill late">Late</span>':''}<div class="muted" style="font-size:13px">${d[1]}</div><div style="display:flex;justify-content:space-between;margin-top:8px;font-size:13px"><span class="mono">${M(d[2])}</span><span class="mono">${d[3]}%</span></div><div style="font-size:12px;margin-top:3px" class="${late?'red':'muted'}">${late?'Late: ':'Close '}${d[4]}</div></div>`}
function sidebar(){return `<div class="nav" style="display:grid;gap:3px">${NAV.map((n,i)=>`<a class="${i==(window.CUR||0)?'on':''}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[n[0]]}</svg>${n[1]}</a>`).join('')}</div>`}

const FUNNEL=['new','qualified','proposal','negotiation','won'].map((k,i,a)=>[STAGES[i][1],a.slice(i).filter(x=>x!='lost').reduce((t,x)=>t+sum(DEALS[x],2),0)]);
const BYSTAGE=OPEN.map(k=>{const t=stageTot(k);return [STAGES.find(x=>x[0]==k)[1],t.v,Math.round(t.e),t.n]});
const KPI=(()=>{const o=OPEN.flatMap(k=>DEALS[k]);return{open:sum(o,2),openN:o.length,exp:Math.round(o.reduce((a,d)=>a+d[2]*d[3]/100,0)),won:sum(DEALS.won,2),wonN:DEALS.won.length,late:o.filter(d=>d[5]).length,lateV:sum(o.filter(d=>d[5]),2)}})();
