/* ui-hunter.js: the Hunter screen. Since version 0.15 it has no tab: a tap on the hunter on Today opens it (also Settings, More). One screen with a job: change what the hunter wears and see what to chase.
   Name, title and rank badge, the hunter, the level bar, the LOADOUT (one small picture per slot, tap one to change it, the realm sits on the
   same line), the four stats on one scale in a single row (the weakest one is named with what grows it), and the two closest unlocks.
   No rank ladder and no stat cards. Nothing to scroll.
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
/* the loadout tiles crop to the part of the hunter the slot changes, so the six pictures do not look alike */
const CROP={body:'14 36 132 120',weapon:'66 -16 118 132',aura:'-8 104 176 124',pet:'-34 112 112 116'};
function slotThumb(it,eq){return it.slot==='title'?'<div class="ttl">« »</div>':HS.avatar.thumb(it,eq,CROP[it.slot])}

U.views.armory=function(){
  const S=E.S(),cfg=E.cfg(),L=E.lv(),R=E.rankInfo(),eq=S.equip,fat=E.fatigued();
  const title=(HS.ITEM_BY_ID[eq.title]||{}).name||'Rookie Hunter';
  const st=E.statsNorm(),fed=E.statToday(),weak=E.weakStat(),chase=E.nextUnlocks(2);
  const owned=HS.ITEMS.filter(i=>S.owned[i.id]).length,realm=E.realm(),fresh=S.newItems,q=E.quoteToday();
  const lvLine=L.locked?'Level locked · train to unlock it':fmt(Math.max(0,L.need-L.have))+' XP to level '+(L.L+1);
  const rankLine='Rank '+R.rank+(R.next?' · '+R.next+' at level '+R.nextLevel:' · top rank');
  const slot=s=>{
    const it=HS.ITEM_BY_ID[eq[s[0]]],isNew=fresh.some(id=>(HS.ITEM_BY_ID[id]||{}).slot===s[0]);
    return `<button class="hn-sl" data-a="gear:${s[0]}" aria-label="${esc(s[1])}: ${esc(it?it.name:'empty')}. Tap to change."><span class="hn-sp">${it?slotThumb(it,eq):''}${isNew?'<i class="hn-new"></i>':''}</span><small>${esc(s[1]==='Companion'?'Pet':s[1])}</small></button>`;
  };
  U.paint(`<section class="hn${fat?' fat':''}">
    <header class="hn-top rise" style="--i:0"><button class="st-back" data-a="tab:home" aria-label="Back to Today">${IC.chev}</button><div class="hn-id"><h1>${esc(cfg.name||'PLAYER')}</h1><small>« ${esc(title)} »</small></div>
      <div class="hn-rk" role="img" aria-label="Rank ${R.rank}">${badge(R.rank)}</div></header>
    <button class="hn-hero rise" style="--i:1" data-a="quote" data-key="${esc(JSON.stringify([eq.aura,S.realm,q.id]))}" aria-label="Quote of the day: ${esc(q.t)} ${esc(q.by)}">${HS.knight.html('page')}<span class="hn-q"><q>${esc(q.t)}</q><small>${esc(q.by)}</small></span></button>
    <div class="hn-lv rise" style="--i:2"><div class="hn-lh"><b>Level ${L.L}</b><span class="${L.locked?'lk':''}">${esc(lvLine)}</span></div>
      <div class="hn-bar${L.locked?' lk':''}"><i style="width:${Math.round((L.locked?1:L.pct)*100)}%"></i></div>
      <div class="hn-rl">${esc(rankLine)}</div></div>
    <div class="hn-ld rise" style="--i:3"><div class="hn-lt"><b>Loadout <em>${owned} / ${HS.ITEMS.length}</em></b><button data-a="realms">${esc(realm.name)}<i class="chev">${IC.chev}</i></button></div>
      <div class="hn-slots">${HS.SLOTS.map(slot).join('')}</div></div>
    <div class="hn-sts rise" style="--i:4"><div class="hn-row">${st.map(x=>`<button class="hn-st${fed[x.k].fed?' fed':''}${x.k===weak.k?' weak':''}" data-a="hstat:${x.k}" aria-label="${esc(x.name)} level ${x.lv}${fed[x.k].fed?', fed today':''}">
        <b>${esc(x.name)}</b><em>${x.lv}</em><i class="hn-sb"><i style="width:${Math.round(Math.max(.06,x.pct)*100)}%"></i></i></button>`).join('')}</div>
      <p class="hn-wk">Grow <b>${esc(weak.name)}</b> next: ${esc((E.STAT_INFO[weak.k]||{}).short||weak.how.toLowerCase())}.</p></div>
    ${chase.length?`<div class="hn-ch rise" style="--i:5"><div class="hn-lt"><b>Next unlocks</b></div>${chase.map(c=>`<button class="hn-nx" data-a="gear:${c.it.slot}" aria-label="${esc(c.it.name)}: ${esc(c.p.text)}, ${c.p.have} of ${c.p.need}"><span class="hn-np">${slotThumb(c.it,eq)}</span>
      <span class="hn-nm"><b>${esc(c.it.name)}</b><em>${esc(c.p.text)}</em></span><span class="hn-pc"><b>${Math.round(c.p.pct*100)}%</b><small>${c.p.have} of ${c.p.need}</small></span><i class="hn-hl"><u style="width:${Math.round(c.p.pct*100)}%"></u></i></button>`).join('')}</div>`:''}
  </section>`);
  HS.knight.mount();
};
/* the four stats, said plainly: what each one is, how far along it is, and what would feed it today */
U.statSheet=function(sel){
  const st=E.statsNorm(),fed=E.statToday(),I=E.STAT_INFO;
  U.sh={type:'stats',k:sel};
  U.openSheet('Your four stats',`<div class="sx">${st.map(x=>{
      const f=fed[x.k],inf=I[x.k]||{};
      return `<div class="sx-r${x.k===sel?' on':''}${f.fed?' fed':''}"><div class="sx-h"><b>${esc(x.name)}</b><span>${f.fed?'Fed today':'Level '+x.lv}</span>${f.fed?'<em>Level '+x.lv+'</em>':''}</div>
        <div class="hn-bar"><i style="width:${Math.round(Math.max(.05,x.pct)*100)}%"></i></div>
        <p>${esc(inf.what||'')}</p><p class="sx-t"><b>Today</b>${esc(f.next)}</p></div>`}).join('')}</div>`,
    '<button class="btn ghost" data-a="close">Done</button>',{full:true});
};
A.hstat=function(k){F.play('nav');F.vib(5);U.statSheet(k)};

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
