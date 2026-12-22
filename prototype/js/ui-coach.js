/* ui-coach.js: the insights on screen. A deck of up to seven cards that swipes sideways: one sentence, one thing to do, one picture that draws itself, one button.
   The cards come ranked from engine-coach.js; opening one marks it as seen, so tomorrow starts with something else. Loads after ui-ahead.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act;
const KIND={protein:['Protein','#ff8fb1'],food:['Food','#ffb86b'],water:['Water','#4fb4ff'],sleep:['Sleep','#b48cff'],move:['Movement','#35e0ff'],train:['Training','#ff9a7a'],scale:['Scale','#8ec5ff'],streak:['Rhythm','#ffd58a'],body:['Body','#5fe3c0'],health:['Health','#9be27a']};
const num=(v,u)=>v==null?'':Math.abs(v)>=1000?fmt(Math.round(v)):String(v);
const lab=(b,u)=>b.t!=null&&b.t!==''?b.t:num(b.v,u)+(u==='%'?'%':'');

/* ---------------- the pictures ---------------- */
const V={
  /* upright bars: the ones that matter carry colour and a number, the rest stay quiet; a dashed line is the target */
  bars(o){
    if(o.diff){const mx=Math.max.apply(null,o.bars.map(b=>Math.abs(b.v)))||1;
      return `<div class="vz-b df">${o.bars.map((b,i)=>`<div class="${b.on?'on':''}" style="--i:${i}"><span><u class="${b.v<0?'dn':''}" style="height:${(Math.abs(b.v)/mx*50).toFixed(1)}%"></u></span><em>${b.on?esc(lab(b,o.unit)):''}</em><small>${esc(b.l)}</small></div>`).join('')}</div>`}
    const mx=o.max||Math.max.apply(null,o.bars.map(b=>b.v||0).concat([o.goal||0]))*1.02||1;
    return `<div class="vz-b${o.dense?' dn':''}">${o.goal?`<s style="--g:${(o.goal/mx).toFixed(3)}"><i>${o.goal}${o.unit==='%'?'%':' '+esc(o.unit||'')}</i></s>`:''}${o.bars.map((b,i)=>`<div class="${b.on?'on':''}" style="--i:${i}"><span><u style="height:${Math.max(1.5,(b.v||0)/mx*100).toFixed(1)}%"><em>${b.on&&!o.dense||o.bars.length<=4?esc(lab(b,o.unit)):''}</em></u></span><small>${esc(b.l)}</small></div>`).join('')}</div>`;
  },
  rows(o){
    const mx=o.max||Math.max.apply(null,o.rows.map(r=>r.v))||1;
    return `<div class="vz-r">${o.note?`<p>${esc(o.note)}</p>`:''}${o.rows.map((r,i)=>`<div class="${r.on?'on':''}" style="--i:${i}"><span>${esc(r.l)}</span><b>${r.n?'<i>'+esc(r.n)+'</i> ':''}${esc(lab(r,o.unit))}</b><u><i style="width:${Math.max(1.5,Math.min(100,r.v/mx*100)).toFixed(1)}%"></i></u></div>`).join('')}</div>`;
  },
  pair(o){
    const mx=Math.max(Math.abs(o.a.v),Math.abs(o.b.v))||1,r=(x,c)=>`<div class="${c}"><b>${esc(x.t!=null?x.t:num(x.v))}</b><u><i style="width:${Math.max(2,Math.abs(x.v)/mx*100).toFixed(1)}%"></i></u><span>${esc(x.l)}</span></div>`;
    return `<div class="vz-p">${r(o.a,'on')}${r(o.b,'')}</div>`;
  },
  days(o){
    const D='MTWTFSS';return `<div class="vz-d">${o.days.map((d,i)=>`<i class="${d.s}" style="--i:${i}">${D[d.dow]}</i>`).join('')}</div><div class="vz-k">${o.key.map(k=>`<span><i class="${k[0]}"></i>${esc(k[1])}</span>`).join('')}</div>`;
  },
  grid(o){return `<div class="vz-g" style="--n:${o.cols.length}">${o.rows.map((r,j)=>`<div><span>${esc(r.l)}</span>${r.v.map((x,i)=>`<i class="${x?'in':'no'}" style="--i:${i+j*2}"></i>`).join('')}</div>`).join('')}<div class="c"><span></span>${o.cols.map(c=>`<em>${c}</em>`).join('')}</div></div>`},
  strip(o){
    const pad=o.days.length?o.days[0].dow:0,D='MTWTFSS';
    return `<div class="vz-s"><div class="h">${D.split('').map(x=>`<em>${x}</em>`).join('')}</div><div>${Array(pad).fill('<b></b>').join('')}${o.days.map((d,i)=>`<i class="${d.on?'on':d.off?'off':''}" style="--i:${i}">${esc(d.s)}</i>`).join('')}</div></div>`;
  },
  ring(o){
    return `<div class="vz-o"><svg viewBox="0 0 160 160" aria-hidden="true"><circle class="t" cx="80" cy="80" r="68"/><circle class="a" cx="80" cy="80" r="68" pathLength="100" transform="rotate(-90 80 80)" style="--v:${(Math.max(0,Math.min(1,o.v))*100).toFixed(1)}"/></svg><div><b>${esc(o.big)}${o.unit?'<i>'+esc(o.unit)+'</i>':''}</b><small>${esc(o.small||'')}</small></div></div>`;
  },
  fig(o){return `<div class="vz-f">${o.figs.map(f=>'<div>'+HS.figSvg(f,'mini')+'</div>').join('')}</div>`},
  /* a line that draws itself: single mornings as dots, the course ahead dotted */
  line(o){
    const W=330,H=178,L=6,R=44,T=16,B=24,ys=o.pts.concat((o.raw||[]).filter(x=>x!=null),o.next?[o.next.kg]:[]),pad=o.tight?.25:0;
    let lo=o.min!=null?o.min:Math.min.apply(null,ys)-pad,hi=o.max!=null?o.max:Math.max.apply(null,ys)+pad;if(hi-lo<.01)hi=lo+1;if(o.min==null&&!o.tight){const m=(hi-lo)*.12;lo-=m;hi+=m}
    const n=o.pts.length,tot=n-1+(o.next?Math.min(o.next.days,Math.round(n*.45)):0),X=i=>L+(W-L-R)*i/Math.max(1,tot),Y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo)),f=x=>x.toFixed(1);
    let d='';o.pts.forEach((v,i)=>{d+=(i?'L':'M')+f(X(i))+' '+f(Y(v))});
    const e=o.pts[n-1],s=o.pts[0],dt=k=>{const p=k.split('-').map(Number);return p[2]+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][p[1]-1]},r1=v=>Math.round(v*10)/10;
    const nx=o.next?`<path class="nx" d="M${f(X(n-1))} ${f(Y(e))}L${f(X(tot))} ${f(Y(o.next.kg))}"/><circle class="ng" cx="${f(X(tot))}" cy="${f(Y(o.next.kg))}" r="4"/><text x="${f(X(tot)+8)}" y="${f(Y(o.next.kg)+4)}" class="v">${o.next.kg}</text>`:'';
    return `<svg class="vz-l" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="fl" d="${d}L${f(X(n-1))} ${H-B}L${f(X(0))} ${H-B}Z"/>${(o.raw||[]).map((v,i)=>v==null?'':`<circle class="r" cx="${f(X(i))}" cy="${f(Y(v))}" r="2"/>`).join('')}<path class="ln" pathLength="100" d="${d}"/>${nx}<circle class="e" cx="${f(X(n-1))}" cy="${f(Y(e))}" r="5"/>
      <text x="${f(X(0))}" y="${f(Math.max(11,Y(s)-9))}" class="v s">${r1(s)}</text>${o.next?`<text x="${f(X(n-1))}" y="${f(Math.max(11,Y(e)-12))}" class="v" text-anchor="middle">${r1(e)}</text>`:`<text x="${f(X(n-1)+10)}" y="${f(Y(e)+4)}" class="v">${r1(e)}</text>`}
      <text x="${f(X(0))}" y="${H-6}" class="d">${dt(o.l[0])}</text><text x="${f(X(n-1))}" y="${H-6}" class="d" text-anchor="${o.next?'middle':'end'}">${o.next?'today':dt(o.l[1])}</text></svg>`;
  }
};
/* the same picture in words, for a screen reader */
function says(o){
  if(o.bars)return o.bars.map(b=>(b.l?b.l+' ':'')+lab(b,o.unit)).join(', ')+' '+(o.unit||'');
  if(o.rows&&o.type==='rows')return o.rows.map(r=>r.l+' '+lab(r,o.unit)).join(', ')+' '+(o.unit||'');
  if(o.a)return o.a.l+' '+(o.a.t||o.a.v)+', '+o.b.l+' '+(o.b.t||o.b.v);
  if(o.type==='ring')return o.big+(o.unit||'')+' '+(o.small||'');
  if(o.type==='line')return 'From '+Math.round(o.pts[0]*10)/10+' to '+Math.round(o.pts[o.pts.length-1]*10)/10+' '+(o.unit||'');
  return '';
}
U.viz=function(o){const f=V[o.type];return f?`<div class="vz" role="img" aria-label="${esc(says(o))}">${f(o)}</div>`:''};

