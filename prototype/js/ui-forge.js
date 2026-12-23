/* ui-forge.js: Settings. One plain list that fits the screen: your name line, then one row per topic, each opening a focused sheet. Also the data vault (backup,
   restore, storage) that keeps the app alive for years, "How it works", and the first-run welcome. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,cap=U.cap,IC=U.IC,$=U.$,A=U.act;
let rTab='Push';

const NUMF=[
  ['Profile and goals',[
    ['name','Name','text'],['startW','Starting weight (kg)','num',{step:.1,root:true}],['goalW','Goal weight (kg)','num',{step:.5}],['bossEvery','Boss gate every (kg)','num',{step:1}]]],
  ['Daily targets',[['kcal','Daily calories','num',{step:50}],['protein','Daily protein (g)','num',{step:5}],['water','Water target (ml)','num',{step:250}],['stepGoal','Step goal (0 = none yet)','num',{step:500}]]]
];
function fieldRow(f){
  const c=E.cfg(),S=E.S(),val=f[3]&&f[3].root?S[f[0]]:c[f[0]];
  return `<label class="fr"><span>${f[1]}</span><input ${f[2]==='num'?'type="number" inputmode="decimal" step="'+((f[3]&&f[3].step)||1)+'"':'type="text" maxlength="14"'} data-cfg="${f[0]}" ${f[3]&&f[3].root?'data-root="1"':''} value="${esc(val)}"></label>`;
}
const seg=(act,opts,cur)=>`<div class="seg2">${opts.map(o=>`<button data-a="${act}:${o[0]}" aria-pressed="${String(cur)===String(o[0])}">${o[1]}</button>`).join('')}</div>`;
function routineEditor(){
  const list=E.routine(rTab);
  return `<div class="tg">${['Push','Pull','Legs'].map(t=>`<button data-a="rtab:${t}" aria-pressed="${rTab===t}">${t}</button>`).join('')}</div>
   <div class="small">${list.length} exercises · ${list.reduce((a,x)=>a+x.sets,0)} sets</div>
   ${list.map((x,i)=>`<div class="rxr"><div class="rxn"><input data-rx="n" data-i="${i}" value="${esc(x.n)}" aria-label="Exercise name"><input data-rx="g" data-i="${i}" value="${esc(x.g)}" aria-label="Muscle group" class="sm"></div>
     <div class="rxc"><div class="mini"><button data-a="rxs:${i}:-1" aria-label="Fewer sets">−</button><b>${x.sets}</b><span>sets</span><button data-a="rxs:${i}:1" aria-label="More sets">+</button></div>
     <div class="mini"><button data-a="rxr:${i}:-1" aria-label="Fewer reps">−</button><b>${x.reps}</b><span>reps</span><button data-a="rxr:${i}:1" aria-label="More reps">+</button></div>
     <button class="capb" data-a="rxcap:${i}" aria-pressed="${!!x.cap}">cap ${HS.CAP_KG} kg</button><button class="del" data-a="rxdel:${i}" aria-label="Remove">×</button></div></div>`).join('')}
   <div class="rxadd"><input id="rxNew" placeholder="New exercise" aria-label="New exercise name"><input id="rxNewG" placeholder="Muscle" class="sm" aria-label="Muscle group"><button data-a="rxadd">Add</button></div>`;
}
function strictTxt(s){return s==='chill'?'Skipping a session costs 30 XP. No fatigue.':s==='hard'?'Skipping costs 100 XP, a strength point and fatigue.':'Skipping costs 60 XP and fatigue.'}
function roastTxt(r){return r==='off'?'No teasing. Only encouragement.':r==='savage'?'Savage: sharper lines when you skip.':'Playful: light teasing when you skip.'}

/* ---------------- data vault ---------------- */
const ago=t=>{if(!t)return'never';const n=E.daysBetween(E.dkey(new Date(t)),E.dkey());return n<=0?'today':n===1?'yesterday':n+' days ago'};
/* saving, said plainly: where the log is, that today's copy is there, one button for a copy that survives a lost phone, one to bring a copy back */
function vaultHtml(){
  const info=E.dataInfo(),P=HS.pwa||{},a=E.S().autoSave,V=HS.autosave,nat=!!(HS.native&&HS.native.native()),ok=!!V&&V.fresh(),old=nat&&V&&V.no;
  const line=(st,t,s,btn)=>`<div class="sv-r ${st}"><i>${st==='ok'?IC.check:''}</i><div><b>${t}</b><span>${s}</span></div>${btn||''}</div>`;
  const bk=info.lastBackup?ago(info.lastBackup):'never',due=E.backupDue();
  return `<div class="sv">
   ${line('ok','In the app',info.days+' days, saved the moment you tap')}
   ${nat&&!old?line(ok?'ok':a.on?'':'off','In your phone\u2019s files',a.on?(ok?ago(a.at).replace(/^./,c=>c.toUpperCase())+', '+V.where:'Every day by itself, '+(V?V.where:'')):'Off',`<button class="sv-sw" role="switch" data-a="autoSw" aria-checked="${a.on}" aria-label="Save a copy every day"><i></i></button>`):''}
   ${line(due?'due':info.lastBackup?'ok':'','Outside this phone',info.lastBackup?'Copied '+bk:'Not yet. This one survives a lost phone')}</div>
   <div class="stack2"><button class="btn good" data-a="bkSave">${nat?'Save to Drive or WhatsApp':'Save a backup file'}</button>
    <label class="btn ghost filebtn">Bring back a saved file<input type="file" accept=".json,application/json,text/plain" id="restoreFile" hidden></label>
    ${E.undoInfo()?'<button class="btn ghost" data-a="undo">Undo last reset or restore \u00B7 '+E.undoInfo().days+' days</button>':''}</div>
   <details class="sv-more"><summary>Other ways</summary><div class="stack2"><button class="btn ghost" data-a="bkCopy">Copy as text</button>
    <button class="btn ghost" data-a="bkPaste">Restore from pasted text</button>
    <button class="btn ghost" data-a="bkAuto">Restore yesterday\u2019s automatic copy</button>
    <button class="btn bad" data-a="reset" id="resetBtn">Reset everything</button></div></details>
   ${P.deferred?'<div class="stack2"><button class="btn vio" data-a="install">Install on this phone</button></div>':''}
   <div id="exWrap"></div>`;
}
A.autoSw=async function(){const a=E.S().autoSave;a.on=!a.on;E.persist();F.play('pick');refreshSet();if(a.on){await HS.autosave.run(true);if(U.sh&&U.sh.type==='set')refreshSet()}};
/* with a copy written to the phone every day, a copy elsewhere is asked for once a month */
E.backupDue=function(){const i=E.dataInfo(),n=HS.autosave&&HS.autosave.fresh()?30:21;return i.days>=7&&(i.backupAgeDays==null||i.backupAgeDays>=n)};
A.quoteSw=function(){const q=E.S().quote;q.on=!q.on;E.save();F.play('pick');A.more()};
E.on('pwa',()=>{if(U.tab==='forge'&&!U.sh)U.views.forge()});


