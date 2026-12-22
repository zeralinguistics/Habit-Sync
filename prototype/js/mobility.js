/* mobility.js: optional mobility work that follows the session. Nothing here belongs to the physio's plan and nothing here counts towards the rehab day: it is offered after
   the cooldown (holds and slow reps, about 6 minutes) and before the lifts (moving drills only, about 3 minutes, because long holds before lifting cost a little strength).
   The drills are the ones Aaron Horschig (Squat University), Stuart McGill (cat-camel) and Andreo Spina (slow joint circles) teach, picked for what the session just loaded:
   Push for shoulders and upper back, Pull for spine and hip flexors, Legs for ankles and hips. No loaded or end-range spine flexion and no hamstring stretching, on purpose.
   A drill that asks something of a joint that is amber or red in the pain check is left out. This file is data and rules, no screen code. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
/* n name, rx dose (written so the guided player can read it), fig outline, each done per side, slow seconds per rep, on joints it asks something of, area what it opens,
   cue how, by the channel of the video, v and t the video and the second it starts */
HS.MOB={
  prayer:{n:'Prayer stretch',rx:'30 sec × 2',fig:'m_prayer',area:'overhead',on:[],cue:'Kneel, elbows on a bench, hands together. Sit the hips back and let the chest sink on every breath out.',by:'Squat University',v:'9LJDGUulS_8',t:357},
  thread:{n:'Thread the needle',rx:'6 × 1 each side',each:1,slow:6,fig:'m_thread',area:'overhead',on:['back'],cue:'On hands and knees. Reach one arm up and follow it with your eyes, then slide it under your chest until the shoulder rests.',by:'Feldman Physical Therapy',v:'SL2EofIyWW0',t:0},
  pec:{n:'Doorway chest stretch',rx:'30 sec × 1 each side',each:1,fig:'m_pec',area:'overhead',on:[],cue:'Forearm on the door frame, elbow at shoulder height. Step through until the chest opens. Never into the front of the shoulder.',by:'Squat University',v:'RoiWkNKDEBU',t:80},
  scars:{n:'Slow shoulder circles',rx:'4 × 1 each side',each:1,slow:9,fig:'m_scars',area:'overhead',on:[],cue:'Make a fist and draw the biggest circle you can without moving the ribs. Half the reps forward, half back.',by:'Andreo Spina',v:'Sr6fXufxVBY',t:0},
  catcow:{n:'Cat-camel',rx:'8 × 1',slow:5,fig:'m_catcow',area:'spine',on:[],cue:'Slide gently between a rounded and an arched back. It is a movement, not a stretch: stay in the easy middle.',by:'Squat University',v:'FRZXl3-TvuY',t:317},
  openbook:{n:'Open book',rx:'8 × 1 each side',each:1,slow:6,fig:'m_openbook',area:'spine',on:['back'],cue:'On your side, knees bent and pressed together. Open the top arm to the other side and let the chest follow. Breathe out there.',by:'Squat University',v:'9LJDGUulS_8',t:441},
  hipflexor:{n:'Half-kneeling hip opener',rx:'15 sec × 3 each side',each:1,fig:'m_hipflexor',area:'hip',on:['knee'],cue:'Kneel on a pillow. Squeeze the glute and tuck the hips under first, then shift forward an inch. No arch in the back.',by:'Squat University',v:'9V8oGt2hfCI',t:173},
  anklerock:{n:'Knee-to-wall rocks',rx:'12 × 1 each side',each:1,slow:3,fig:'m_anklerock',area:'ankle',on:['knee'],cue:'Toes a hand from the wall. Drive the knee over the second toe to touch it. The heel stays down.',by:'Squat University',v:'IikP_teeLkI',t:120},
  soleus:{n:'Bent-knee calf stretch',rx:'10 sec × 5 each side',each:1,fig:'m_soleus',area:'ankle',on:['knee'],cue:'Foot on a box, heel heavy. Lean the knee over the toes, hold 10 seconds, ease off, go again.',by:'Squat University',v:'IikP_teeLkI',t:326},
  wgs:{n:"World's greatest stretch",rx:'4 × 1 each side',each:1,slow:11,fig:'m_wgs',area:'hip',on:['knee','back'],cue:'Long lunge, elbow to the inside of the front foot, then turn and reach that arm to the ceiling. About 5 seconds in each position.',by:'Squat University',v:'-CiWQ2IvY34',t:0},
  squathold:{n:'Supported squat hold',rx:'30 sec × 2',fig:'m_squathold',area:'hip',on:['knee'],cue:'Hold a rack or door frame and sit as low as is comfortable. Push the knees out with the elbows, then relax into it.',by:'Squat University',v:'lWzMmJNvr6A',t:148},
  hipswitch:{n:'90/90 hip switches',rx:'8 × 1',slow:4,fig:'m_9090',area:'hip',on:['knee'],cue:'Sit with the feet wide, hands behind you. Let both knees fall to one side, then the other. Slow and tall.',by:'The Active Life',v:'m51AZSXMvEA',t:0},
  hipcars:{n:'Slow hip circles',rx:'4 × 1 each side',each:1,slow:9,fig:'m_hipcars',area:'hip',on:[],cue:'Hold on to something. Lift the knee, open it to the side, turn it behind you, and come back the same way. The body stays still.',by:'The FARM',v:'NNMW_h-fzLg',t:0}
};
/* after the cooldown, and before the lifts */
HS.MOB_AFTER={Push:['prayer','thread','pec','scars'],Pull:['catcow','openbook','hipflexor','prayer'],Legs:['anklerock','soleus','wgs','squathold'],Rest:['catcow','wgs','hipcars','scars','prayer']};
HS.MOB_BEFORE={Push:['catcow','thread','scars'],Pull:['catcow','openbook','hipcars'],Legs:['anklerock','wgs','hipswitch'],Rest:['catcow','hipcars','scars']};
HS.MOB_FOR={Push:'Shoulders and upper back',Pull:'Spine and hips',Legs:'Ankles and hips',Rest:'Everything, gently'};
/* the drill that goes first when a self-check finds a tight area */
HS.MOB_FOCUS={ankle:'soleus',hip:'hipflexor',overhead:'prayer'};
HS.MOB_AREA={ankle:'Ankles',hip:'Hips',overhead:'Shoulders overhead'};
HS.MOB_CHECKS={
  ankle:{t:'Ankle: knee to wall',fig:'m_anklerock',how:'Kneel with your toes from the wall, heel flat. How far away can your knee still touch it?',v:'_G6kUbc-hl4',goal:12.5},
  overhead:{t:'Overhead: back to the wall',fig:'m_wallarms',how:'Stand flat against a wall. Raise both arms and touch it with the backs of your hands, ribs down.',v:'nMlNghOZriU'},
  hip:{t:'Hips: at the edge of the bed',fig:'m_thomas',how:'Lie back, hug one knee. Does the other thigh rest flat on the bed?',v:'9V8oGt2hfCI'}
};
/* the outlines */
const F=HS.FIG;
if(F){
  const circle=(cx,cy,r,ph)=>[cx+r*Math.sin(ph*2*Math.PI),cy-r*Math.cos(ph*2*Math.PI)];
  const add={
    m_prayer:{a:{p:[78,94],t:80,f:[50,122],h:[124,62],bench:[122,88,58,36]},b:{p:[73,97],t:94,f:[45,122],h:[120,72],bench:[122,88,58,36]}},
    m_thread:{a:{p:[116,88],t:278,f:[150,122],f2:[152,122],h:[90,44],h2:[82,122],kb:1,kb2:1},b:{p:[116,88],t:262,f:[150,122],f2:[152,122],h:[106,118],h2:[74,122],kb:1,kb2:1}},
    m_pec:{a:{p:[94,64],t:0,f:[86,124],f2:[108,124],h:[112,14],h2:[88,66],wall:115},b:{p:[102,65],t:7,f:[86,124],f2:[114,124],h:[112,16],h2:[96,70],wall:115}},
    m_scars:{T:7000,fn:ph=>({p:[100,64],t:0,f:[95,124],f2:[106,124],h:circle(100,30,38.5,ph),h2:[96,70]})},
    m_catcow:{a:{p:[116,88],t:275,f:[150,122],h:[80,122],kb:1,bow:15},b:{p:[116,86],t:265,f:[150,122],h:[80,122],kb:1,bow:-11}},
    m_hipflexor:{a:{p:[98,88],t:4,f:[72,122],f2:[130,124],h:[112,72],pillow:1},b:{p:[108,91],t:-3,f:[72,122],f2:[130,124],h:[118,74],pillow:1}},
    m_anklerock:{a:{p:[86,90],t:8,f:[60,122],f2:[118,124],h:[134,58],wall:142},b:{p:[104,92],t:8,f:[60,122],f2:[118,124],h:[141,60],wall:142}},
    m_soleus:{a:{p:[90,69],t:6,f:[124,98],f2:[86,124],h:[116,74],box:[108,104,46,20]},b:{p:[102,74],t:14,f:[124,98],f2:[86,124],h:[128,82],box:[108,104,46,20]}},
    m_wgs:{a:{p:[92,98],t:64,f:[36,120],f2:[136,124],h:[120,121],h2:[128,122]},b:{p:[92,98],t:56,f:[36,120],f2:[136,124],h:[122,40],h2:[128,122]}},
    m_squathold:{a:{p:[76,98],t:18,f:[100,124],f2:[108,124],h:[124,74],wall:126},b:{p:[72,104],t:13,f:[100,124],f2:[108,124],h:[122,74],wall:126}},
    m_hipcars:{T:7000,fn:ph=>({p:[92,64],t:0,f:[106+22*Math.cos(ph*2*Math.PI),98-12*Math.sin(ph*2*Math.PI)],f2:[92,124],h:[124,58],h2:[84,70],wall:128})},
    m_wallarms:{a:{p:[82,64],t:0,f:[88,124],f2:[94,124],h:[110,26],h2:[108,30],wall:72},b:{p:[82,64],t:0,f:[88,124],f2:[94,124],h:[84,-9],h2:[88,-8],wall:72}},
    m_thomas:{a:{p:[116,88],t:270,f:[136,64],f2:[170,86],h:[108,70],bench:[42,94,86,30]},b:{p:[116,88],t:270,f:[116,58],f2:[160,122],h:[104,64],bench:[42,94,86,30]}}
  };
  Object.keys(add).forEach(k=>{if(!F[k])F[k]=add[k]});
  /* two that read better from above and from the front */
  const line='<line class="fg-floor" x1="4" y1="124" x2="196" y2="124"/>';
  Object.assign(HS.FIG_DRAW=HS.FIG_DRAW||{},{
    m_openbook:u=>{const a=Math.PI*u*.97,hx=100+40*Math.cos(a),hy=38-26*Math.sin(a),tw=8*u;
      return '<line class="fg-torso" x1="'+(100+tw*.4).toFixed(1)+'" y1="38" x2="104" y2="78"/><polyline class="fg-limb far" points="100,40 120,42 140,44"/><polyline class="fg-limb far" points="106,80 136,84 134,114"/><polyline class="fg-limb" points="104,78 134,80 130,110"/><polyline class="fg-limb" points="100,38 '+((100+hx)/2+(u-.5)*2).toFixed(1)+','+((38+hy)/2-4*Math.sin(a)).toFixed(1)+' '+hx.toFixed(1)+','+hy.toFixed(1)+'"/><circle class="fg-head" cx="98" cy="18" r="9"/><circle class="fg-dot" cx="'+(98+5.500*Math.cos(a*.75)).toFixed(1)+'" cy="17" r="1.4"/>'},
    m_9090:u=>{const d=(u-.5)*2,s=Math.sign(d)||1,m=Math.abs(d),kL=[80+d*24,86+m*(s>0?20:26)],kR=[120+d*24,86+m*(s>0?26:20)];
      return line+'<line class="fg-torso" x1="100" y1="44" x2="100" y2="84"/><polyline class="fg-limb far" points="100,46 76,66 66,104"/><polyline class="fg-limb far" points="100,46 124,66 134,104"/><polyline class="fg-limb" points="96,86 '+kL.map(x=>x.toFixed(1)).join(',')+' 68,118"/><polyline class="fg-limb" points="104,86 '+kR.map(x=>x.toFixed(1)).join(',')+' 132,118"/><circle class="fg-head" cx="'+(100+d*3).toFixed(1)+'" cy="28" r="9"/>'}
  });
}
/* ---------------- the rules ---------------- */
(function(E){
  if(!E)return;
  const S=()=>E.S();
  const store=()=>{const s=S();if(!s.mob||typeof s.mob!=='object')s.mob={checks:[]};if(!Array.isArray(s.mob.checks))s.mob.checks=[];return s.mob};
  const parse=rx=>{let m;if((m=rx.match(/(\d+)\s*sec\s*×\s*(\d+)/)))return{sec:+m[1],n:+m[2]};if((m=rx.match(/(\d+)\s*×\s*(\d+)/)))return{reps:+m[1],n:+m[2]};return{reps:1,n:1}};
  /* seconds a drill takes, with a moment to change sides and settle */
  E.mobSec=function(key){const o=HS.MOB[key];if(!o)return 0;const p=parse(o.rx);return ((p.sec?p.sec+4:p.reps*(o.slow||4))*p.n+6)*(o.each?2:1)};
  /* what the pain check says to leave alone: a joint at 4 or more, or everything when something was sharp or red */
  E.mobHold=function(){
    const s=S();
    for(let i=0;i<2;i++){const d=s.days[E.keyOffset(-i)];if(d&&E.checkedIn(d.reh)){const l=E.light(d.reh);return{all:l==='red',knee:(+d.reh.knee||0)>=4,back:(+d.reh.back||0)>=4}}}
    return{all:false,knee:false,back:false};
  };
  E.mobSession=k=>{const d=S().days[k||E.dkey()];return(d&&d.sess)||E.planFor(k)};
  /* the area the last self-check found tightest, or null */
  E.mobFocus=function(){
    const c=store().checks,l=c[c.length-1];if(!l)return null;
    const a=l.al!=null&&l.ar!=null?Math.min(l.al,l.ar)/HS.MOB_CHECKS.ankle.goal:1;
    const h=l.hl===0||l.hr===0?.5:1,o=l.ov===0?.6:1,m=Math.min(a,h,o);
    return m>=.95?null:m===a?'ankle':m===h?'hip':'overhead';
  };
  /* today's list: before or after the session */
  E.mobPlan=function(when){
    const plan=E.mobSession(),before=when==='before',hold=E.mobHold(),fo=E.mobFocus();
    let keys=((before?HS.MOB_BEFORE:HS.MOB_AFTER)[plan]||HS.MOB_AFTER.Rest).slice();
    if(!before&&fo){const f=HS.MOB_FOCUS[fo];keys=[f].concat(keys.filter(x=>x!==f)).slice(0,Math.max(keys.length,5))}
    if(before)keys=keys.filter(x=>!/sec/.test(HS.MOB[x].rx));   /* moving drills only */
    keys=hold.all?keys.filter(x=>!HS.MOB[x].on.length&&HS.MOB[x].area==='overhead'):keys.filter(x=>!HS.MOB[x].on.some(j=>hold[j]));
    const items=keys.map(key=>{const o=HS.MOB[key];return{key:key,mob:1,name:o.n,rx:o.rx,fig:o.fig,sides:o.each?'each':null,cue:o.cue,by:o.by,v:o.v,vt:o.t,area:o.area}});
    const sec=keys.reduce((a,x)=>a+E.mobSec(x),0);
    return{when:before?'before':'after',plan:plan,title:before?'Loosen up':'Mobility',sub:HS.MOB_FOR[plan]||'',min:Math.max(1,Math.round(sec/60)),items:items,focus:before?null:fo,hold:hold.all||hold.knee||hold.back};
  };
  /* what was done today: keys, with sides; before and after share them, because a joint does not care when it moved */
  const rec=()=>{const d=E.day();if(!d.mob||typeof d.mob!=='object')d.mob={it:{},sec:0,paid:false};if(!d.mob.it||typeof d.mob.it!=='object')d.mob.it={};return d.mob};
  E.mobHas=function(key,side){const m=E.day().mob,v=m&&m.it&&m.it[key];return !!(v===1||(v&&side&&v[side]))};
  E.mobMark=function(key,side){
    const o=HS.MOB[key];if(!o)return false;const r=rec(),was=r.it[key];
    if(was===1)return false;
    let add=0;
    if(o.each&&side){const v=was&&typeof was==='object'?was:{};if(v[side])return false;v[side]=1;add=E.mobSec(key)/2;r.it[key]=v.L&&v.R?1:v}
    else{r.it[key]=1;add=E.mobSec(key)}
    r.sec=Math.round((+r.sec||0)+add);E.save();return true;
  };
  /* once a day, when at least half of one list was done: a little XP and Agility. It never lights a pillar and never counts as rehab. */
  E.mobFinish=function(when){
    const p=E.mobPlan(when),n=p.items.filter(x=>E.mobHas(x.key)).length,r=rec(),ok=n>0&&n>=p.items.length/2;
    let xp=0;if(ok&&!r.paid){r.paid=true;xp=20;E.addAura(xp);E.stat('AGI',1)}
    E.save();if(ok)E.emit('mobility',{n:n,xp:xp});
    return{n:n,of:p.items.length,ok:ok,xp:xp,min:Math.round(r.sec/60)};
  };
  E.mobDone=k=>{const d=S().days[k||E.dkey()];return !!(d&&d.mob&&d.mob.paid)};
  E.mobMinutes=function(days){let s=0;for(let i=0;i<(days||7);i++){const d=S().days[E.keyOffset(-i)];if(d&&d.mob)s+=+d.mob.sec||0}return Math.round(s/60)};
  E.MOB_GOAL=10;   /* minutes a week: more than that adds little */
  /* the self-check: ankles in cm each side, overhead yes or no, each hip yes or no */
  E.mobChecks=()=>store().checks;
  E.mobCheckDue=function(){const c=store().checks,l=c[c.length-1];return !l||E.daysBetween(l.k,E.dkey())>=14};
  E.mobCheckSave=function(o){
    const c=store().checks,n=x=>x==null||!isFinite(+x)?null:Math.max(0,Math.min(25,Math.round(+x*2)/2)),b=x=>x==null?null:x?1:0;
    const r={k:E.dkey(),al:n(o.al),ar:n(o.ar),ov:b(o.ov),hl:b(o.hl),hr:b(o.hr)};
    if(c.length&&c[c.length-1].k===r.k)c.pop();
    c.push(r);if(c.length>60)c.shift();E.save();return r;
  };
})(HS.E);
})();
