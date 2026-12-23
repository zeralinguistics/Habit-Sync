/* ui-plate.js: logging a meal, one list since version 0.14. A search field, then one list: what is on the plate, the whole meals you would repeat, and the foods you most
   likely ate, each with the amount you usually take. A tap on a row puts it on the plate and the row itself turns into minus and plus, where it is. The name of a food
   that is on the plate opens its amount and its facts. The one button says what is being logged. No tabs, no second mode. Loads after ui-sheets.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
const E=HS.E,F=HS.fx,U=HS.ui;
const esc=U.esc,fmt=U.fmt,cap=U.cap,$=U.$,A=U.act,IC=U.IC;
const r1=x=>x>=100?Math.round(x):Math.round(x*10)/10;
const PX=2,MAXG=800,MAIN=['breakfast','lunch','dinner'];
let rulerTimer=null;
/* one small line picture per meal: sunrise, sun, moon, a piece of fruit */
const MEAL_IC={breakfast:'<path d="M3 17h18M6.5 17a5.5 5.5 0 0 1 11 0M12 5v3M4.6 9.6l1.9 1.9M19.4 9.6l-1.9 1.9"/>',lunch:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',dinner:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',snack:'<path d="M12 8c-3-3-8-1-8 4 0 4 3 8 5.5 8 1 0 1.7-.5 2.5-.5s1.5.5 2.5.5c2.500 0 5.500-4 5.500-8 0-5-5-7-8-4z"/><path d="M12 8c0-2 1-3.500 3-4"/>'};
const SNACKS=['Banana','Apple','Orange','Dates','Almonds','Peanuts, roasted','Roasted chana','Makhana, roasted','Curd','Milk','Boiled egg','Egg white','Oats with milk','Protein bar (20 g protein)','Protein bar (10 g protein)','Plant protein powder (1 scoop)','Peanut butter','Grapes','Guava','Pineapple','Mango','Pomegranate','Sapota (chikoo)','Muskmelon','Papaya','Watermelon','Mixed fruits','Coconut water','Bread, butter, jam','Whey protein (1 scoop)','Sattu drink','Tea (no sugar)','Black tea or coffee'];
const on=()=>!!(U.sh&&U.sh.type==='plate');
/* ten grams and more need no decimal: the line stays whole beside the minus and plus */
const pg=v=>v>=10?Math.round(v):r1(v);
function items(){const m=U.sh.meal;return E.day().items.map((it,ix)=>({it:it,ix:ix})).filter(o=>o.it.meal===m&&E.food(o.it.name))}
const ixOf=name=>{const l=items().filter(o=>o.it.name===name);if(!l.length)return -1;const own=l.filter(o=>!o.it.hc);return(own.length?own:l)[(own.length?own:l).length-1].ix};
const gOf=name=>items().reduce((a,o)=>o.it.name===name?a+o.it.g:a,0);
const kcalOf=l=>Math.round(l.reduce((a,x)=>{const f=E.food(x.name);return a+(f?E.nut(f,x.g).k:0)},0));

