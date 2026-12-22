/* world.js: the big food table (foods-world.js: dishes and ingredients from USDA, packaged foods from Open Food Facts), loaded only when food is searched for.
   The owner's own table and own labels always come first. A food that is used is copied into the saved data, so a logged day never depends on this file.
   No screen code here. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,W=E.world={state:'none',n:0};
let L=[],H=[],vocab=null,wait=[];
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').replace(/[^a-z0-9%.]+/g,' ').replace(/\.(?!\d)/g,' ').trim();
W.norm=norm;
/* words the owner may type for what the tables call something else */
const SYN={burger:'hamburger',burgers:'hamburger',curd:'yogurt',dahi:'yogurt',brinjal:'eggplant',aubergine:'eggplant',ladyfinger:'okra',bhindi:'okra',capsicum:'pepper',prawn:'shrimp',prawns:'shrimp',maida:'flour',coriander:'cilantro',aloo:'potato',palak:'spinach',gobi:'cauliflower',
  gobhi:'cauliflower',matar:'peas',mutton:'goat',groundnut:'peanut',groundnuts:'peanut',courgette:'zucchini',crisps:'chips',icecream:'ice cream',softdrink:'soft drink',colddrink:'soft drink',rajma:'kidney beans',chana:'chickpeas',murgh:'chicken',
  anda:'egg',doodh:'milk',chawal:'rice',makhan:'butter',shakarkandi:'sweet potato',mushrooms:'mushroom',fries:'french fries',donut:'doughnut',donuts:'doughnut',coke:'coca cola',maggie:'maggi',mcd:'mcdonalds',yoghurt:'yogurt',omelette:'omelet',biriyani:'biryani',briyani:'biryani'};
