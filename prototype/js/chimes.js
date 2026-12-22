/* chimes.js: the nudge sounds, made from nothing (no recordings, no Web Audio nodes: plain arithmetic on a buffer).
   One piece of code does two jobs: the app plays it for the preview in Settings, and tools/sound/render.js writes the very same samples to
   WAV files for Android's notification channels (res/raw). So what you audition is what the phone plays.

   Design (the "earcon grammar"): the SHAPE of the sound says what it wants, before you look at the screen.
     meal   rising triad, the last note held         "come and eat"
     water  two notes falling, the second softer      "a drop"
     train  two quick hits, then a jump up           "get up and go"
     day    a bigger rising run with a sparkle      "level up / day's ending"
   Five voices (packs) play the same grammar in different clothes. Since version 0.15 there is a sixth, Signature, where every kind is its own thing you know from life:
     meal a pan and a dinner bell, water bubbles, train drum and iron, rehab a slow breath and two soft bars, sleep a music box winding down, day a run of bells and a blade.
   Each kind of reminder can take its sound from a different pack. The five older packs have four files: rehab borrows train and sleep borrows day. Every sound is under 1.4 s, mono, with a gentle tail, and levelled to the same loudness. */
(function(){
'use strict';
const root=typeof window!=='undefined'?window:globalThis;
const HS=root.HS=root.HS||{};
const C=HS.chimes={};
const SR=32000,TAU=Math.PI*2,MAXLEN=1.4;
C.SR=SR;
const hz=(f0,st)=>f0*Math.pow(2,st/12);
const rng=seed=>{let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}};
const buf=sec=>new Float32Array(Math.max(1,Math.ceil(sec*SR)));
const mixIn=(out,src,at,g)=>{const o=Math.round(at*SR);for(let i=0;i<src.length&&o+i<out.length;i++)out[o+i]+=src[i]*g};
/* a short raised-cosine rise so no voice starts with a click */
const atk=(t,a)=>t>=a?1:.5-.5*Math.cos(Math.PI*t/a);

/* ---------- voices ---------- */
/* glass bell: a few inharmonic partials that die at different speeds, plus a slightly detuned twin for shimmer */
function bell(f,dur,o){
  o=o||{};const out=buf(dur),R=o.ratios||[1,2,2.76,5.4],A=o.amps||[1,.28,.36,.14],tau=dur/(o.decay||4.2);
  for(let k=0;k<R.length;k++){
    for(let tw=0;tw<2;tw++){
      const fr=f*R[k]*(tw?1.0018:1);if(fr>SR*.45)continue;
      const tk=tau/(1+k*.9),ph=tw*1.3;
      for(let i=0;i<out.length;i++){const t=i/SR;out[i]+=A[k]*(tw?.45:.55)*Math.sin(TAU*fr*t+ph)*Math.exp(-t/tk)*atk(t,.003)}
    }
  }
  return out;
}
/* plucked string (Karplus-Strong with a fractional delay, so the pitch is exact) */
function pluck(f,dur,o){
  o=o||{};const out=buf(dur),r=rng(o.seed||7),D=SR/f-.5,N=Math.max(2,Math.floor(D)),fr=D-N,ap=(1-fr)/(1+fr),line=new Float32Array(N);
  let lp=0;const bright=o.bright==null?.55:o.bright;
  for(let i=0;i<N;i++){const n=r()*2-1;lp+=(n-lp)*bright;line[i]=lp*1.6}
  const g=Math.exp(-1/(f*(dur/(o.decay||3.4))));let idx=0,prev=0,x1=0,y1=0;
  for(let i=0;i<out.length;i++){
    const x=line[idx];let y=.5*(x+prev)*g;prev=x;
    const yy=ap*(y-y1)+x1;x1=y;y1=yy;line[idx]=yy;idx=(idx+1)%N;
    out[i]=x*atk(i/SR,.0015);
  }
  /* the pick: a tiny noisy click at the start */
  const nr=rng(3);for(let i=0;i<Math.min(out.length,Math.round(.004*SR));i++)out[i]+=(nr()*2-1)*.35*Math.exp(-i/(.0012*SR));
  return out;
}
/* marimba / mallet: a bar tuned to 1 : 4 : 10, a soft knock on top */
function mallet(f,dur,o){
  o=o||{};const out=buf(dur),R=[1,3.99,9.9],A=[1,.38,.1],T=[dur/4.2,dur/11,dur/26],r=rng(o.seed||11);
  for(let k=0;k<3;k++){const fr=f*R[k];if(fr>SR*.45)continue;for(let i=0;i<out.length;i++){const t=i/SR;out[i]+=A[k]*Math.sin(TAU*fr*t)*Math.exp(-t/T[k])*atk(t,.0015)}}
  let lp=0;for(let i=0;i<Math.round(.012*SR)&&i<out.length;i++){lp+=((r()*2-1)-lp)*.25;out[i]+=lp*.5*Math.exp(-i/(.0035*SR))}
  return out;
}
/* wadaiko: a body that falls in pitch, a slap of skin in the range phone speakers can really play, a little drive for upper harmonics */
function drum(f,dur,o){
  o=o||{};const out=buf(dur),r=rng(o.seed||5),drop=o.drop||2.6;let ph=0,lp=0;
  for(let i=0;i<out.length;i++){
    const t=i/SR,fr=f*(1+(drop-1)*Math.exp(-t/.028));ph+=TAU*fr/SR;
    const body=Math.sin(ph)*Math.exp(-t/(dur/4.6))+.35*Math.sin(ph*2.01)*Math.exp(-t/(dur/9));
    lp+=((r()*2-1)-lp)*.45;const slap=lp*Math.exp(-t/.012)*1.1;
    out[i]=Math.tanh(1.7*(body+slap))*atk(t,.001);
  }
  return out;
}
/* wooden block / rim: two quick partials and a click */
function block(f,dur,o){
  o=o||{};const out=buf(dur),r=rng(o.seed||9);let lp=0;
  for(let i=0;i<out.length;i++){
    const t=i/SR;lp+=((r()*2-1)-lp)*.5;
    out[i]=(Math.sin(TAU*f*t)*Math.exp(-t/.05)+.6*Math.sin(TAU*f*2.42*t)*Math.exp(-t/.03)+lp*.5*Math.exp(-t/.004))*atk(t,.0008);
  }
  return out;
}
/* the sound of a blade leaving its sheath: noise through a band that sweeps up (or down) */
function shing(dur,o){
  o=o||{};const out=buf(dur),r=rng(o.seed||21),f0=o.from||1600,f1=o.to||8200,Q=o.q||5.5;let lo=0,bp=0;
  for(let i=0;i<out.length;i++){
    const t=i/SR,u=Math.min(1,t/(dur*.85)),fc=f0*Math.pow(f1/f0,u),ff=2*Math.sin(Math.PI*fc/SR),n=r()*2-1;
    lo+=ff*bp;const hi=n-lo-bp/Q;bp+=ff*hi;
    const env=Math.pow(Math.sin(Math.PI*Math.min(1,t/dur)*.5+Math.PI*.5*0),1)*Math.exp(-3*t/dur)*atk(t,.012);
    out[i]=bp*env*(o.gain||.9);
  }
  return out;
}
/* a pan on the stove: hiss with little crackles in it */
function sizzle(dur){
  const out=buf(dur),r=rng(77);let lp=0,hp=0,pop=0;
  for(let i=0;i<out.length;i++){
    const t=i/SR,n=r()*2-1;lp+=(n-lp)*.55;hp+=(lp-hp)*.16;if(r()<.0022)pop=1;pop*=.985;
    out[i]=(lp-hp)*(.55+pop*1.5*r())*Math.pow(1-t/dur,1.5)*atk(t,.02);
  }
  return out;
}
/* a drop or bubble: the pitch runs up as it closes */
function bubble(f,dur,o){
  o=o||{};const out=buf(dur);let ph=0;
  for(let i=0;i<out.length;i++){const t=i/SR,fr=f*(1+(o.up||1.5)*(1-Math.exp(-t/.045)));ph+=TAU*fr/SR;out[i]=(Math.sin(ph)+.16*Math.sin(2*ph))*Math.exp(-t/(o.tau||.055))*atk(t,.004)}
  return out;
}
/* breath: soft noise that swells and goes */
function breath(dur){
  const out=buf(dur),r=rng(91);let a=0,b=0;
  for(let i=0;i<out.length;i++){const t=i/SR,u=t/dur,k=.04+.10*Math.sin(Math.PI*u);a+=((r()*2-1)-a)*k;b+=(a-b)*k;out[i]=b*Math.pow(Math.sin(Math.PI*Math.min(1,u)),1.3)*3.2}
  return out;
}
/* a charge: a tone and air that climb together */
function charge(f0,f1,dur){
  const out=buf(dur),r=rng(55);let ph=0,lo=0,bp=0;
  for(let i=0;i<out.length;i++){const t=i/SR,u=t/dur,f=f0*Math.pow(f1/f0,u*u);ph+=TAU*f/SR;const ff=2*Math.sin(Math.PI*Math.min(9000,f*3)/SR),n=r()*2-1;lo+=ff*bp;const hi=n-lo-bp*.3;bp+=ff*hi;
    out[i]=(.55*Math.sin(ph)+.25*Math.sin(ph*2)+bp*.35)*u*u*atk(t,.01)*(1-Math.pow(u,14))}
  return out;
}
/* ---------- space ---------- */
function reverb(x,wet,size){
  const sc=SR/44100,ct=[1116,1188,1277,1356,1422,1491].map(v=>Math.round(v*sc*(size||1))),ap=[556,441].map(v=>Math.round(v*sc)),out=new Float32Array(x.length);
  const combs=ct.map(n=>({b:new Float32Array(n),i:0,s:0})),fb=.8,damp=.32;
  const aps=ap.map(n=>({b:new Float32Array(n),i:0}));
  for(let n=0;n<x.length;n++){
    let acc=0;const inp=x[n]*.2;
    for(const c of combs){const y=c.b[c.i];c.s=y*(1-damp)+c.s*damp;c.b[c.i]=inp+c.s*fb;c.i=(c.i+1)%c.b.length;acc+=y}
    for(const a of aps){const y=a.b[a.i],z=acc+y*.5;a.b[a.i]=z;acc=y-acc*.5;a.i=(a.i+1)%a.b.length}
    out[n]=x[n]+acc*wet;
  }
  return out;
}
/* ---------- the five voices ---------- */
/* a note list is [time, semitone, length, loudness] */
const NOTES={
  meal:[[0,0,.3,.7],[.11,4,.3,.85],[.22,7,1.0,1]],
  water:[[0,12,.5,1],[.14,7,.9,.62]],
  train:[[0,0,.25,1],[.1,0,.25,1],[.2,7,.8,1.05]],
  day:[[0,0,.3,.7],[.11,5,.3,.85],[.22,12,.95,1],[.4,19,.8,.4]]
};
const iv=(cat,over)=>over&&over[cat]?over[cat]:NOTES[cat];
function tonal(voice,f0,over,o){
  return cat=>{
    const out=buf(MAXLEN);
    iv(cat,over).forEach((n,i)=>mixIn(out,voice(hz(f0,n[1]),n[2],Object.assign({seed:i+3},o)),n[0],n[3]));
    return out;
  };
}
const PACKS={
  own:{name:'Signature',tag:'Six sounds, one for each kind.',wet:.2,size:1,make:cat=>{
    const out=buf(MAXLEN),put=(x,t,g)=>mixIn(out,x,t,g),iron=(f,t,d,g)=>put(bell(f,d,{ratios:[1,1.51,2.33,3.17,4.61,6.35],amps:[1,.8,.7,.5,.4,.25],decay:6}),t,g);
    if(cat==='meal'){put(sizzle(.62),0,.75);put(block(1250,.16),.12,.75);put(block(1500,.16),.24,.9);put(bell(1568,.5,{decay:5}),.40,.8);put(bell(2093,.95,{decay:4}),.55,1)}
    else if(cat==='water'){[[430,0,1],[640,.13,.8],[520,.24,.65],[900,.36,.95]].forEach(b=>put(bubble(b[0],.3),b[1],b[2]));put(bell(1760,.8,{ratios:[1,2.01],amps:[1,.12],decay:4.5}),.44,.28)}
    else if(cat==='train'){put(drum(190,.35),0,1);put(drum(190,.35),.15,1);put(charge(170,900,.34),.27,.75);iron(620,.60,.75,.75);put(drum(150,.75),.60,1.1)}
    else if(cat==='rehab'){put(breath(1.1),0,1);put(mallet(523.3,.7),0,.75);put(mallet(784,1.0),.34,.85)}
    else if(cat==='sleep'){[[2093,0],[1568,.17],[1318.5,.36],[1046.5,.58]].forEach((n,i)=>put(bell(n[0],.75,{ratios:[1,3.0,5.9],amps:[1,.16,.06],decay:3.6}),n[1],1-i*.12))}
    else{[784,988,1175,1568].forEach((f,i)=>put(bell(f,.45,{decay:5}),i*.07,.6+i*.1));put(shing(.4,{from:1500,to:9500}),.22,.55);put(bell(2349,.95,{decay:4}),.36,.8);put(bell(3136,.8,{decay:5}),.44,.35)}
    return out}},
  system:{name:'System',tag:'Glass bell. The quest chime.',wet:.2,size:1,
    make:tonal(bell,1046.5,{day:[[0,0,.3,.7],[.11,5,.3,.85],[.22,12,1.0,1],[.4,24,.8,.3]]},{})},
  koto:{name:'Koto',tag:'A plucked string. Calm and clean.',wet:.18,size:1.1,
    make:tonal(pluck,587.3,{meal:[[0,0,.5,.8],[.13,3,.5,.9],[.26,7,1.1,1]],water:[[0,12,.6,1],[.16,8,1.0,.65]],day:[[0,0,.5,.7],[.12,5,.5,.85],[.24,12,1.2,1],[.42,15,.9,.45]]},{decay:3.1})},
  spark:{name:'Spark',tag:'Marimba pops. Bright and playful.',wet:.14,size:.9,
    make:tonal(mallet,523.3,{meal:[[0,0,.3,.75],[.09,4,.3,.9],[.18,7,.9,1]],day:[[0,0,.3,.7],[.08,4,.3,.8],[.16,7,.3,.9],[.24,12,1.0,1]]},{})},
  taiko:{name:'Taiko',tag:'Drum and wood. Hits you wake up to.',wet:.13,size:.9,make:cat=>{
    const out=buf(MAXLEN);
    if(cat==='meal'){mixIn(out,block(1500,.2),0,.7);mixIn(out,block(1500,.2),.12,.8);mixIn(out,drum(210,.9),.25,1)}
    else if(cat==='water'){mixIn(out,block(1700,.25),0,.9);mixIn(out,block(1050,.4),.15,.7)}
    else if(cat==='train'){mixIn(out,drum(205,.4),0,.9);mixIn(out,drum(205,.4),.13,.95);mixIn(out,block(2200,.2),.27,.7);mixIn(out,drum(175,.9),.31,1.1)}
    else{[0,.07,.14,.2,.25,.29].forEach((t,i)=>mixIn(out,block(1100+i*180,.18),t,.35+i*.08));mixIn(out,drum(200,1.0),.34,1.1);mixIn(out,bell(1568,.9,{decay:5}),.34,.25)}
    return out}},
  blade:{name:'Blade',tag:'Steel leaving its sheath. Sharp and focused.',wet:.2,size:1,make:cat=>{
    const out=buf(MAXLEN),ring=(f,t,d,g)=>mixIn(out,bell(f,d,{ratios:[1,2.32,4.07,6.2],amps:[1,.5,.3,.18],decay:4.6}),t,g);
    if(cat==='meal'){mixIn(out,shing(.26),0,.85);ring(1318,.2,.4,.55);ring(1661,.31,.4,.65);ring(1976,.42,1.0,.8)}
    else if(cat==='water'){mixIn(out,shing(.22,{from:7000,to:1800,q:4}),0,.55);ring(2637,.04,.5,.6);ring(1976,.2,.9,.42)}
    else if(cat==='train'){mixIn(out,shing(.12,{from:2200,to:9000}),0,.9);mixIn(out,shing(.12,{from:2200,to:9000,seed:33}),.11,.95);ring(880,.2,.3,.6);ring(1318,.26,.9,.8)}
    else{mixIn(out,shing(.38,{from:1400,to:9500}),0,.8);ring(1318,.18,.4,.5);ring(1760,.3,.4,.6);ring(2637,.42,1.0,.8);ring(5274,.55,.8,.18)}
    return out}}
};
C.PACKS=PACKS;
C.ORDER=['own','system','koto','taiko','blade','spark'];
C.CATS=[{id:'meal',name:'Food',nudge:'Meal nudges'},{id:'water',name:'Water',nudge:'Water nudges'},{id:'train',name:'Training',nudge:'Training nudges'},{id:'rehab',name:'Rehab',nudge:'Rehab nudges'},{id:'sleep',name:'Bedtime',nudge:'Bedtime nudges'},{id:'day',name:'Day',nudge:'Day nudges'}];
/* the sound a slot makes: which family it belongs to */
C.CAT_OF_SLOT={breakfast:'meal',lunch:'meal',dinner:'meal',water:'water',midwater:'water',rehab:'rehab',gym:'train',weigh:'day',spark:'day',clear:'day',bed:'sleep',weak:'day'};
/* the older packs have no sound of their own for the two newer kinds */
const LENT={rehab:'train',sleep:'day'};
C.catIn=(pack,cat)=>pack==='own'?cat:LENT[cat]||cat;
C.file=(pack,cat)=>'hs_'+pack+'_'+C.catIn(pack,cat)+'.wav';
/* every file there is, once: [pack, kind] */
C.FILES=[].concat.apply([],C.ORDER.map(p=>C.CATS.filter(c=>C.catIn(p,c.id)===c.id).map(c=>[p,c.id])));
C.channel=(pack,cat)=>'hs-'+pack+'-'+cat;

/* ---------- finishing: no DC, a soft ceiling, the same loudness everywhere, a clean tail ---------- */
const TARGET=.15,CEIL=.708;   /* about -16 dBFS as a phone speaker plays it; peaks at most -3 dBFS */
/* loudness as a small phone speaker delivers it: below about 300 Hz (where a drum lives) almost nothing comes out, so it does not count */
C.loudness=function(x){
  const a=Math.exp(-TAU*300/SR);let p1=0,q1=0,p2=0,q2=0,s=0,c=0;
  const lim=Math.min(x.length,Math.round(.8*SR));
  for(let i=0;i<lim;i++){
    const v=x[i];q1=a*(q1+v-p1);p1=v;const w=q1;q2=a*(q2+w-p2);p2=w;
    if(Math.abs(q2)>.002){s+=q2*q2;c++}
  }
  return Math.sqrt(s/Math.max(1,c));
};
function finish(x){
  const n=x.length,end=Math.min(n,Math.round(MAXLEN*SR));
  const y=new Float32Array(end);let px=0,py=0;
  for(let i=0;i<end;i++){const v=x[i];py=v-px+.995*py;px=v;y[i]=py}   /* one-pole high-pass near 25 Hz */
  for(let pass=0;pass<3;pass++){
    const g=TARGET/Math.max(1e-6,C.loudness(y));
    for(let i=0;i<end;i++)y[i]=Math.tanh(y[i]*g*1.1)/Math.tanh(1.1);
    let pk=0;for(let i=0;i<end;i++)pk=Math.max(pk,Math.abs(y[i]));
    if(pk>CEIL){const g2=CEIL/pk;for(let i=0;i<end;i++)y[i]*=g2}
    else if(pass<2&&pk<CEIL*.97){continue}
  }
  let pk=0;for(let i=0;i<end;i++)pk=Math.max(pk,Math.abs(y[i]));
  if(pk>CEIL){const g2=CEIL/pk;for(let i=0;i<end;i++)y[i]*=g2}
  const fade=Math.round(.14*SR);for(let i=0;i<fade;i++){const k=end-1-i;if(k>=0)y[k]*=.5-.5*Math.cos(Math.PI*i/fade)}
  /* trim silence at the very end so the file is no longer than the sound */
  let last=end-1;while(last>0&&Math.abs(y[last])<.0008)last--;
  return y.subarray(0,Math.min(end,last+Math.round(.04*SR)));
}
C.render=function(pack,cat){
  const p=PACKS[pack]||PACKS.system;
  return finish(reverb(p.make(C.catIn(PACKS[pack]?pack:'system',cat)),p.wet,p.size));
};
/* a plain 16-bit mono WAV, as bytes */
C.wav=function(samples){
  const n=samples.length,b=new Uint8Array(44+n*2),v=new DataView(b.buffer),w=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};
  w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,SR,true);v.setUint32(28,SR*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){const s=Math.max(-1,Math.min(1,samples[i]));v.setInt16(44+i*2,Math.round(s<0?s*32768:s*32767),true)}
  return b;
};

/* ---------- playing it in the app (the preview) ---------- */
let ctx=null,cache={},cur=null;
C.play=function(pack,cat){
  try{
    const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return false;
    if(!ctx)ctx=new AC();if(ctx.state==='suspended')ctx.resume();
    const k=pack+'/'+cat;
    if(!cache[k]){const s=C.render(pack,cat),ab=ctx.createBuffer(1,s.length,SR);ab.getChannelData(0).set(s);cache[k]=ab}
    if(cur){try{cur.stop()}catch(e){}}
    const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=cache[k];g.gain.value=1;src.connect(g);g.connect(ctx.destination);src.start();cur=src;
    return true;
  }catch(e){return false}
};
})();