/* ---------------- the deck ---------------- */
const MAX=7;
let cards=[],at=0,io=null;
function card(c,i){
  const k=KIND[c.k]||KIND.streak;
  return `<section class="dk-c" data-i="${i}" style="--c:${k[1]}" aria-label="${i+1} of ${cards.length}"><div class="dk-k"><i></i>${k[0]}</div><h2>${esc(c.t)}</h2><p>${esc(c.s)}</p>${U.viz(c.viz)}<div class="dk-b"><button class="btn" data-a="coachGo:${i}">${esc(c.act.l)}</button><button class="dk-x" data-a="coachOff:${i}">Show less of this</button></div></section>`;
}
A.coach=function(id){
  F.play('nav');F.vib(6);const l=E.insights();
  if(id){const i=l.findIndex(c=>c.id===id);if(i>0)l.unshift(l.splice(i,1)[0])}
  cards=l.slice(0,MAX);at=0;U.sh={type:'coach'};
  if(!cards.length){U.openSheet('Insights','<div class="dk-e"><b>They grow with your log</b><p>After about ten logged days this opens with what your own days show.</p></div>','<button class="btn ghost" data-a="close">Close</button>');return}
  U.openSheet('Insights',`<div class="dk" id="dk">${cards.map(card).join('')}</div>`,'',{full:true});
  $('#sheet').classList.add('deck');
  const sg=document.createElement('div');sg.className='shx dk-s';sg.id='dkS';sg.innerHTML=cards.map(()=>'<i></i>').join('');$('#sheet .shh').insertBefore(sg,$('#sheet .shh .x'));
  watch();show(0);
};
/* the card in the middle is the one that counts: it draws its picture and is marked as seen */
function show(i){
  at=i;const s=$('#dkS');if(s)s.querySelectorAll('i').forEach((x,j)=>{x.className=j<i?'d':j===i?'n':''});
  const el=document.querySelector('.dk-c[data-i="'+i+'"]');if(!el)return;
  if(!el.classList.contains('on')){el.classList.add('on');setTimeout(()=>{if(U.sh&&U.sh.type==='coach'&&cards[i])E.insightSeen(cards[i].id)},350)}
}
function watch(){
  if(io)io.disconnect();const dk=$('#dk');
  io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>=.6){const i=+e.target.dataset.i;if(i!==at){F.vib(5);show(i)}}}),{root:dk,threshold:[.6]});
  dk.querySelectorAll('.dk-c').forEach(c=>io.observe(c));
}
A.coachGo=function(i){
  const c=cards[+i];if(!c)return;const p=c.act.a,j=p.indexOf(':'),k=j<0?p:p.slice(0,j),v=j<0?'':p.slice(j+1);
  F.play('tap');
  if(k==='tab'){U.closeSheetQuiet();U.sheetShutAt=0;A.tab(v);return}
  if(k==='water'){A.water();return}
  if(A[k])A[k](v);
};
A.coachOff=function(i){
  const c=cards[+i];if(!c)return;E.insightOff(c.id);F.play('tick',80);
  const keep=cards.filter(x=>x!==c);
  U.undoToast('You will see less of this',()=>{E.insightOff(c.id,false);if(U.sh&&U.sh.type==='coach')A.coach(c.id)});
  if(!keep.length){U.closeSheet();return}
  A.coach((cards[+i+1]||cards[+i-1]).id);
};
A.addFood=function(){U.plateSheet(U.mealOpen())};
document.addEventListener('keydown',e=>{if(!U.sh||U.sh.type!=='coach'||(e.key!=='ArrowRight'&&e.key!=='ArrowLeft'))return;const dk=$('#dk');if(dk)dk.scrollBy({left:(e.key==='ArrowRight'?1:-1)*dk.clientWidth,behavior:'smooth'})});
})();