U.plateSheet=function(meal){
  U.sh={type:'plate',meal:meal,edit:-1,combo:0,last:0,rulerUser:false,q:'',amt:E.usualAmounts(meal)};
  const d=E.day();
  U.openSheet(meal==='snack'?'Snack':cap(meal),
    `<div class="ml"><div class="ml-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg><input id="mIn" type="text" enterkeyhint="done" autocomplete="off" autocapitalize="none" aria-label="Search or type what you ate" placeholder="What did you eat? 2 chapati, dal"><button data-a="mClear" id="mX" aria-label="Clear" hidden>×</button></div>
      <div class="ml-l" id="rows"></div></div>`,
    `<div class="ml-f" id="mFoot"><p><span id="mK"></span><span id="mP"></span></p><i><u id="pbK"></u></i><i class="p"><u id="pbP"></u></i></div>
     <button class="btn" data-a="mealDone" id="mGo"></button><button class="btn ghost" data-a="mealSkip" id="mSkip">Skip ${meal}</button>`,{full:true,col:true});
  /* the meal switcher sits in the header in place of the title, so it costs no height */
  $('#sheet .shh h2').insertAdjacentHTML('afterend',`<div class="pmeal" role="tablist" aria-label="Meal">${MAIN.concat('snack').map(m=>`<button role="tab" aria-selected="${m===meal}" data-a="pmeal:${m}" aria-label="${cap(m)}"><svg viewBox="0 0 24 24" aria-hidden="true">${MEAL_IC[m]}</svg><span class="pm-t">${cap(m)}${d.done[m]?' \u2713':d.skip[m]?' \u2013':''}</span>${d.done[m]?'<i class="pm-ok"></i>':''}</button>`).join('')}</div>`);
  $('#sheet').classList.add('pm');
  drawList();drawFoot();
  if(E.world&&E.world.state==='none')setTimeout(()=>{if(on())E.world.load()},900);   /* the big food table is fetched once the sheet stands still */
};
U.plateRedraw=function(){if(!on())return;drawList();drawFoot()};

/* from the line on Today: the plate it speaks of, with what closes the protein on top. The amount stays what it was when the sheet opened, so no row changes under the finger */
A.rescue=function(){const r=E.rescue();F.play('nav');if(!r)return U.plateSheet('snack');U.plateSheet(r.meal);U.sh.gap=r.short;drawList()};