/* small slices with a breath between them, so a sheet that is moving keeps moving (slice = lines at a time, 0 = all at once) */
function ready(slice){
  const own=new Set(Object.keys(HS.DB).concat(Object.keys(HS.ALIAS||{})).map(n=>n.toLowerCase())),raw=HS.WORLD_RAW,l2=[],h2=[];let at=0;
  HS.WORLD_RAW=null;
  const done=()=>{L=l2;H=h2;W.n=L.length;W.state='ready';const q=wait;wait=[];q.forEach(f=>{try{f(true)}catch(e){console.error(e)}})};
  (function step(){
    let n=0;
    while(at<raw.length){
      let e=raw.indexOf('\n',at);if(e<0)e=raw.length;
      const l=raw.slice(at,e);at=e+1;
      const a=l.indexOf('|'),b=l.indexOf('|',a+1);
      if(l&&(b>a+1||!own.has(l.slice(0,a).toLowerCase()))){l2.push(l);h2.push(' '+norm(l.slice(0,a))+' '+norm(l.slice(a+1,b))+' ')}
      if(slice&&++n>=slice){setTimeout(step,4);return}
    }
    done();
  })();
}
/* fetch the table once; the promise says whether it is there */
W.load=function(){
  if(W.state==='ready')return Promise.resolve(true);
  const p=new Promise(res=>wait.push(res));
  if(W.state==='loading')return p;
  W.state='loading';
  if(HS.WORLD_RAW){ready(0);return p}
  if(typeof document==='undefined'){W.state='none';wait.splice(0).forEach(f=>f(false));return p}
  HS.worldReady=()=>ready(400);
  const s=document.createElement('script');s.src=HS.WORLD_SRC||(document.querySelector('script[src^="js/"]')?'js/foods-world.js':'foods-world.js');s.async=true;
  s.onerror=()=>{W.state='none';s.remove();wait.splice(0).forEach(f=>f(false))};
  document.head.appendChild(s);
  return p;
};
/* one line as a food, in the same shape as every other food */
const TREAT=/s/,OUT=/o/;
W.at=function(i){
  const l=L[i];if(!l)return null;
  const t=l.split('|'),v=t[5].split(','),n=HS.NUT_COLS.map((c,j)=>+v[j]||0),fl=t[4].slice(2);
  const f=HS.mkRow({name:t[1]?t[0]+' \u00B7 '+t[1]:t[0],unit:t[2],ug:+t[3]||100,sugar:TREAT.test(fl),out:OUT.test(fl),tier:'W',src:t[4][0],note:'',n:n});
  f.i=i;return f;
};
/* distance of one slip (a letter added, lost, changed or two swapped) or, for long words, two */
function near(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  const m=a.length,n=b.length;let pp=null,p=Array.from({length:n+1},(_,j)=>j);
  for(let i=1;i<=m;i++){const c=[i];let lo=i;
    for(let j=1;j<=n;j++){let x=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(pp&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])x=Math.min(x,pp[j-2]+1);c[j]=x;if(x<lo)lo=x}
    if(lo>max)return max+1;pp=p;p=c}
  return p[n];
}
function words(){
  if(vocab)return vocab;
  const c=new Map();H.forEach(h=>h.split(' ').forEach(w=>{if(w.length>3&&!/\d/.test(w))c.set(w,(c.get(w)||0)+1)}));
  Object.keys(HS.DB).forEach(n=>norm(n).split(' ').forEach(w=>{if(w.length>3)c.set(w,(c.get(w)||0)+40)}));
  vocab=Array.from(c.entries());return vocab;
}
/* the word that was probably meant */
W.fix=function(w){
  if(w.length<4)return w;
  const max=w.length>=7?2:1;let best=null,bs=-1e9;
  words().forEach(x=>{if(x[1]<6)return;const d=near(w,x[0],max);if(d<=max){const s=Math.log(x[1]+1)-d*4-(x[0][0]===w[0]?0:3);if(s>bs){bs=s;best=x[0]}}});
  return best||w;
};
const ODD=/ (back|tail|neck|meatless|giblets|gizzard|feet|wing tip|eel|pickled|pike|carp|malted|evaporated|dressing|glutinous|dry mix|dried|canned|raw|separable|bones?|skin) /,PLAIN=/ (breast|curry|cooked|boiled|grilled|whole|plain|fresh|greek|garden|cheese|tandoori|masala) /;
function run(tk,limit){
  const out=[],q=tk.join(' '),full=' '+q+' ',first=' '+tk[0],heads=[q,q+'s',q+'es',q.replace(/s$/,''),q.replace(/es$/,'')];
  for(let i=0;i<H.length;i++){
    const h=H[i];let s=0,ok=true;
    for(let k=0;k<tk.length;k++){
      const w=tk[k];let p=h.indexOf(' '+w);
      if(p<0){if(w.length<4||h.indexOf(w)<0){ok=false;break}s-=8}
      else{const e=h[p+1+w.length];s+=e===' '?6:e==='s'?5:1}
    }
    if(!ok)continue;
    const fl=L[i];const c=fl.indexOf('|');
    s+=(+fl[fl.lastIndexOf('|',fl.lastIndexOf('|')-1)+2]||0)*1.1;
    const bare=fl[c+1]==='|';
    if(h.indexOf(first)===0)s+=bare?9:7;
    if(h.indexOf(full)===0)s+=6;
    if(bare)s+=tk.length<2?6:3;
    if(bare&&c===q.length)s+=6;   /* the plain name itself, before its kinds */
    const e=fl.indexOf(',');if(heads.indexOf(fl.slice(0,e>0&&e<c?e:c).toLowerCase())>=0)s+=7;   /* "Pizza, cheese, ..." is a pizza, "Pizza rolls" is not */
    s-=c*(bare?.1:.16)+(fl.slice(0,c).split(',').length-1)*(bare?.7:1.6);
    if(bare&&tk.length<2){if(ODD.test(h))s-=/ (dressing|dried|meatless|tail) /.test(h)?18:7;if(PLAIN.test(h))s+=4}   /* one word asked: what people eat, before the odd parts of it */
    out.push([s,i]);
  }
  out.sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
  return out.slice(0,limit).map(x=>x[1]);
}
/* the foods that fit what was typed, best first. Returns indexes; W.at(i) gives the food. */
W.search=function(q,limit){
  if(W.state!=='ready')return[];
  limit=limit||12;
  let tk=norm(q).split(' ').filter(w=>w&&!/^(a|an|of|the|with|and|some)$/.test(w));if(!tk.length)return[];
  let r=run(tk,limit);W.fixed=null;
  /* the table's own word for it, shown side by side with what was typed */
  const sy=norm(tk.map(w=>SYN[w]||w).join(' ')).split(' ');
  if(sy.join()!==tk.join()){const b=run(sy,limit),m=[];for(let i=0;i<limit;i++)[b[i],r[i]].forEach(x=>{if(x!==undefined&&m.indexOf(x)<0)m.push(x)});r=m.slice(0,limit)}
  if(r.length<3){
    const fx=tk.map(w=>SYN[w]||(w.length>3?W.fix(w):w));
    if(fx.join()!==tk.join()){const b=run(norm(fx.join(' ')).split(' '),limit).filter(i=>r.indexOf(i)<0);if(b.length){if(!r.length)W.fixed=fx.join(' ');r=b.concat(r).slice(0,limit)}}
  }
  return r;
};
/* using a food keeps a copy in the saved data under its own name */
W.use=function(i){
  const f=W.at(i);if(!f)return null;
  const s=E.S();
  if(HS.DB[f.name])f.name+=' (packed)';
  if(!s.custom[f.name]){delete f.i;s.custom[f.name]=f}
  return s.custom[f.name];
};
W.best=function(q){const r=W.search(q,1);return r.length?W.at(r[0]):null};
})();
