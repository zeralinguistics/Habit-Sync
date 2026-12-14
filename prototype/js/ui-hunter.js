/* ui-hunter.js: the Hunter tab of version 0.9. One screen that answers "what is my hunter, and what grows it":
   name and title, the rank badge, the hunter, the level and the rank ladder, the four stats on one scale (each says what feeds it and lights up
   when today fed it), the closest unlock with its bar, and two doors: the gear and the realms. Nothing to scroll.
   Loads after ui-armory.js and takes over the armory view; the gear and realm lists live in sheets. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,IC=U.IC,$=U.$,A=U.act;
let gslot='hood';

function badge(r){
  return `<svg viewBox="0 0 48 54" aria-hidden="true"><path d="M24 2l20 11.5v27L24 52 4 40.5v-27z" fill="rgba(var(--acr),.18)" stroke="var(--glow)" stroke-width="2"/>
    <text x="24" y="35" text-anchor="middle" font-size="22" font-weight="800" fill="#fff" style="font-family:var(--display)">${r}</text></svg>`;
}
function itemThumb(it,eq){return it.slot==='title'?'<div class="ttl sm">« '+esc(it.name)+' »</div>':HS.avatar.thumb(it,eq)}

U.views.armory=function(){
  const S=E.S(),cfg=E.cfg(),L=E.lv(),R=E.rankInfo(),eq=S.equip,fat=E.fatigued();
  const title=(HS.ITEM_BY_ID[eq.title]||{}).name||'Rookie Hunter';
  const st=E.statsNorm(),fed=E.statToday(),top=Math.max.apply(null,st.map(x=>x.lv));
  const nu=E.nextUnlock(),owned=HS.ITEMS.filter(i=>S.owned[i.id]).length,realm=E.realm(),fresh=S.newItems.length;
  const lvLine=L.locked?'Level locked · train to unlock it':fmt(Math.max(0,L.need-L.have))+' XP to level '+(L.L+1);
  const rankLine=R.next?(R.levelsLeft<=0?'Rank '+R.next+' is next':'Rank '+R.next+' at level '+R.nextLevel):'Top rank';
  $('#screen').innerHTML=`<section class="hn${fat?' fat':''}">
    <header class="hn-top rise" style="--i:0"><div class="hn-id"><h1>${esc(cfg.name||'PLAYER')}</h1><small>« ${esc(title)} »</small></div>
      <div class="hn-rk" role="img" aria-label="Rank ${R.rank}">${badge(R.rank)}</div></header>
    <div class="hn-hero rise" style="--i:1">${HS.avatar.svg(eq,{mood:E.mood()})}</div>
    <div class="hn-lv rise" style="--i:2"><div class="hn-lh"><b>Level ${L.L}</b><span class="${L.locked?'lk':''}">${esc(lvLine)}</span></div>
      <div class="hn-bar${L.locked?' lk':''}"><i style="width:${Math.round((L.locked?1:L.pct)*100)}%"></i></div>
      <div class="hn-ladder" aria-label="${esc(rankLine)}">${R.ranks.map((r,i)=>`<span class="${i<R.idx?'got':i===R.idx?'now':''}">${r}</span>`).join('')}<em>${esc(rankLine)}</em></div></div>
    <div class="hn-stats rise" style="--i:3">${st.map(x=>`<button class="hn-st${fed[x.k].fed?' fed':''}" data-a="hstat:${x.k}" aria-label="${esc(x.name)} level ${x.lv}${fed[x.k].fed?', fed today':''}">
        <span class="hn-sh"><b>${esc(x.name)}</b><em>${x.lv}</em></span><span class="hn-sb"><i style="width:${Math.max(4,Math.round((top?x.lv+x.pct:x.pct)/Math.max(1,top+1)*100))}%"></i></span>
        <small><i class="hn-dot"></i>${esc(x.how)}</small></button>`).join('')}</div>
    ${nu?`<button class="hn-next rise" style="--i:4" data-a="gear:${nu.it.slot}"><span class="hn-np">${itemThumb(nu.it,eq)}</span>
      <span class="hn-nm"><small>NEXT UNLOCK</small><b>${esc(nu.it.name)}</b><span class="hn-bar"><i style="width:${Math.round(nu.p.pct*100)}%"></i></span><em>${esc(nu.p.text)} · ${nu.p.have} / ${nu.p.need}</em></span></button>`:''}
    <div class="hn-doors rise" style="--i:5"><button data-a="gear"><b>Gear</b><span>${owned} / ${HS.ITEMS.length}</span>${fresh?'<i class="hn-new"></i>':''}<i class="chev">${IC.chev}</i></button>
      <button data-a="realms"><b>Realm</b><span>${esc(realm.name)}</span><i class="chev">${IC.chev}</i></button></div>
  </section>`;
};
A.hstat=function(k){
  const x=E.statsNorm().find(s=>s.k===k),f=E.statToday()[k];if(!x)return;
  F.play('tick',110);F.vib(5);
  U.sys(x.name+' grows from '+x.how.toLowerCase()+'. '+f.next+'.',f.fed?'good':'');
};

/* ---------------- gear: every piece, by slot ---------------- */
function gearCard(it,S,c,fresh){
  const own=!!S.owned[it.id],worn=S.equip[it.slot]===it.id,p=E.reqProgress(it,c);
  return `<button class="ic ${worn?'eq':own?'own':'lock'}${fresh?' new':''}" data-a="gitem:${it.id}" aria-label="${esc(it.name)}, ${worn?'worn':own?'owned':'locked. '+esc(p.text)}">
    <div class="ip">${itemThumb(it,S.equip)}${own?'':'<span class="lk">'+IC.lock+'</span>'}${fresh?'<span class="nw">NEW</span>':''}${worn?'<span class="wr">'+IC.check+'</span>':''}</div>
    <b>${esc(it.name)}</b><small>${esc(worn?'WEARING':own?'TAP TO WEAR':p.text)}</small>
    ${own?'':'<div class="xp"><i style="width:'+Math.round(p.pct*100)+'%"></i></div><span class="pp">'+p.have+' / '+p.need+'</span>'}</button>`;
}
function renderGear(){
  const S=E.S(),c=E.counters(),fresh=(U.sh&&U.sh.fresh)||[];
  const items=HS.ITEMS.filter(i=>i.slot===gslot);
  U.openSheet('Gear',`<div class="slots" role="tablist" aria-label="Gear slots">${HS.SLOTS.map(s=>{
      const n=HS.ITEMS.filter(i=>i.slot===s[0]),o=n.filter(i=>S.owned[i.id]).length,nf=n.some(i=>fresh.indexOf(i.id)>=0);
      return `<button role="tab" data-a="gslot:${s[0]}" aria-selected="${gslot===s[0]}">${s[1]}<small>${o}/${n.length}</small>${nf?'<i class="sdot"></i>':''}</button>`}).join('')}</div>
    <div class="items">${items.map(it=>gearCard(it,S,c,fresh.indexOf(it.id)>=0)).join('')}</div>`,
    '<button class="btn ghost" data-a="close">Done</button>',{full:true});
}
U.gearSheet=function(slot){
  const S=E.S(),fresh=S.newItems.slice();
  if(slot&&HS.SLOTS.some(s=>s[0]===slot))gslot=slot;
  else if(fresh.length){const it=HS.ITEM_BY_ID[fresh[0]];if(it)gslot=it.slot}
  U.sh={type:'gear',fresh:fresh};renderGear();
  if(fresh.length){S.newItems=[];E.persist()}
};
A.gear=function(v){F.play('nav');U.gearSheet(v)};
A.gslot=function(v){gslot=v;F.play('pick');F.vib(6);U.keepScroll(renderGear)};
A.gitem=function(v){
  const it=HS.ITEM_BY_ID[v],S=E.S();if(!it)return;
  if(S.owned[v]){
    if(S.equip[it.slot]===v){F.play('tap');return}
    E.equip(v);U.keepScroll(renderGear);
    const card=document.querySelector('[data-a="gitem:'+v+'"]');if(card)F.burstAt(card,18);
  }else{
    const p=E.reqProgress(it,E.counters());
    F.play('shake');F.vib([20,40,20]);
    U.sys(p.text+' ('+p.have+' / '+p.need+') to unlock '+it.name+'.','');
  }
};

/* ---------------- realms: the look of the whole app ---------------- */
A.realms=function(){
  const S=E.S();U.sh={type:'realms'};F.play('nav');
  U.openSheet('Realms',`<div class="realms">${HS.REALMS.map((r,i)=>{
      const open=i+1<=E.realmsOpen(),cur=S.realm===r.id,bk=E.bossKgs()[i-1],th=F.THEMES[r.theme];
      return `<button class="rchip${cur?' cur':''}${open?'':' lock'}" data-a="realmPick:${r.id}" style="--c:${th.glow};--c2:${th.acc}" aria-label="${esc(r.name)}, ${open?(cur?'current':'unlocked'):'locked'}">
        <i></i><b>${esc(r.name)}</b><small>${cur?'CURRENT':open?'TAP TO ENTER':(bk?'Clear '+bk+' kg':'Locked')}</small></button>`}).join('')}</div>`,
    '<button class="btn ghost" data-a="close">Done</button>');
};
A.realmPick=function(v){
  const i=HS.REALMS.findIndex(r=>r.id===v);if(i<0)return;
  if(i+1<=E.realmsOpen()&&E.S().realm!==v)U.closeSheetQuiet();
  A.realm(v);
};
})();