/* ---------------- one row ---------------- */
const act=(n,g)=>esc(n)+'|'+g;
const numOf=(f,g)=>{const q=E.qtyNum(f,g);return '<b>'+q.n+'</b>'+(q.u?'<i>'+q.u+'</i>':'')};
function row(name,g,o){
  o=o||{};const f=E.food(name);if(!f)return'';
  const have=gOf(name),amt=have||g||U.sh.amt(name),n=E.nut(f,amt),sel=have&&U.sh.edit>=0&&(E.day().items[U.sh.edit]||{}).name===name;
  const text=`<span class="fo-e">${HS.emoji(name)}</span><span class="fo-n"><b>${esc(name)}</b><small><em>${esc(E.qty(f,amt))}</em> \u00B7 ${Math.round(n.k)} kcal \u00B7 ${pg(n.p)} g protein</small></span>`;
  return `<div class="fo${have?' on':''}${sel?' sel':''}" data-n="${esc(name)}" data-g="${g||''}">${have
    ?`<button class="fo-t" data-a="edit:${esc(name)}" aria-label="${esc(name)}, ${esc(E.qty(f,amt))}. Change the amount">${text}</button><span class="fo-s"><button data-a="pstep:${esc(name)}:-1" aria-label="Less ${esc(name)}">\u2212</button><button class="fo-q" data-a="edit:${esc(name)}" aria-label="${esc(E.qty(f,amt))}. Type or pick the amount">${numOf(f,amt)}</button><button data-a="pstep:${esc(name)}:1" aria-label="More ${esc(name)}">+</button></span>`
    :`<button class="fo-t" data-a="${o.res?'sugadd':'add'}:${act(name,amt)}" aria-label="Add ${esc(name)}, ${esc(E.qty(f,amt))}">${text}<i class="fo-p">+</i></button>`}</div>${sel?editor():''}`;
}
/* a food from the big table: the name, whose it is, and one serving in numbers */
function wrow(i,amtOf){
  const f=E.world.at(i);if(!f)return'';
  const c=f.name.indexOf(' \u00B7 '),nm=c<0?f.name:f.name.slice(0,c),br=c<0?'':f.name.slice(c+3),g=amtOf(f)||f.ug,n=E.nut(f,g);
  return `<div class="fo wld"><button class="fo-t" data-a="wadd:${i}|${g}" aria-label="Add ${esc(f.name)}"><span class="fo-e">${HS.emoji(nm)}</span><span class="fo-n"><b>${esc(nm)}</b><small><em>${esc(E.qty(f,g))}</em> \u00B7 ${Math.round(n.k)} kcal \u00B7 ${pg(n.p)} g protein</small>${br?'<small>'+esc(br)+'</small>':''}</span><i class="fo-p">+</i></button></div>`;
}
/* a whole meal in one tap: the last one, today's mess plate, a saved one */
function mealRow(a,t,l,extra){
  const names=l.map(x=>x.name.replace(/ \(.*/,'')),k=kcalOf(l);
  return `<div class="fo whole"><button class="fo-t" data-a="${a}"><span class="fo-e">${HS.emoji((l[0]||{}).name||'')}</span><span class="fo-n"><b>${esc(t)}</b><small><em>${fmt(k)} kcal</em> \u00B7 ${esc(names.slice(0,3).join(', ').toLowerCase())}${names.length>3?' +'+(names.length-3):''}</small></span><i class="fo-p">+</i></button>${extra||''}</div>`;
}

/* ---------------- the list ---------------- */
function drawList(){
  if(!on())return;
  const sh=U.sh,el=$('#rows');if(!el)return;
  $('#mX').hidden=!sh.q;
  if(sh.q)return drawFound(el);
  const meal=sh.meal,its=items(),seen=new Set();let h='';
  const put=(n,g,o)=>{if(seen.has(n)||!E.food(n))return'';seen.add(n);return row(n,g,o)},part=(t,x)=>x?`<h3>${t}</h3>${x}`:'';
  h+=its.map(o=>put(o.it.name)).join('');
  let whole='';
  if(!its.length&&meal!=='snack'){
    const lk=E.lastMealKey(meal),l=lk?E.mealOfDay(lk,meal):[],mp=E.messPlate(meal);
    if(l.length)whole+=mealRow('qcopy','Same as '+(lk===E.keyOffset(-1)?'yesterday':'last '+meal),l);
    if(mp.length)whole+=mealRow('qmess','Mess plate',mp);
  }
  E.savedMeals().filter(m=>!m.meal||m.meal===meal).forEach(m=>{const l=m.items.filter(x=>E.food(x.name));if(l.length&&!l.every(x=>seen.has(x.name)))whole+=mealRow('qsaved:'+m.id,m.name,l,`<button class="fo-x" data-a="qsavedel:${m.id}" aria-label="Remove ${esc(m.name)}">×</button>`)});
  if(sh.gap>0&&!E.day().pAward)h+=part('Closes your protein',E.rescueOf(sh.gap,meal).map(w=>put(w.name,w.g)).join(''));
  h+=whole;
  h+=part('You usually have',E.usualFoods(meal,8).map(u=>put(u.name,u.g)).join(''));
  if(meal==='snack')h+=part('Snacks and fruit',SNACKS.map(n=>put(n)).join(''));
  else h+=part('At the mess today',HS.menuFor(meal,E.di()).map(n=>put(n)).join(''));
  const bk=E.backupFood();if(!E.day().pAward)h+=part('More protein',(bk?[bk.name]:[]).concat(E.picks(meal),['Boiled egg','Curd','Chicken breast, cooked','Paneer, plain']).map(n=>put(n)).join(''));
  h+=part('Your own foods',Object.values(E.S().custom).filter(f=>f&&f.name&&f.tier!=='W').slice(-8).reverse().map(f=>put(f.name)).join(''));
  el.innerHTML=h+tail();
}
function tail(){
  if(U.sh.saving)return '<div class="ml-save"><input id="svName" type="text" maxlength="30" placeholder="Name, e.g. My usual lunch" aria-label="Name for the saved plate"><button data-a="qsavego">Save</button><button data-a="qsavex" aria-label="Cancel">\u00D7</button></div>';
  return `<div class="ml-t">${items().length>1?'<button data-a="qsave">Save this plate</button>':''}<button data-a="customOpen">Add from a label</button></div>`;
}
/* what a typed amount means for this food */
function amount(r,f){
  if(!r)return null;
  if(r.g!=null)return r.g;
  if(r.kc!=null&&f.k100>0)return Math.round(r.kc/f.k100*100);   /* "momos 500 kcal" means 500 kcal of momos */
  if(r.units!=null)return r.units*f.ug;
  if(r.tn!=null)return f.custom&&f.k100>0?Math.round(r.tn/f.k100*100):r.tn;   /* a custom food was made from kcal, so a bare number stays kcal */
  return null;
}
const SPLIT=/,|\+|\band\b/i;
function drawFound(el){
  const sh=U.sh,parts=sh.q.split(SPLIT),r=E.parsePart(parts[parts.length-1]),name=r&&r.name;
  const many=parts.filter(p=>{const x=E.parsePart(p);return x&&x.name}).length;
  const all=many>1?`<div class="fo whole"><button class="fo-t" data-a="mAdd"><span class="fo-e">${HS.emoji('plate')}</span><span class="fo-n"><b>Add all ${many}</b><small>${esc(sh.q)}</small></span><i class="fo-p">+</i></button></div>`:'';
  if(!name){el.innerHTML=all+tail();return}
  /* the owner's own foods first, then the big table (world.js): dishes, ingredients and packaged foods from everywhere */
  const W=E.world,wl=W&&W.state==='ready'&&name.length>1?W.search(name,14):[],list=E.scoreFoods(name,sh.meal).slice(0,wl.length?6:10);
  const wait=!!W&&W.state!=='ready'&&!(W.state==='none'&&sh.wbad);   /* the big table is still on its way: nothing is "not found" yet */
  const own=list.map(f=>{const g=amount(r,f);return row(f.name,g>0?g:null,{res:true})}).join('');
  const typed=!list.length&&!wl.length&&r.kc>0?`<div class="fo"><button class="fo-t" data-a="mAdd"><span class="fo-e">${HS.emoji(name)}</span><span class="fo-n"><b>${esc(cap(name))}</b><small><em>${fmt(r.kc)} kcal</em></small></span><i class="fo-p">+</i></button></div>`:'';
  el.innerHTML=all+own+wl.map(i=>wrow(i,f=>amount(r,f))).join('')+typed+(wait?'<div class="wload" aria-label="Looking"><i></i><i></i><i></i></div>':'')
    +(wait&&!list.length?'':`<div class="ml-t"><button data-a="customOpen">${list.length||wl.length||typed?'Not here? Add from a label':'Not found. Add from a label'}</button></div>`);
  el.scrollTop=0;
  if(wait&&!sh.wq){sh.wq=1;W.load().then(there=>{const now=U.sh;if(now===sh){sh.wq=0;sh.wbad=!there}if(on()&&U.sh.q)drawList()})}
}
/* only the row that changed is drawn again, so the list never jumps under the finger */
function redo(name,pop){
  const rows=[].slice.call(document.querySelectorAll('#rows .fo[data-n]')).filter(x=>x.dataset.n===name);
  rows.forEach(x=>{const e=x.nextElementSibling;if(e&&e.classList.contains('ed'))e.remove();const t=document.createElement('template');t.innerHTML=row(name,+x.dataset.g||null,{res:!!U.sh.q});const nw=t.content.firstElementChild;if(!nw)return;x.replaceWith(t.content);
    if(pop)U.play(nw.querySelector('.fo-s')||nw.querySelector('.fo-p'),[{transform:'scale(.6)',opacity:.3},{transform:'none',opacity:1}],320,U.LIVE)});
  const k=document.querySelector('.ml-t');if(k&&!U.sh.q)k.outerHTML=tail();
  if(U.sh.edit>=0)wireRuler();
}
function drawFoot(){
  if(!on())return;
  const sh=U.sh,d=E.day(),T=E.T(),tot=E.totals(d),its=items(),left=Math.round(T.kcal-tot.k),pl=Math.round(T.protein-tot.p);
  $('#mK').textContent=left>=0?fmt(left)+' kcal left today':fmt(-left)+' kcal over today';$('#mP').textContent=pl>0?pl+' g protein to go':'Protein done';
  const bk=$('#pbK'),bp=$('#pbP');bk.style.transform='scaleX('+Math.min(1,T.kcal>0?tot.k/T.kcal:0)+')';bk.classList.toggle('over',tot.k>T.hi);bp.style.transform='scaleX('+Math.min(1,T.protein>0?tot.p/T.protein:0)+')';bp.classList.toggle('full',pl<=0);
  const go=$('#mGo'),n=its.length,k=its.reduce((a,o)=>a+E.nut(E.food(o.it.name),o.it.g).k,0),p=its.reduce((a,o)=>a+E.nut(E.food(o.it.name),o.it.g).p,0);
  go.hidden=!n;$('#mSkip').hidden=n>0||sh.meal==='snack'||!!d.done[sh.meal];
  if(n){if(!go.firstElementChild)go.innerHTML='<b></b><small><i></i> kcal \u00B7 <i></i> g protein</small>';go.firstElementChild.textContent=(d.done[sh.meal]||sh.meal==='snack')?'Done':'Log '+sh.meal;
    const i=go.querySelectorAll('i');F.countTo(i[0],k,null,350);F.countTo(i[1],p,null,350)}
}

/* ---------------- adding ---------------- */
const COMBO_MS=4500;
function added(name,back){
  const sh=U.sh,f=E.food(name),t=Date.now();sh.combo=(t-sh.last<COMBO_MS)?sh.combo+1:0;sh.last=t;
  F.play('add',{cat:f.cat,combo:sh.combo});F.vib(10);
  if(back)drawList();else redo(name,true);
  drawFoot();
}
const cut=v=>{const i=v.lastIndexOf('|');return i<0||!(parseFloat(v.slice(i+1))>0)?[v,null]:[v.slice(0,i),parseFloat(v.slice(i+1))]};
A.add=function(v){if(!on())return;const c=cut(v);if(!E.food(c[0]))return;E.addFood(c[0],c[1],U.sh.meal);added(c[0])};
/* from the search: the food goes on the plate, the field is free for the next one, and the list is back with the food on top */
A.sugadd=function(v){
  if(!on())return;const c=cut(v),inp=$('#mIn');if(!E.food(c[0]))return;
  E.addFood(c[0],c[1],U.sh.meal);
  const parts=inp.value.split(/(,|\+|\band\b)/i);parts.pop();
  inp.value=parts.join('').replace(/[,+]\s*$/,'').replace(/\s*\band\s*$/i,'').trim();U.sh.q=inp.value;added(c[0],true);
  const el=$('#rows');el.scrollTop=0;U.play([].slice.call(el.querySelectorAll('.fo[data-n]')).find(x=>x.dataset.n===c[0]),[{transform:'translateY(14px)',opacity:0},{transform:'none',opacity:1}],320,U.SOFT);
};
A.wadd=function(v){if(!on())return;const c=cut(v),f=E.world.use(+c[0]);if(f)A.sugadd(f.name+'|'+(c[1]||f.ug))};
A.mClear=function(){const i=$('#mIn');i.value='';U.sh.q='';F.play('tick',90);drawList();i.focus()};
A.mAdd=function(){
  const sh=U.sh,inp=$('#mIn'),txt=inp?inp.value.trim():'';if(!on()||!txt)return;
  const miss=[];let unnamed=false,zero=false,last=null;
  const put=(n,g)=>{E.addFood(n,g,sh.meal);last=n};
  txt.split(SPLIT).forEach(p=>{
    const r=E.parsePart(p);if(!r)return;
    if(!r.name){if(r.g!=null||r.kc!=null||r.tn!=null||r.units!=null)unnamed=true;return}
    let hit=E.scoreFoods(r.name,sh.meal)[0];
    if(!hit&&r.kc==null&&E.world){const w=E.world.search(r.name,1)[0];if(w!==undefined)hit=E.world.use(w)}   /* not one of the own foods: the best match of the big table */
    if(hit){const a=amount(r,hit);if(a!=null&&!(a>0)){zero=true;return}put(hit.name,a!=null?a:sh.amt(hit.name));return}
    const kc=r.kc!=null?r.kc:r.tn;
    if(kc){E.customFood(r.name,r.g>0?kc*100/r.g:kc);put(r.name,r.g!=null?r.g:100);return}   /* "pasta 350 kcal 200g" is 350 kcal in all */
    miss.push(r.name);
  });
  inp.value='';sh.q='';
  if(last){added(last,true);$('#rows').scrollTop=0}else drawList();
  if(miss.length===1&&!unnamed&&!zero){U.customSheet({name:cap(miss[0])});return}
  if(miss.length)U.sys('Not found: '+miss.join(', ')+'. Add a number, like "momos 350 kcal".','bad');
  else if(unnamed)U.sys('Add a name too, like "rice 200g" or "momos 350 kcal".','bad');
  else if(zero)U.sys('An amount of zero adds nothing.','bad');
};
A.customOpen=function(){const q=(U.sh&&U.sh.q||'').split(SPLIT).pop(),r=E.parsePart(q);U.customSheet({name:r&&r.name?cap(r.name):''})};
E.on('add',a=>{
  if(a.pen)U.sys('Sugar: '+a.food.name+' is '+Math.round(a.kcal)+' kcal, '+a.pct+'% of today. \u2212'+a.pen+' XP.','bad',true);
  else if(a.food.sugar)U.sys('Sugar again: '+Math.round(a.kcal)+' kcal, '+a.pct+'% of today.','',true);
  else if(a.food.out)U.sys(a.food.name+': '+Math.round(a.kcal)+' kcal, '+a.pct+'% of today.','',true);
});

/* ---------------- whole meals ---------------- */
function bulk(n){if(!n)return;F.play('add',{cat:'protein',combo:0});F.vib(10);U.plateRedraw();$('#rows').scrollTop=0;document.querySelectorAll('#rows .fo.on').forEach((x,i)=>U.play(x,[{transform:'translateY('+(18+i*8)+'px)',opacity:0},{transform:'none',opacity:1}],320+i*40,U.SOFT))}
A.qcopy=function(){if(!on())return;const k=E.lastMealKey(U.sh.meal);if(k)bulk(E.copyMeal(k,U.sh.meal))};
A.qmess=function(){if(on())bulk(E.addMessPlate(U.sh.meal))};
A.qsaved=function(id){if(on())bulk(E.addSavedMeal(id,U.sh.meal))};
A.qsave=function(){U.sh.saving=true;const k=document.querySelector('.ml-t');if(k)k.outerHTML=tail();const i=$('#svName');if(i){i.focus();i.scrollIntoView({block:'nearest'})}};
A.qsavex=function(){U.sh.saving=false;const k=document.querySelector('.ml-save');if(k)k.outerHTML=tail()};
A.qsavego=function(){const sh=U.sh,i=$('#svName'),m=E.saveMeal(i&&i.value,sh.meal);if(!m){U.sys('Give the plate a name first.','bad');return}A.qsavex();F.play('quest');U.sys('Saved. '+m.name+' is one tap next time.','good',true)};
/* a saved meal is removed with a second tap, then an undo */
A.qsavedel=function(id,el){
  if(el&&!el.classList.contains('arm')){el.classList.add('arm');el.textContent='Remove?';setTimeout(()=>{if(el.isConnected){el.classList.remove('arm');el.textContent='\u00D7'}},3000);return}
  const l=E.savedMeals(),i=l.findIndex(m=>m.id===id);if(i<0)return;const m=l[i];
  E.deleteSavedMeal(id);U.plateRedraw();
  U.undoToast('Removed '+m.name,()=>{const l2=E.savedMeals();if(!l2.some(x=>x.id===m.id))l2.splice(Math.min(i,l2.length),0,m);E.save();U.plateRedraw()});
};

/* ---------------- the amount ---------------- */
/* one tap is one piece, or half a serving. Minus on the last one takes the food off, with an undo. */
A.pstep=function(v){
  if(!on())return;const i=v.lastIndexOf(':'),name=v.slice(0,i),dir=+v.slice(i+1),d=E.day(),ix=ixOf(name),it=d.items[ix],f=E.food(name);if(!it||!f)return;
  const step=E.qtyStep(f);
  if(dir<0&&it.g<=step)return drop(ix);
  it.g=dir<0?Math.max(step,Math.round((it.g-step)/5)*5):Math.round((it.g+step)/5)*5;
  E.recheckDay(d);E.save();F.play('tick',it.g);F.vib(6);redo(name);drawFoot();
};
/* the same item comes back at the same place, with the same meal state and sugar cost */
function drop(ix){
  const d=E.day(),it=d.items[ix];if(!it)return;
  const copy=JSON.parse(JSON.stringify(it)),wasDone=!!(d.done&&d.done[it.meal]),pen=d.sugarPen||0,dk=E.dkey();
  E.removeItem(ix);const back=pen-(d.sugarPen||0);U.sh.edit=-1;F.play('remove');F.vib(14);redo(copy.name,true);drawFoot();
  U.undoToast('Removed '+copy.name,()=>{
    if(E.dkey()!==dk)return;const d2=E.day();
    d2.items.splice(Math.min(ix,d2.items.length),0,copy);
    if(back>0){d2.sugarPen=(d2.sugarPen||0)+back;E.S().aura-=back;d2.delta-=back}
    E.recheckDay(d2,copy.meal);if(wasDone)d2.done[copy.meal]=true;E.save();E.checkSpark&&E.checkSpark();
    if(on())U.plateRedraw();else U.render();
  });
}
function editor(){
  const it=E.day().items[U.sh.edit];if(!it)return'';
  const f=E.food(it.name),pc=E.qtyPiece(f),n=pc?Math.round(it.g/pc*4)/4:0;
  let lab='';for(let g=0;g<=MAXG;g+=100)lab+='<b style="left:'+(g*PX)+'px">'+g+'</b>';
  return `<div class="ed" id="ed">${pc?`<div class="edn" role="group" aria-label="How many">${[1,2,3,4,5,6,7,8,9,10].map(x=>`<button data-a="gn:${x}" aria-pressed="${n===x}">${x}</button>`).join('')}</div>`:''}<div class="gbigr"><b id="gNum">${Math.round(it.g)}</b><span>g</span></div>
    <div class="rw"><div class="ruler" id="ruler" aria-label="Scroll to set grams"><i class="sp"></i><div class="rin">${lab}</div><i class="sp"></i></div><div class="needle"></div></div>
    <div class="edq">${pc?'':'<button data-a="gx:.5">\u00BD</button><button data-a="gx:1">1</button><button data-a="gx:1.5">1\u00BD</button><button data-a="gx:2">2</button>'}<button data-a="foodInfo">Facts</button><button class="del" data-a="gdel">Remove</button></div></div>`;
}
function wireRuler(){
  const sh=U.sh,ru=$('#ruler'),it=E.day().items[sh.edit];if(!ru||!it||ru.dataset.w)return;
  ru.dataset.w=1;sh.rulerUser=false;ru.scrollLeft=it.g*PX;
  const go=()=>{sh.rulerUser=true};
  ru.addEventListener('pointerdown',go);ru.addEventListener('touchstart',go,{passive:true});ru.addEventListener('wheel',go,{passive:true});ru.addEventListener('scroll',onRuler,{passive:true});
}
function onRuler(){
  const sh=U.sh;if(!on()||!sh.rulerUser)return;
  const d=E.day(),it=d.items[sh.edit],ru=$('#ruler');if(!it||!ru)return;
  const g=Math.max(5,Math.min(MAXG,Math.round(ru.scrollLeft/PX/5)*5));if(g===it.g)return;
  const was=Math.floor(it.g/10);it.g=g;if(Math.floor(g/10)!==was){F.play('tick',g);F.vib(4)}
  $('#gNum').textContent=g;const f=E.food(it.name),n=E.nut(f,g),s=document.querySelector('#rows .fo.sel small'),sq=document.querySelector('#rows .fo.sel .fo-q');if(sq)sq.innerHTML=numOf(f,g);{const pc=E.qtyPiece(f);if(pc)document.querySelectorAll('.edn button').forEach((b,i)=>b.setAttribute('aria-pressed',Math.round(g/pc*4)/4===i+1))}if(s)s.innerHTML='<em>'+esc(E.qty(f,g))+'</em> \u00B7 '+Math.round(n.k)+' kcal \u00B7 '+pg(n.p)+' g protein';
  drawFoot();clearTimeout(rulerTimer);rulerTimer=setTimeout(()=>{E.recheckDay(d);E.save()},180);
}
A.edit=function(name){
  if(!on())return;const sh=U.sh,d=E.day(),was=(d.items[sh.edit]||{}).name,ix=ixOf(name);if(ix<0)return;
  sh.edit=-1;if(was)redo(was);if(was!==name){sh.edit=ix;redo(name)}
  F.play('pick');const e=$('#ed');if(e){U.play(e,[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}],240,U.SOFT);e.scrollIntoView({block:'nearest'})}
};
A.gx=function(v){const it=E.day().items[U.sh.edit],ru=$('#ruler');if(!it||!ru)return;const f=E.food(it.name);if(!f)return;U.sh.rulerUser=true;ru.scrollTo({left:Math.round(f.ug*(+v))*PX,behavior:'smooth'})};
/* seven eggs are one tap on 7 */
A.gn=function(v){
  if(!on())return;const d=E.day(),it=d.items[U.sh.edit],f=it&&E.food(it.name),pc=f?E.qtyPiece(f):0;if(!pc)return;
  it.g=Math.round(pc*+v);clearTimeout(rulerTimer);E.recheckDay(d);E.save();F.play('tick',it.g);F.vib(8);redo(it.name);drawFoot();
};
A.gdel=function(){if(U.sh.edit>=0)drop(U.sh.edit)};

