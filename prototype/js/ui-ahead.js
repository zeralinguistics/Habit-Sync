/* ui-ahead.js: looking forward and looking back. Ahead (how today ends, tonight, tomorrow, the next gates), Trends (one number over four weeks, and what goes
   together in your own days) and Muscles (what each session has loaded and when it is fresh). All of it is worked out in engine-predict.js. Loads last. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act,ZONE=U.ZONE;
const pct=(v,m)=>Math.max(0,Math.min(100,v/m*100)).toFixed(1);

/* ======================== Ahead ======================== */
/* one bar: solid is where you are, the lighter part is where the day is heading, the mark is the target */
function heading(o){
  const mx=o.max||Math.max(o.target*1.15,o.end*1.05,o.now),a=pct(o.now,mx),b=pct(o.end,mx);
  return `<div class="ah-r"><span>${o.t}</span><div class="ah-b" style="--c:${o.c}"><u class="f" style="width:${b}%"></u><u style="width:${a}%"></u>${o.band?`<s class="bd" style="left:${pct(o.band[0],mx)}%;width:${pct(o.band[1]-o.band[0],mx)}%"></s>`:`<s style="left:${pct(o.target,mx)}%"></s>`}</div><b>${o.end>o.now?'→ ':''}${o.v}</b></div>`;
}
function todayBox(){
  /* a forecast the self-check no longer trusts shows what is logged so far, without the arrow (Predictions) */
  const e=E.endOfDay(),d=E.day(),t=E.totals(d),W=E.whoop(),rows=[],ok=e.sure||{},kc=ok.kcal===false?Math.round(t.k):e.kcal,wa=ok.water===false?(d.water||0):e.water,st=ok.strain===false?(W.strain.v||0):Math.max(e.strain,W.strain.v||0),sp=e.sureP&&ok.protein!==false;
  if(e.ready)rows.push(heading({t:'Food',now:t.k,end:kc,target:e.kcalT,c:'#ffb86b',v:fmt(kc)+' kcal'}));
  if(sp)rows.push(heading({t:'Protein',now:t.p,end:e.protein,target:e.proteinT,c:'#ff8fb1',v:e.protein+' g'}));
  rows.push(heading({t:'Water',now:d.water||0,end:wa,target:e.waterT,c:'#4fb4ff',v:(wa/1000).toFixed(1)+' L'}));
  rows.push(heading({t:'Strain',now:W.strain.v,end:st,target:0,max:21,band:W.recovery.v==null?[0,0]:W.band,c:'#35e0ff',v:st.toFixed(1)}));
  const fix=sp&&e.fix&&!d.pAward?e.fix.replace(/ at \w+\.$/,'.'):ok.water!==false&&e.water<e.waterT*.9?Math.ceil((e.waterT-e.water)/250)+' extra glasses close the water.':'';
  return `<div class="ah-h"><b>Today ends</b>${fix?`<span>${esc(fix)}</span>`:''}</div>${rows.join('')}`;
}
function nightBox(){
  const t=E.tonight();
  return `<div class="ah-h"><b>Tonight</b><span>${U.fmtH(t.need)}${t.why?', '+esc(t.why):''}</span></div>
    <div class="ah-n"><div><small>IN BED BY</small><b>${E.clock(t.bed)}</b></div><div class="ah-w"><button data-a="wakeStep:-15" aria-label="Up 15 minutes earlier">−</button><div><small>UP AT</small><b>${E.clock(t.wake)}</b></div><button data-a="wakeStep:15" aria-label="Up 15 minutes later">+</button></div></div>`;
}
function tomorrowBox(){
  const x=E.tomorrow(),rest=x.sess==='Rest';
  return `<div class="ah-h"><b>${x.dow}</b><span>${rest?'Rest day':x.sess+' day'} · strain ${x.band[0]} to ${x.band[1]}</span></div>
    ${x.what.length?`<div class="ah-t" role="img" aria-label="Recovery tomorrow by hours of sleep: ${x.what.map(w=>w.h+' hours '+w.v+' percent').join(', ')}">${x.what.map(w=>`<div><b>${w.v}<i>%</i></b><span><u style="height:${w.v}%;background:${ZONE[w.zone]}"></u></span><small>${w.h} h</small></div>`).join('')}</div>`:''}`;
}
function scaleBox(){
  const g=E.gateAhead();if(!g)return '';
  if(!g.losing)return `<div class="ah-h"><b>The scale</b><span>Holding. A date shows once it moves again.</span></div>`;
  const c=[g.next&&(!g.boss||g.next.kg!==g.boss.kg)?['Next gate',g.next]:null,g.boss?['Boss gate',g.boss]:null,g.goal&&(!g.boss||g.goal.kg!==g.boss.kg)?['Goal',g.goal]:null].filter(Boolean);
  if(!c.length)return '';
  return `<div class="ah-h"><b>The scale</b><span>${Math.abs(g.perWeek).toFixed(2)} kg a week now</span></div><div class="ah-g">${c.map(x=>`<div><small>${x[0]}</small><b>${x[1].kg} kg</b><span>${esc(x[1].say)}</span></div>`).join('')}</div>`;
}
function renderAhead(){
  U.openSheet('What’s ahead',`<div class="ah">${todayBox()}${nightBox()}${tomorrowBox()}${scaleBox()}</div>`,'<button class="btn" data-a="trends">See my trends</button>');
}
A.ahead=function(){F.play('nav');U.sh={type:'ahead'};renderAhead()};
A.wakeStep=function(v){
  const c=E.cfg(),now=E.wakeTime().min;c.wake=Math.max(240,Math.min(720,now+ +v));E.save();F.play('tick',120);
  if(U.sh&&U.sh.type==='ahead')U.keepScroll(renderAhead);
};
/* ======================== Trends ======================== */
const ORDER=['ate','protein','water','sleep','training','steps','recovery','strain'];
const COL={recovery:'#7be0a8',sleep:'#b48cff',strain:'#35e0ff',steps:'#5ec8ff',ate:'#ffb86b',protein:'#ff8fb1',burned:'#ff9a6b',water:'#4fb4ff'};
const nf=(M,v)=>v==null?'–':M.t==='Sleep'?U.fmtHm(v):M.d?v.toFixed(M.d):fmt(Math.round(v));
const val=(M,v)=>v==null?'–':nf(M,v)+(M.u&&M.t!=='Sleep'?'<i>'+M.u+'</i>':'');
const DL='MTWTFSS';
const dshort=k=>{const p=k.split('-').map(Number);return p[2]+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][p[1]-1]};
function bars(T){
  const vs=T.pts.map(p=>p.v).filter(v=>v!=null),tgt=T.target,mx=Math.max.apply(null,vs.concat([tgt||0,1]))*1.08,W=340,sc=(Math.min(innerWidth,480)-52)/340,H=Math.round(Math.max(98,Math.min(330,innerHeight-(T.best?548:476)))/sc),b0=H-16,cw=W/T.pts.length,bw=Math.max(4,cw-3),Y=v=>b0-v/mx*(b0-6);
  const col=p=>T.id==='recovery'?ZONE[p.v>=67?'green':p.v>=34?'yellow':'red']:COL[T.id];
  let g='';
  if(T.usual)g+=`<rect class="tr-u" x="0" y="${Y(T.usual[1]).toFixed(1)}" width="${W}" height="${Math.max(2,Y(T.usual[0])-Y(T.usual[1])).toFixed(1)}" rx="4"/>`;
  T.pts.forEach((p,i)=>{
    const x=i*cw+(cw-bw)/2;
    if(p.v==null)g+=`<circle cx="${(x+bw/2).toFixed(1)}" cy="${b0-2}" r="1.3" class="tr-0"/>`;
    else{const y=Y(p.v),h=Math.max(2,b0-y);g+=`<path data-i="${i}" d="M${x.toFixed(1)} ${b0}V${(y+Math.min(4,h/2,bw/2)).toFixed(1)}q0 ${-Math.min(4,h/2,bw/2)} ${Math.min(4,bw/2)} ${-Math.min(4,h/2,bw/2)}H${(x+bw-Math.min(4,bw/2)).toFixed(1)}q${Math.min(4,bw/2)} 0 ${Math.min(4,bw/2)} ${Math.min(4,h/2,bw/2)}V${b0}Z" fill="${col(p)}" class="${i>=T.pts.length-7?'':'old'}"/>`}
    if(p.dow===0||i===0&&T.pts[1].dow!==0)g+=`<text x="${(i===0?0:x).toFixed(1)}" y="${H-3}" class="tr-x">${dshort(p.k)}</text>`;
  });
  if(tgt)g+=`<line x1="0" x2="${W}" y1="${Y(tgt).toFixed(1)}" y2="${Y(tgt).toFixed(1)}" class="tr-t"/>`;
  return `<svg class="tr-c" id="trc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T.m.t} over the last four weeks, average ${nf(T.m,T.avg)} in the last seven days">${g}<line id="trl" class="tr-l" y1="0" y2="${b0}" hidden/></svg>`;
}
/* training: eight weeks, one bar a week, the sessions of each */
function trainWeeks(){
  const S=E.S(),out=[];
  for(let w=7;w>=0;w--){let n=0,any=false;for(let i=0;i<7;i++){const k=E.keyOffset(-(w*7+i+1));if(k<S.start)continue;any=true;const d=S.days[k];if(d&&d.workout==='done')n++}
    out.push({n:n,any:any,k:E.keyOffset(-(w*7+7))})}
  return out;
}
function trainHtml(chips){
  const w=trainWeeks().filter(x=>x.any),v=E.verdict('training'),mx=Math.max(7,Math.max.apply(null,w.map(x=>x.n).concat([1]))),by={Push:0,Pull:0,Legs:0},S=E.S();
  for(let i=1;i<=28;i++){const k=E.keyOffset(-i),d=S.days[k];if(d&&d.workout==='done'){const s=d.sess||E.planFor(k);if(by[s]!=null)by[s]++}}
  const said=saidHtml(v);if(w.length<1||v.st==='none')return chips+said+'<div class="tr-e"><b>Training</b><span>Your first sessions show up here.</span></div>';
  return chips+said+`<div class="twk" role="img" aria-label="Sessions in each of the last weeks: ${w.map(x=>x.n).join(', ')}">${w.map((x,i)=>`<div class="${i===w.length-1?'now':''}"><b>${x.n}</b><span><u style="height:${pct(x.n,mx)}%"></u></span><small>${i===w.length-1?'now':dshort(x.k)}</small></div>`).join('')}</div>
    <div class="tr-bw three">${Object.keys(by).map(s=>`<div><small>${s.toUpperCase()}</small><b>${by[s]}</b><span>4 wk</span></div>`).join('')}</div>`;
}
/* what the number says and what it is for, above the number itself */
const saidHtml=v=>v?`<div class="vh">${U.mark(v.st)}<div><b>${esc(v.say)}</b><span>${esc(v.why)}</span></div></div>`:'';
function numbersHtml(){
  const id=U.sh.m,v=E.verdict(id);
  if(id==='training')return trainHtml(`<div class="tr-m">${ORDER.map(k=>`<button data-a="trm:${k}" aria-pressed="${k===id}">${k==='training'?'Training':E.METRICS[k].t}</button>`).join('')}</div>`);
  const T=E.trendOf(id,28),M=T.m;
  const chips=`<div class="tr-m">${ORDER.map(k=>`<button data-a="trm:${k}" aria-pressed="${k===id}">${k==='training'?'Training':E.METRICS[k].t}</button>`).join('')}</div>`+saidHtml(v);
  if(T.n<4)return chips+`<div class="tr-e"><b>${M.t}</b><span>${id==='sleep'||id==='recovery'?'Add your sleep each morning and this fills in.':'Fills in after a few logged days.'}</span></div>`;
  const ch=T.change,good=ch==null?'':(M.up&&ch>.03)?'good':(M.up&&ch<-.03)?'warn':'';
  const cap=T.usual?'Usual '+nf(M,T.usual[0])+' to '+nf(M,T.usual[1])+(M.t==='Sleep'?'':M.u):'';
  return chips+`<div class="tr-h"><b style="color:${COL[id]}">${val(M,T.avg)}</b><span><em>last 7 days</em>${ch==null?'':`<strong class="${good}">${Math.abs(ch)<.03?'level':(ch>0?'up ':'down ')+Math.round(Math.abs(ch)*100)+'%'}</strong>`}</span></div>
    ${bars(T)}
    <div class="tr-i" id="tri"><span>${cap}</span>${T.target?`<span class="tg">Target ${nf(M,T.target)}${M.u}</span>`:''}</div>
    ${T.best?`<div class="tr-bw"><div><small>STRONGEST</small><b>${T.best.n}</b><span>${val(M,T.best.v)}</span></div><div><small>LOWEST</small><b>${T.worst.n}</b><span>${val(M,T.worst.v)}</span></div></div>`:''}`;
}
/* what goes together: the same outcome on days with and without a habit, as two bars */
function worksHtml(){
  const w=E.works(),o=E.weekdayOdds();
  const two=x=>{const mx=x.rate?1:Math.max(Math.abs(x.a),Math.abs(x.b))||1,u=v=>x.rate?Math.round(v*100)+'%':x.y==='kcal'?fmt(Math.round(v/10)*10):x.y==='scale'?(v>0?'+':'−')+Math.abs(v).toFixed(1):v.toFixed(1)+' h';
    return `<div class="wk-c"><b>${esc(x.h)}</b><div class="wk-2"><small>${esc(x.yes)}</small><i><u style="width:${pct(Math.abs(x.a),mx)}%"></u></i><em>${u(x.a)}</em></div><div class="wk-2 no"><small>${esc(x.no)}</small><i><u style="width:${pct(Math.abs(x.b),mx)}%"></u></i><em>${u(x.b)}</em></div><p>${esc(x.t)}</p></div>`};
  const days=o?`<div class="wk-c"><b>${o.weak?o.weak.name+' is the day that slips':'Every weekday holds up'}</b><div class="wk-d" role="img" aria-label="Lit days by weekday">${o.days.map(x=>`<div class="${o.weak&&o.weak.i===x.i?'wk':''}"><span><u style="height:${Math.round((x.n?x.lit/x.n:0)*100)}%"></u></span><small>${DL[x.i]}</small></div>`).join('')}</div>${o.weak?`<p>Lit ${o.weak.lit} of ${o.weak.n}. All days together: ${Math.round(o.base*100)}%.</p>`:''}</div>`:'';
  if(!w.length&&!days)return '<div class="tr-e"><b>Needs three weeks of days</b><span>Then it shows which habits pull the others along.</span></div>';
  return `<div class="wk">${w.map(two).join('')}${days}</div>`;
}
function renderTrends(){
  const v=U.sh.v;
  U.openSheet('Trends',`<div class="trn"><div class="tr-s" role="tablist"><button role="tab" data-a="trv:n" aria-selected="${v==='n'}">Numbers</button><button role="tab" data-a="trv:w" aria-selected="${v==='w'}">What works</button></div>${v==='w'?worksHtml():numbersHtml()}</div>`,v==='n'&&act(U.sh.m)||'<button class="btn ghost" data-a="close">Close</button>',{full:true});
}
/* the one thing to do about it, as the button of the page */
const act=id=>{const v=E.verdict(id);return v&&v.act?`<div class="va"><span>${esc(v.act.t)}</span><button class="btn" data-a="${v.act.a}">${esc(v.act.l)}</button></div>`:''};
A.trends=function(m){
  F.play('nav');const id=E.METRICS[m]||m==='training'?m:(E.trendOf('recovery',28).n>=8?'recovery':'steps');
  U.sh={type:'trends',m:id,v:m==='works'?'w':'n'};renderTrends();
};
A.trm=function(m){if(!E.METRICS[m]&&m!=='training')return;U.sh.m=m;F.play('tick',110);U.keepScroll(renderTrends)};
A.trv=function(v){U.sh.v=v==='w'?'w':'n';F.play('tick',90);renderTrends()};
/* touch the chart: the line under it says which day and how much */
function scrub(e){
  const svg=$('#trc');if(!svg||!U.sh||U.sh.type!=='trends')return;
  const T=E.trendOf(U.sh.m,28),r=svg.getBoundingClientRect(),i=Math.max(0,Math.min(T.pts.length-1,Math.floor((e.clientX-r.left)/r.width*T.pts.length))),p=T.pts[i],l=$('#trl'),x=(i+.5)*340/T.pts.length;
  l.removeAttribute('hidden');l.setAttribute('x1',x);l.setAttribute('x2',x);
  const box=$('#tri');if(box&&U.sh.pt!==i){U.sh.pt=i;box.innerHTML=`<span><b>${E.DOW_NAMES[p.dow].slice(0,3)} ${dshort(p.k)}</b></span><span>${p.v==null?'nothing logged':val(T.m,p.v)}</span>`;F.vib(4)}
}
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('#trc'))scrub(e)});
document.addEventListener('pointermove',e=>{if(e.target.closest&&e.target.closest('#trc')&&(e.pressure>0||e.pointerType==='mouse'))scrub(e)});