/* ---------------- the screen: a list of doors ---------------- */
const DAYN=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
function refreshSet(){if(U.sh&&U.sh.type==='set')U.keepScroll(()=>renderSetting(U.sh.sec))}
const SECS={
  profile:{t:'Profile and goals',html:()=>{const c=E.cfg();return NUMF[0][1].map(fieldRow).join('')+`<div class="fr"><span>Gate size</span><div class="seg2">${[.5,1].map(g=>`<button data-a="gate:${g}" aria-pressed="${c.gateStep===g}">${g} kg</button>`).join('')}</div></div>
      <div class="fr"><span>Camp week after each boss</span>${seg('camp',[[1,'On'],[0,'Off']],c.camp!==false?1:0)}</div>
      <div class="fr"><span>Auto-lower calories at bosses</span>${seg('autok',[[1,'On'],[0,'Off']],c.autoKcal!==false?1:0)}</div>
      <div class="fr"><span>Your day ends at</span>${seg('dayend',[[0,'12 am'],[3,'3 am'],[4,'4 am'],[5,'5 am']],c.dayStart==null?5:c.dayStart)}</div>`}},
  targets:{t:'Daily targets',html:()=>{const c=E.cfg(),g=E.sparkGoal();return NUMF[1][1].map(fieldRow).join('')+
      `<div class="fr"><span>Daily streak goal<small class="sub2">pillars to light the day</small></span>${seg('sgoalset',[[3,'Easy 3'],[4,'Steady 4'],[5,'Hard 5']],g)}</div>`}},
  protein:{t:'Protein backup',html:()=>{
      const c=E.cfg(),cur=c.backup,opts=['Yogabar Pro Clean Plant Protein (1 scoop)','Plant protein powder (1 scoop)','Whey protein (1 scoop)','Protein bar (20 g protein)','Protein bar (10 g protein)'].concat(Object.keys(E.S().custom).filter(n=>E.S().custom[n].p100>0));
      return `${opts.map(n=>{const f=E.food(n);return f?`<button class="chk" data-a="backupset:${esc(n)}" aria-pressed="${cur===n}"><i>✓</i><span>${esc(n)}<small>${f.kcal} kcal · ${Math.round(f.p)} g protein per ${f.ug} g</small></span></button>`:''}).join('')}
        <button class="chk" data-a="backupset:"><i>✓</i><span>No backup<small>Hide the suggestion</small></span></button>
        <div class="stack2"><button class="btn vio" data-a="backupLabel">Enter my protein powder from its label</button></div>`}},
  routine:{t:'Training routine',html:()=>{const due=E.ROT[E.S().rot.i];return `<div class="sec" style="margin-top:0">Where you are in the cycle</div><div class="small" style="margin:0 0 8px">Due now: <b>${due}</b></div>${seg('nextsess',[['Push','Push'],['Pull','Pull'],['Legs','Legs']],due).replace('seg2','seg2 full')}<div class="sec">Exercises</div><div id="rxWrap">${routineEditor()}</div>`}},
  rules:{t:'Rules and teasing',html:()=>{const c=E.cfg();return `<div class="small" style="margin-top:0">Penalties</div>${seg('strict',[['chill','Chill'],['standard','Standard'],['hard','Hard']],c.strict).replace('seg2','seg2 full')}
    <div class="small" id="strictTxt">${strictTxt(c.strict)}</div>
    <div class="small" style="margin-top:14px">Teasing when you slack</div>${seg('roast',[['off','Off'],['playful','Playful'],['savage','Savage']],c.roast).replace('seg2','seg2 full')}
    <div class="small" id="roastTxt">${roastTxt(c.roast)}</div>
    <label class="fr col"><span>Habit contract: a real cost when you skip (you enforce it)</span><textarea data-cfg="contract" rows="2" placeholder="e.g. No Instagram or YouTube until I train. Rs 100 into the cheat jar.">${esc(c.contract)}</textarea></label>`}},
  look:{t:'Look and sound',html:()=>{const c=E.cfg();return `<div class="themes">
      <button class="th auto" data-a="theme:auto" aria-pressed="${c.theme==='auto'}" style="--c:${F.THEMES[E.realm().theme].glow};--c2:${F.THEMES[E.realm().theme].acc}"><i></i>My realm</button>
      ${Object.keys(F.THEMES).map(k=>`<button class="th" data-a="theme:${k}" aria-pressed="${c.theme===k}" style="--c:${F.THEMES[k].glow};--c2:${F.THEMES[k].acc}"><i></i>${F.THEMES[k].name}</button>`).join('')}</div>
    <label class="fr"><span>Sound</span>${seg('snd',[[1,'On'],[0,'Off']],c.sound?1:0)}</label>
    <label class="fr col"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value="${c.volume}" data-vol="1" aria-label="Volume"></label>
    <label class="fr"><span>Vibration</span>${seg('hap',[[1,'On'],[0,'Off']],c.haptics?1:0)}</label>`}},
  samsung:{t:'Samsung Health',html:()=>{const N=HS.native;if(!(N&&N.native()))return '<div class="small" style="margin-top:0">Samsung Health works in the Android app.</div>';const hs=E.S().health;
    return `${hs.on?`<div class="hrow"><div><b>Connected</b></div><button class="btn ghost sm" data-a="hsync">Sync now</button></div>`:`<div class="stack2" style="margin-top:0"><button class="btn good" data-a="hconnect">Connect Samsung Health</button></div>`}
      <div class="stack2"><button class="btn ghost" data-a="healthOpen2">See today’s data</button></div>`}},
  remind:{t:'Reminders',html:()=>{const N=HS.native;if(!(N&&N.native()))return '<div class="small" style="margin-top:0">Reminders work in the Android app.</div>';const rm=E.S().remind;
    return `<label class="fr"><span>Daily nudges</span>${seg('remind',[[1,'On'],[0,'Off']],rm.on?1:0)}</label>
      ${rm.on?`<label class="fr"><span>Follow my routine</span>${seg('remindSmart',[[1,'On'],[0,'Off']],HS.notify.smart()?1:0)}</label>
      <div class="rmg">${['weigh','breakfast','midwater','lunch','water','gym','rehab','dinner','spark','clear'].map(k=>`<label><span>${{weigh:'Weigh-in',breakfast:'Breakfast',midwater:'Water AM',lunch:'Lunch',water:'Water PM',gym:'Gym',rehab:'Rehab',dinner:'Dinner',spark:'Streak',clear:'Wrap-up'}[k]}</span><input type="time" data-rm="${k}" value="${esc(HS.notify.timeOf(k).t)}" class="${HS.notify.timeOf(k).src==='usual'?'us':''}" aria-label="${esc({weigh:'Weigh-in',breakfast:'Breakfast',midwater:'Morning water',lunch:'Lunch',water:'Afternoon water',gym:'Gym',rehab:'Rehab',dinner:'Dinner',spark:'Streak at risk',clear:'Evening wrap-up'}[k])}"></label>`).join('')}
        <button class="rmt" data-a="nudgeSound"><span>Sound</span><b>${esc(HS.notify.soundName())}</b></button>
        <button class="rmt" data-a="iconSheet"><span>Icon</span><b>${esc(E.MOOD_INFO[E.mood().key].name)}</b></button></div>`:''}`}},
  widgets:{t:'Home-screen widgets',html:()=>{const W=HS.widget,nat=W&&W.available();
    /* your own widgets, moving as they do on the home screen (played once the sheet is open) */
    setTimeout(()=>document.querySelectorAll('canvas[data-wg]').forEach(el=>{try{const A=HS.widgetArt,k=el.dataset.wg,d=W.data();d.preview=true;A.play(el,A.scene(k,k==='streak'?158:320,k==='week'||k==='steps'?78:158,2,d,d.mood))}catch(e){}}),30);
    return `<div class="wshow">${['streak','today','ahead','steps','week'].map(k=>`<canvas class="wshow-${k}" data-wg="${k}" aria-label="${{streak:'Streak',today:'Today',ahead:'Look ahead',steps:'Steps',week:'Streak week'}[k]} widget"></canvas>`).join('')}</div>
      ${nat?`<div class="sec">How to add one</div><ol class="steps"><li>Touch and hold an empty spot on your home screen.</li><li>Tap <b>Widgets</b>, then find <b>Habit Sync</b>.</li><li>Drag the one you like onto the screen.</li></ol>
        <label class="fr"><span>Motion</span>${seg('wmove',[['full','Full'],['light','Light'],['still','Still']],E.S().wmove||'full')}</label>
        ${W.steps?`<label class="fr"><span>Live steps</span>${seg('stepsLive',[[1,'On'],[0,'Off']],W.steps==='on'?1:0)}</label>`:''}
        <div class="stack2"><button class="btn" data-a="widgetPush">Refresh the widgets now</button></div>`:'<div class="small">Widgets work in the Android app.</div>'}`}},
  menu:{t:'Mess menu',html:()=>{const di=E.di(),d=U.sh.day==null?di:U.sh.day,mm=HS.menuDay(d);
    return `<div class="mm-days" role="group" aria-label="Day">${DAYN.map((n,i)=>`<button data-a="menuday:${i}" class="${i===di?'today':''}" aria-pressed="${d===i}">${n.slice(0,3)}</button>`).join('')}</div>
      ${['breakfast','lunch','dinner'].map(k=>`<div class="mm-m"><b>${cap(k)}</b><p>${mm[k].map(n=>esc(n.split('|').join(' or '))).join(' · ')}</p></div>`).join('')}`}},
  backup:{t:'Save my data',html:()=>`<div id="vaultWrap">${vaultHtml()}</div>`}
};
function renderSetting(sec){
  const s=SECS[sec];if(!s)return;
  const full=sec==='routine'||sec==='backup'||sec==='menu';
  U.openSheet(s.t,s.html(),s.foot||'<button class="btn ghost" data-a="close">Done</button>',{full:full});
  const rf=$('#restoreFile');if(rf)rf.addEventListener('change',onRestoreFile);
}
U.settingSheet=function(sec){U.sh={type:'set',sec:sec,day:null};renderSetting(sec)};
A.set_=function(v){F.play('nav');U.settingSheet(v)};
A.menuday=function(v){U.sh.day=+v;F.play('tick',140);U.keepScroll(()=>renderSetting('menu'))};
A.healthOpen2=function(){U.healthSheet()};
A.sgoalset=function(v){E.keepClaims(()=>{E.cfg().sparkGoal=+v});F.play('pick');refreshSet()};
A.backupset=function(v){E.cfg().backup=v;E.save();F.play('pick');refreshSet()};
A.backupLabel=function(){U.customSheet({name:'Yogabar protein powder',g:33,asBackup:true})};
/* the phone counts by itself, for the widget and for the app: Android asks for that once */
A.stepsLive=async function(v){
  const on=v!=='0',r=await HS.widget.allowSteps(on);
  if($('.wshow'))refreshSet();
  U.sys(r==='on'?'Your steps are live.':on?'Not allowed yet. Steps update when you open the app.':'Live steps are off.',r==='on'?'good':'');
};
/* how much the widgets move: battery saver always holds them still */
A.wmove=function(v){E.S().wmove=v;E.save();F.play('pick');refreshSet();HS.widget.push(true)};
/* asked once, on the first visit after the widget was put on the home screen */
U.stepsOffer=function(){
  const S=E.S();if(S.stepsAsked||U.sh||U.scene)return;
  S.stepsAsked=true;E.save();U.undoToast('Count my steps live, also when the app is closed',()=>A.stepsLive(),'Allow');
};
A.widgetPush=async function(){const ok=await HS.widget.push(true);U.sys(ok?'Widgets refreshed.':'Could not reach the widgets. Add one to your home screen first.',ok?'good':'');};