/* ---------------- finishing ---------------- */
function mealK(m){return kcalOf(E.day().items.filter(i=>i.meal===m))}
A.mealDone=function(){
  if(!on())return;const d=E.day(),m=U.sh.meal;
  if(m==='snack'){const k=mealK(m);U.closeSheet();if(k)U.sys('Snacks today: '+fmt(k)+' kcal','good',true);return}
  if(!d.items.some(i=>i.meal===m)){U.closeSheet();return}
  const r=E.finishMeal(m);
  U.justRow=m;F.play('plate');F.vib([20,30,30]);U.closeSheet();
  U.sys(cap(m)+(r.first?' logged: ':' updated: ')+fmt(r.k)+' kcal','good',true);
};
A.pmeal=function(m){if(!on()||m===U.sh.meal)return;U.settlePlate(U.sh);F.play('tap');U.plateSheet(m)};
A.mealSkip=function(){if(!on())return;const m=U.sh.meal,d=E.day();d.skip[m]=true;E.save();U.closeSheet();U.undoToast(cap(m)+' skipped',()=>{const dd=E.day();delete dd.skip[m];E.save();U.render()})};
/* a plate with food on it counts as logged when it is closed with the cross, a tap outside or Back, or when the switcher moves to another meal */
U.settlePlate=function(sh){
  if(!sh||sh.type!=='plate'||sh.meal==='snack')return;
  const d=E.day(),m=sh.meal;if(d.done[m]||!d.items.some(i=>i.meal===m))return;
  const r=E.finishMeal(m);U.justRow=m;
  setTimeout(()=>U.sys(cap(m)+' logged: '+fmt(r.k)+' kcal','good',true),0);
};
document.addEventListener('input',e=>{if(!on()||e.target.id!=='mIn')return;U.sh.q=e.target.value.trim();U.sh.edit=-1;drawList()});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;if(e.target.id==='mIn'){e.preventDefault();A.mAdd()}else if(e.target.id==='svName'){e.preventDefault();A.qsavego()}});
})();