/* one finding a day on the Journey, on phones with room for it */
U.insightCard=function(){
  const w=E.works();if(!w.length)return '';
  const x=w[E.dayNum(E.dkey())%w.length];
  return `<button class="jn-ins rise" style="--i:4" data-a="trends:works"><span class="jk">WHAT WORKS FOR YOU</span><b>${esc(x.h)}</b><p>${esc(x.t)}</p></button>`;
};

/* ======================== Muscles ======================== */
/* half a body each; the other half is the mirror */
const FRONT={delts:'M33 36C26 36 22 43 23 51 28 50 33 46 34 40Z',chest:'M49 39C41 36 35 38 34 45 34 53 43 57 49 53Z',bi:'M23 53C20 59 20 67 23 71 27 69 30 61 30 53Z',fore:'M21 73C17 81 16 91 18 98 22 96 26 86 26 74Z',
  core:'M43 58H49V66H42.500ZM42.500 68H49V76H42.500ZM42.500 78H49V89C46 88 43.500 84 42.500 78ZM35 56C36 68 37 78 41 86L41 59Z',quads:'M36.500 95C32 108 33 127 38 139 44 135 48 115 48.500 99Z',calves:'M37 147C34 157 36 169 39 178 43 169 45 157 44 147Z'};
const BACK={rear:'M33 36C26 36 22 43 23 51 28 50 33 46 34 40Z',lats:'M49 29C45 33 39 35 36 37 40 43 45 50 49 57ZM35 46C34 57 38 69 46 74L48.500 60C45 52 40 47 35 46Z',tri:'M23 53C19 59 19 67 23 72 28 70 31 61 30 53Z',fore:'M21 74C17 81 16 91 18 98 22 96 26 86 26 75Z',
  low:'M48.500 77L41 73C40 80 41 86 43 89L49 89Z',glutes:'M49 91C41 89 35 94 36 102 38 109 46 109 49 105Z',hams:'M37 111C35 123 36 135 39 141 45 135 48 121 48 111Z',calves:'M37 147C32 155 34 167 39 176 45 167 47 155 45 147Z'};