U.views.forge=function(){
  const c=E.cfg(),S=E.S(),L=E.lv(),hs=S.health,bk=E.backupFood(),due=E.backupDue();
  const row=(a,t,v,badge)=>`<button class="mn-row" data-a="${a}"><span>${esc(t)}</span>${badge?'<em class="bdg">'+esc(badge)+'</em>':''}<em>${esc(v)}</em><i class="chev">${IC.chev}</i></button>`;
  let h=`<section class="st">`;
  if(U.update)h+=`<a class="st-up lnk" target="_blank" rel="noopener" href="${esc(U.update.url)}"><span>Update ready: download build ${U.update.latest} (you have ${HS.BUILD})</span><i class="chev">${IC.chev}</i></a>`;
  h+=`<div class="st-top rise" style="--i:0"><button class="st-back" data-a="tab:home" aria-label="Back to Today">${IC.chev}</button><button class="st-head" data-a="set_:profile"><b>${esc(c.name||'PLAYER')}<i class="chev">${IC.chev}</i></b><span>Level ${L.L} · rank ${L.rank} · ${S.startW.toFixed(1)} → ${c.goalW.toFixed(1)} kg</span></button></div>
  <div class="mn-list rise" style="--i:1">
    ${row('set_:backup','Save my data',due?'Copy to Drive':HS.autosave&&HS.autosave.fresh()?'Saved '+ago(S.autoSave.at):E.dataInfo().days+' days',due?'!':'')}
    ${row('set_:targets','Daily targets',fmt(c.kcal)+' kcal · '+c.protein+' g')}
    ${row('set_:routine','Training routine','Push · Pull · Legs')}
    ${row('set_:remind','Reminders',S.remind.on?'On':'Off')}
    ${row('set_:samsung','Samsung Health',hs.on?'Connected':'Off')}
    ${row('set_:look','Look and sound',(c.theme==='auto'?'My realm':'Fixed')+' · '+(c.sound?'sound on':'sound off'))}
    ${row('more','More','Rules, menu, widgets')}
  </div>
  <div class="st-foot rise" style="--i:2">Habit Sync ${HS.VERSION||''}${HS.BUILD?' · build '+HS.BUILD:''}</div></section>`;
  U.paint(h);
};