/* the outline of half a body, from the crown down the arm and the leg and back up the middle */
const OUT=[[50,3],[43.5,5.5],[42,13],[44.500,21],[45.500,27],[38,31.500],[28,34.500],[21.500,42],[20.500,54],[18,65],[16.500,78],[14.500,91],[14.500,103],[18,109],[21.500,103],[24,91],[28.500,77],[31.500,64],[33.500,58],[34.500,72],[33,88],[31,104],[32,122],[34.500,138],[33,154],[34.500,170],[37,183],[34.500,189],[39.500,192],[45,190],[44.500,180],[46.500,166],[46.500,149],[48,132],[49.500,114],[50,103]];
const BODY=(p=>{let d='M'+p[0].join(' ');for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c,t=.17;d+='C'+[b[0]+(c[0]-a[0])*t,b[1]+(c[1]-a[1])*t,c[0]-(e[0]-b[0])*t,c[1]-(e[1]-b[1])*t,c[0],c[1]].map(x=>x.toFixed(1)).join(' ')}return d+'Z'})(OUT);
const state=x=>x.v<=.22?'f':x.v<=.55?'m':'h';
const half=(map,M)=>Object.keys(map).map(k=>`<path class="mu ${state(M[k])}" d="${map[k]}"/>`).join('');
const figure=(map,M,t)=>`<figure><svg viewBox="10 0 80 194" aria-hidden="true"><g><path class="mb" d="${BODY}"/>${half(map,M)}</g><g transform="translate(100 0) scale(-1 1)"><path class="mb" d="${BODY}"/>${half(map,M)}</g></svg><figcaption>${t}</figcaption></figure>`;
U.muscleLine=function(sess){
  const f=E.sessionFresh(sess);if(!f)return '';
  if(f.ready)return 'Every '+sess.toLowerCase()+' muscle is fresh';
  const fresh=f.main.length-f.tired.length;
  const w=/^[A-Z]/.test(f.when)?'on '+f.when:f.when;
  return fresh?fresh+' of '+f.main.length+' muscles fresh, the rest '+w:'Still working off the last one, fresh '+w;
};
A.muscles=function(){
  F.play('nav');U.sh={type:'muscles'};
  const M=E.muscles(),d=E.day(),L=E.checkedIn&&E.checkedIn(d.reh)?E.light(d.reh):null,by={};
  Object.keys(E.MUSCLES).filter(m=>m!=='low').forEach(m=>{const w=M[m].fresh?'now':E.whenIn(M[m].hours);(by[w]=by[w]||{h:M[m].hours,l:[]}).l.push(E.MUSCLES[m])});
  const rows=Object.keys(by).sort((a,b)=>by[a].h-by[b].h).map(w=>{const s=w==='now'?'f':by[w].h>26?'h':'m';return `<div class="mu-r"><i class="${s}"></i><b>${w==='now'?'Fresh now':w.charAt(0).toUpperCase()+w.slice(1)}</b><span>${esc(by[w].l.join(', '))}</span></div>`}).join('');
  const next=d.workout==='done'||E.planFor()==='Rest'&&!d.sess?E.planFor(E.addDays(E.dkey(),1)):d.sess||E.planFor();
  U.openSheet('Muscles',`<div class="mu-w">${L==='red'||L==='amber'?`<div class="mu-p ${L}">${L==='red'?'Pain check is red. Rehab only today, whatever the map says.':'Pain check is amber. Keep it light, whatever the map says.'}</div>`:''}
    <div class="mu-f" role="img" aria-label="Which muscles are fresh and which are still working off the last sessions">${figure(FRONT,M,'Front')}${figure(BACK,M,'Back')}</div>
    <div class="mu-l"><span><i class="f"></i>Fresh</span><span><i class="m"></i>Coming back</span><span><i class="h"></i>Worked hard</span></div>
    ${rows}${next!=='Rest'?`<div class="mu-n">${next}: ${esc(U.muscleLine(next).replace(/^./,c=>c.toLowerCase()))}.</div>`:''}</div>`,'<button class="btn ghost" data-a="close">Close</button>');
};
})();