/* the rarely used settings live one tap away, so the main list stays short */
A.more=function(){
  U.sh={type:'more'};F.play('nav');
  const c=E.cfg(),bk=E.backupFood();
  const row=(a,t,v)=>`<button class="mn-row" data-a="${a}"><span>${esc(t)}</span><em>${esc(v)}</em><i class="chev">${IC.chev}</i></button>`;
  U.openSheet('More',`<div class="mn-list">
    ${row('set_:protein','Protein backup',bk?bk.name.replace(/\s*\(.*\)/,'').replace(/ Pro Clean Plant Protein/,''):'None')}
    ${row('set_:rules','Rules and teasing',cap(c.strict)+' · '+cap(c.roast))}
    ${row('set_:menu','Mess menu',HS.MENU_MONTH||'')}
    ${row('foodLink','Food from another app',E.S().foodLink.on?E.S().foodLink.label||'On':'Off')}
    ${row('set_:widgets','Home-screen widgets','3')}
    ${row('nudgeSound','Nudge sounds',HS.notify.soundName())}
    ${row('quoteSw','Quote every morning',E.S().quote.on?'On':'Off')}
    ${row('help','How the game works','')}</div>`,'<button class="btn ghost" data-a="close">Close</button>');
};

/* ---------------- how the game works ---------------- */
A.help=function(){
  U.sh={type:'help'};
  const S=E.S(),c=S.cfg,pl=E.plan();
  const sec=(t,b)=>`<div class="sec">${t}</div><div class="hp2">${b}</div>`;
  U.openSheet('How it works',
    sec('XP and levels','Everything you do earns <b>XP</b>: a weigh-in, a finished plate, a workout, rehab, water, sleep, a lit day. XP builds your level. Level 2 needs 200 XP and every level after that needs a little more. A new <b>rank</b> (E, D, C, B, A, S) arrives every six levels: D at level 6 (5,000 XP), then C, B, A, and S at level 30. Steady play reaches A around the end of the campaign. Early levels come fast so you feel progress. Later ones are earned.')+
    sec('The six pillars','Each day has six pillars: <b>check-in</b> (weigh-in with last night\u2019s sleep), <b>fuel</b> (two meals logged), <b>protein</b>, <b>move</b> (train, or on a rest day a walk, rehab or 6,000 steps), <b>rehab</b> and <b>water</b>. Light your daily goal (3, 4 or 5 of them) and the day is lit. The day settles by itself at '+(c.dayStart==null?3:c.dayStart)+' am. Three lit pillars open the day\u2019s chest.')+
    sec('Real penalties','Skipping a session with no pain costs XP and gives you <b>fatigue</b>: XP gains are halved and your level is locked until you train. Missing a planned session without opening the app is punished when you come back. <b>Pain days are never punished</b>, and you get <b>one rest pass a week</b>. Strictness (Chill, Standard, Hard) is in Settings, under Rules and teasing.')+
    sec('Plates and stars','Every finished plate gets up to three stars: one for logging it, one for 25 g of protein or more, one for balance (a veg side, no sugar, not more than half your day\u2019s calories). Stars pay XP. Sugar and outside food cost a little XP, on purpose.')+
    sec('Streaks','A lit day adds to your streak. You can miss two days in any seven and the streak keeps going; the third ends it. Pain days and your rest day are protected. Streaks pay milestone rewards at 3, 7, 14, 30 and 60 days.')+
    sec('Gates, bosses and realms','You are going from '+S.startW+' kg to '+c.goalW+' kg in '+pl.gates.length+' gates of '+c.gateStep+' kg of <i>trend</i>. Every fourth kilo is a <b>boss gate</b>: it opens a new realm that changes the colours, backdrop and weather of the whole app, unlocks gear, lowers your daily calories a little, and starts a <b>camp week</b> at maintenance so you recover before the next push.')+
    sec('Gear','Gear is never bought. It unlocks when you do the work, and the closest unlock is always shown on your hunter\u2019s page: tap the hunter on Today. Wear whatever you have earned.')+
    sec('Rehab','Rehab comes from your physio\u2019s list, spread over the training cycle. The guided session shows one move at a time with a moving outline and a hold timer. Your pain check-in sets a traffic light: green carries on, amber holds the strength work back, red keeps it gentle and tells you to message your physio.')+
    sec('Your data','Everything is stored on this phone, and a copy goes to your files every day. Save my data in Settings also puts a copy on Drive. A reset or restore keeps one undo copy there. Your day ends at '+(c.dayStart||12)+' am, or when you wake after an early night, so a walk or a meal after midnight still counts for yesterday.'),
    '<button class="btn" data-a="close">Got it</button>');
};

/* ---------------- settings actions ---------------- */
A.gate=v=>{E.cfg().gateStep=parseFloat(v);E.save();refreshSet()};
A.camp=v=>{E.cfg().camp=v==='1';E.save();refreshSet()};
A.autok=v=>{E.cfg().autoKcal=v==='1';E.save();refreshSet()};
A.dayend=v=>{E.cfg().dayStart=+v;E.setShift(+v);E.save();refreshSet()};
A.strict=v=>{E.cfg().strict=v;E.save();refreshSet()};
A.roast=v=>{E.cfg().roast=v;E.save();F.play(v==='off'?'pick':'wah');refreshSet()};
A.theme=v=>{E.cfg().theme=v;E.save();F.applyTheme();F.play('pick');refreshSet()};
A.snd=v=>{E.cfg().sound=v==='1';E.save();if(E.cfg().sound){F.unlock();F.play('pick')}refreshSet()};
A.hap=v=>{E.cfg().haptics=v==='1';E.save();F.vib(30);refreshSet()};
A.nextsess=v=>{if(E.setNext(v)){F.play('pick');refreshSet()}};
A.rtab=v=>{rTab=v;$('#rxWrap').innerHTML=routineEditor()};
A.rxs=v=>{const p=v.split(':'),x=E.routine(rTab)[+p[0]];x.sets=Math.max(1,Math.min(8,x.sets+ +p[1]));E.save();$('#rxWrap').innerHTML=routineEditor()};
A.rxr=v=>{const p=v.split(':'),x=E.routine(rTab)[+p[0]];x.reps=Math.max(1,Math.min(30,x.reps+ +p[1]));E.save();$('#rxWrap').innerHTML=routineEditor()};
A.rxcap=v=>{const x=E.routine(rTab)[+v];x.cap=!x.cap;E.save();$('#rxWrap').innerHTML=routineEditor()};
A.rxdel=v=>{E.routine(rTab).splice(+v,1);E.save();$('#rxWrap').innerHTML=routineEditor()};
A.rxadd=()=>{const n=$('#rxNew').value.trim();if(!n){U.sys('Type an exercise name first.','bad');return}
  E.routine(rTab).push({n:n,g:$('#rxNewG').value.trim()||'Other',sets:3,reps:10});E.save();F.play('pick');$('#rxWrap').innerHTML=routineEditor()};
A.install=async function(){const ok=await HS.pwa.install();U.sys(ok?'Installed. Open it from your home screen.':'Install cancelled.','');};
A.remindSmart=function(v){E.S().remind.smart=v==='1';E.save();HS.notify&&HS.notify.schedule();F.play('pick');refreshSet()};
A.remind=async function(v){
  const rm=E.S().remind;
  if(v==='1'){
    const r=await HS.notify.enable();
    if(!r.ok){U.sys(r.msg,'bad');return}
    rm.on=true;
  }else{rm.on=false;await HS.notify.disable()}
  E.save();refreshSet();
};

/* backup and restore */
const stamp=()=>E.dkey();
A.bkSave=async function(){
  const txt=E.backupText(),name='habit-sync-backup-'+stamp()+'.json';
  const showText=(why)=>{$('#exWrap').innerHTML='<div class="small">'+why+'</div><textarea class="ta" id="bkText" readonly aria-label="Backup text">'+esc(txt)+'</textarea>'};
  try{
    if(HS.native&&HS.native.native()&&await HS.native.saveFile(name,txt)){E.markBackup();U.sys('Backup ready. Choose where to keep it: Drive, WhatsApp, Files.','good');U.render();return}
    const blob=new Blob([txt],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
    E.markBackup();
    U.sys('Backup file requested: '+name+'.','good');
    /* some embedded viewers silently block downloads, so the text is always shown as a fallback */
    showText('If no file appeared in your downloads, copy this text and keep it somewhere safe. It is the same backup.');
  }catch(e){
    showText('Your browser blocked the download. Copy this text and keep it somewhere safe:');
  }
  E.dataInfo();
};
A.bkCopy=function(){
  const txt=E.backupText();
  $('#exWrap').innerHTML='<div class="small" id="bkMsg">Select all of this text and copy it:</div><textarea class="ta" id="bkText" readonly aria-label="Backup text">'+esc(txt)+'</textarea>';
  const ta=$('#bkText');
  U.copyText(txt,ta).then(ok=>{
    const m=$('#bkMsg');if(!m)return;
    if(ok){E.markBackup();m.textContent='Copied to the clipboard. Paste it into a note or message to yourself.';U.sys('Backup text copied.','good')}
    else{ta.focus();ta.select();U.sys('Select and copy the text below.','good')}
  });
};
function onRestoreFile(e){
  const f=e.target.files&&e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{
    try{const n=E.importText(String(r.result));U.sys('Restored '+n+' days from '+f.name+'.','good');U.tab='home';U.render(true)}
    catch(err){U.sys(err.message,'bad')}
  };
  r.readAsText(f);
}
/* a destructive button needs a deliberate second tap: not an instant double tap, and not after it has timed out */
function armed(el,label,again){
  const now=Date.now();
  if(el.dataset.armed){if(now-(+el.dataset.at||0)<800)return false;return true}
  el.dataset.armed='1';el.dataset.at=now;el.textContent=again;
  setTimeout(()=>{if(el.isConnected){delete el.dataset.armed;delete el.dataset.at;el.textContent=label}},3500);
  return false;
}
A.bkAuto=function(b,el){
  if(!armed(el,'Restore yesterday’s automatic copy','Tap again to replace everything with the automatic copy'))return;
  try{const n=E.restoreAuto();U.sys('Restored '+n+' days from the automatic copy. You can undo this in Save my data.','good');U.tab='home';U.render(true)}catch(err){U.sys(err.message,'bad')}
};
A.bkPaste=function(){
  $('#exWrap').innerHTML='<div class="small">Paste the backup text here, then restore. It replaces what is on this phone, and you can undo it.</div><textarea class="ta" id="pasteBk" aria-label="Backup text to restore" placeholder="Paste the backup text"></textarea><div class="stack2"><button class="btn ghost" data-a="bkPasteGo">Restore from this text</button></div>';
  $('#pasteBk').focus();
};
A.bkPasteGo=function(v,el){
  const t=($('#pasteBk')||{}).value;if(!t||!t.trim()){U.sys('Paste the backup text first.','bad');return}
  if(!armed(el,'Restore from this text','Tap again to replace everything with this text'))return;
  try{const n=E.importText(t.trim());U.sys('Restored '+n+' days from the pasted text. You can undo this in Save my data.','good');U.tab='home';U.render(true)}
  catch(err){U.sys(err.message,'bad')}
};
A.undo=function(b,el){
  if(!armed(el,el.textContent,'Tap again to bring back what you had before'))return;
  try{const n=E.undoLast();U.sys('Back to '+n+' days, as before.','good');U.tab='home';U.render(true)}catch(err){U.sys(err.message,'bad')}
};
A.reset=function(v,b){
  if(!armed(b,'Reset everything','Tap again to erase everything'))return;
  E.reset();U.tab='home';F.applyTheme();U.render(true);U.sys('Everything cleared. You can undo this in Save my data.','');
  setTimeout(()=>{if(!E.S().welcomed&&!U.sh)U.welcome()},400);   /* a fresh start begins with the welcome, as on a new phone */
};
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.cfg){
    if(t.type==='number')return;   /* numbers are saved when the field is left (a half-typed 2 of 2500 must not count) */
    const S=E.S(),c=E.cfg(),k=t.dataset.cfg;let v=t.value;
    if(t.dataset.root)S[k]=v;else c[k]=v;E.save();
  }else if(t.dataset.rx){
    const x=E.routine(rTab)[+t.dataset.i];if(x){x[t.dataset.rx]=t.value;E.save()}
  }else if(t.dataset.vol){
    E.cfg().volume=parseFloat(t.value);E.save();
  }else if(t.dataset.rm){
    const rm=E.S().remind;if(!t.value)return;const k=t.dataset.rm;rm[k]=t.value;(rm.own=rm.own||{})[k]=1;E.save();HS.notify&&HS.notify.schedule();
  }
});
document.addEventListener('change',e=>{
  const t=e.target;if(t.dataset&&t.dataset.vol){F.play('pick')}
  if(t.dataset&&t.dataset.cfg&&t.type==='number'){
    const S=E.S(),c=E.cfg(),k=t.dataset.cfg,root=!!t.dataset.root,old=root?S[k]:c[k],v=parseFloat(t.value);
    const lim=LIM[k]&&LIM[k]();
    if(isNaN(v)||(lim&&(v<lim[0]||v>lim[1]))){t.value=old;if(lim)U.sys('Keep it between '+lim[0]+' and '+lim[1]+'.','bad');return}
    E.keepClaims(()=>{if(root)S[k]=v;else c[k]=v});
  }
});
/* sensible ranges for the numbers in Settings */
const LIM={kcal:()=>[1200,4500],protein:()=>[40,300],water:()=>[1000,6000],stepGoal:()=>[0,30000],bossEvery:()=>[1,10],startW:()=>[30,250],goalW:()=>[30,Math.round(((E.S().startW||84)-(E.cfg().gateStep||.5))*10)/10]};

/* ---------------- first run: the awakening ---------------- */
U.welcome=function(){
  U.sh={type:'welcome',roast:'playful'};
  const c=E.cfg(),S=E.S();
  U.openSheet('Awakening',
    `<div class="wel"><div class="wav">${HS.avatar.svg(S.equip,{mood:'idle'})}</div>
      <h2>Welcome, hunter.</h2>
      <p>Every quest you finish builds your character. Skipped quests cost you. Your data never leaves this phone.</p>
      <label class="fr"><span>Your name</span><input id="wName" type="text" maxlength="14" value="${esc(c.name==='PLAYER'?'':c.name)}" placeholder="PLAYER"></label>
      <label class="fr"><span>Weight today (kg)</span><input id="wStart" type="number" inputmode="decimal" step="0.1" value="${S.startW}"></label>
      <label class="fr"><span>Goal weight (kg)</span><input id="wGoal" type="number" inputmode="decimal" step="0.5" value="${c.goalW}"></label>
      <div class="sec">Teasing when you slack</div>
      <div id="wRoast">${seg('wroast',[['off','Off'],['playful','Playful'],['savage','Savage']],'playful').replace('seg2','seg2 full')}</div></div>`,
    '<button class="btn" data-a="wGo">ARISE</button><button class="link" data-a="wRestore">I already have a backup</button>');
};
A.wRestore=function(){
  U.closeSheetQuiet();U.tab='forge';U.render(true);
  setTimeout(()=>U.settingSheet('backup'),350);
};
A.wroast=function(v){U.sh.roast=v;$('#wRoast').innerHTML=seg('wroast',[['off','Off'],['playful','Playful'],['savage','Savage']],v).replace('seg2','seg2 full');F.play('pick')};
A.wGo=function(){
  const S=E.S(),c=E.cfg();
  const sw=parseFloat($('#wStart').value),gw=parseFloat($('#wGoal').value),nm=$('#wName').value.trim();
  if(!(sw>30&&sw<250)||!(gw>30&&gw<sw)){U.sys('Enter your weight today, and a goal weight below it.','bad');return}
  S.startW=Math.round(sw*10)/10;c.goalW=Math.round(gw*2)/2;c.name=(nm||'PLAYER').toUpperCase();c.roast=U.sh.roast||'playful';
  c.kcal=E.kcalFor(S.startW);c.protein=Math.round(2*c.goalW/5)*5;
  S.start=E.dkey();S.welcomed=true;E.save();
  U.closeSheetQuiet();
  U.render(true);
  F.play('arise');F.vib([40,40,40,40,200]);F.burstCenter(110);
  U.cele({kind:'realm',ms:3800,html:'<div class="rays"></div><div class="kicker">THE SYSTEM HAS CHOSEN YOU</div><h1>ARISE</h1><p>'+esc(c.name)+', your first gate is '+(S.startW-c.gateStep).toFixed(1)+' kg. Start with the scale.</p>'});
};
})();
