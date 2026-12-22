/* world.js: the big food table. Every row must be possible, its energy must follow from its macros, known foods must have the values on their labels, search must find
   what is typed (also with a slip), and a used food must live on in the saved data without the table. Pure Node, about a second.
   usage: node prototype/test/world.js */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..','js'),store={};
const sandbox={console,Math,JSON,Object,Array,String,Number,Date,Set,Map,Promise,isNaN,parseFloat,parseInt,setTimeout,clearTimeout,
  localStorage:{getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},navigator:{},location:{href:'file:///x'}};
sandbox.window=sandbox;sandbox.self=sandbox;vm.createContext(sandbox);
const run=f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),sandbox,{filename:f});
['nutri-data.js','data.js','content.js','lifts.js','joint.js','engine.js','engine-plus.js','nutri.js','engine-v8.js','world.js'].forEach(run);
const HS=sandbox.HS,E=HS.E,W=E.world,IX=HS.NUT_IX;
let fails=0,n=0;const ok=(c,m)=>{n++;if(!c){fails++;if(fails<40)console.log('FAIL',m)}};
(async()=>{
  run('foods-world.js');
  const raw=HS.WORLD_RAW.split('\n');
  ok(raw.length>20000,'more than 20,000 foods: '+raw.length);
  const seen=new Set(),src={f:0,r:0,p:0};let badP=0,badE=0,badS=0,other=0;
  raw.forEach(l=>{
    const t=l.split('|');
    if(t.length!==6||t[0].length<3||t[0].length>80||!t[2]||!(+t[3]>=.3&&+t[3]<=900)||!/^[frp]\d[soe]*$/.test(t[4])){badS++;if(badS<4)console.log('  shape:',l);return}
    const k=(t[0]+'|'+t[1]).toLowerCase();if(seen.has(k)){badS++;return}seen.add(k);src[t[4][0]]++;
    const v=t[5].split(',').map(x=>+x||0),g=c=>v[IX[c]]||0;
    if(v.some(x=>!isFinite(x)||x<0)||g('p')+g('c')+g('f')>104||g('k')>902||g('su')>g('c')+1.1||g('sf')>g('f')+.7||g('na')>40000||g('ca')>7400||g('fe')>130){badP++;if(badP<4)console.log('  impossible:',l)}
    /* 'e' marks rows whose energy also comes from alcohol or sugar alcohols: no macro shows it */
    const b=4*g('p')+9*g('f'),es=[b+4*g('c'),b+4*g('c')+2*g('fi'),b+4*Math.max(0,g('c')-g('fi')),b+4*Math.max(0,g('c')-g('fi'))+2*g('fi')],d=Math.min(...es.map(x=>Math.abs(g('k')-x)));
    if(t[4].indexOf('e')>0)other++;else if(d>Math.max(.22*g('k'),20)){badE++;if(badE<6)console.log('  energy off by',Math.round(d),':',l.slice(0,140))}
  });
  ok(badS===0,'every row has the right shape and its own name: '+badS+' do not');
  ok(badP===0,'no impossible numbers: '+badP);
  ok(badE===0,'energy follows from the macros: '+badE+' rows do not');ok(other<raw.length*.02,'few foods get energy from something else: '+other);
  ok(src.f>4000&&src.r>1500&&src.p>12000,'dishes, ingredients and packaged foods are all there: '+JSON.stringify(src));

  ok(await W.load(),'the table loads');ok(W.state==='ready'&&W.n>20000,'ready with '+W.n);
  const food=q=>W.best(q),k=q=>{const f=food(q);return f?f.k100:-1};
  /* values on labels and in the reference tables: [what is typed, lowest, highest kcal per 100 g, protein low, high] */
  [['parle g biscuit',445,460,6,8],['oreo original',465,490,3.5,6],['amul butter',715,730,0,1.5],['coca cola',40,46,0,.2],['red bull energy drink',43,47,0,1],['nutella ferrero',530,546,5.5,7],
   ['pringles original',515,540,3,7],['lays potato chips',525,550,5.5,7.5],['kurkure masala munch',545,565,5,7.5],['snickers mars',470,500,7,10],['maggi masala noodles',375,440,7,10.5],['quaker oats',365,410,10.5,14],
   ['big mac mcdonalds',240,270,10,14],['olive oil',800,902,0,.1],['cheese cheddar',390,420,22,26],['avocado raw',155,170,1.5,2.3],['broccoli raw',28,42,2.3,3.2],['apple raw',48,64,.1,.4],['salmon raw',120,215,19,23],
   ['nuts almonds',560,640,18,23],['croissant',380,470,7,10],['pizza cheese restaurant',240,290,9,14],['sushi roll tuna',90,200,4,12],['hummus',155,310,6,9.5],['popcorn air popped',370,400,11,13.5],['tofu',60,280,7,20],
   ['honey',300,340,0,.6],['potato chips plain',525,555,5.5,7.5],['white rice cooked',90,145,1.8,3.1],['chicken breast skinless boneless raw',98,125,20,24.5],['lentils raw',340,360,23,26],['mayonnaise',330,740,0,1.5],['greek yogurt',55,135,5,11],['ketchup',90,130,.5,2]]
   .forEach(x=>{const f=food(x[0]);ok(f&&f.k100>=x[1]&&f.k100<=x[2]&&f.p100>=x[3]&&f.p100<=x[4],x[0]+' → '+(f?f.name+' '+f.k100+' kcal '+f.p100+' g protein':'nothing')+', want '+x.slice(1).join(' '))});
  /* found as typed, in other words, and with a slip */
  [['sushi',/sushi/i],['burrito',/burrito/i],['pad thai',/pad thai/i],['ramen',/ramen/i],['croissant',/croissant/i],['tacos',/taco/i],['cheeseburger',/cheeseburger/i],['oreos',/oreo/i],['kitkat',/kit ?kat/i],['dairy milk',/dairy milk/i],
   ['falafel',/falafel/i],['lasagna',/lasagna/i],['kimchi',/kimchi/i],['pancakes',/pancake/i],['brownie',/brownie/i],['donut',/doughnut|donut/i],['brinjal',/eggplant|brinjal/i],['spagetti',/spaghetti/i],['choclate cake',/chocolate/i],['avacado',/avocado/i],
   ['brocoli',/broccoli/i],['hamburgr',/hamburger/i],['quesadila',/quesadilla/i],['biriyani',/biryani|biriyani/i],['prawn',/prawn|shrimp/i],['coke',/coke|coca/i]].forEach(x=>{const f=food(x[0]);ok(f&&x[1].test(f.name),x[0]+' finds '+(f?f.name:'nothing'))});
  ok(food('zzqqxxwwvv')===null,'nonsense finds nothing');
  /* using one */
  const i=W.search('oreo original')[0],f=W.use(i),nm=f.name;
  ok(E.food(nm)===f&&!f.custom,'a used food is kept, and a bare number stays grams');
  E.addFood(nm,30,'snack');const kc=E.mealKcal(E.day(),'snack');ok(Math.abs(kc-f.k100*.3)<.01,'30 g counts as 30 g');
  const st=E.migrate(JSON.parse(JSON.stringify(E.S())));ok(st.custom[nm]&&st.custom[nm].k100===f.k100&&st.custom[nm].n.length===26,'it survives a save and a repair');
  ok(E.scoreFoods('oreo','snack').some(x=>x.name===nm),'and is found among the own foods next time');
  ok(!W.search('oreo original').some(j=>HS.DB[W.at(j).name]),'the own table is never shown twice');
  const names=Object.keys(HS.DB).map(x=>x.toLowerCase()),dup=W.search('banana',40).filter(j=>names.indexOf(W.at(j).name.toLowerCase())>=0);ok(!dup.length,'no row repeats a name of the own table');
  const t0=Date.now(),qs=['c','ch','chi','chic','chicken','chicken cu','chicken curry','bis','biscuit','masala chips','protein bar','milk'];qs.forEach(q=>W.search(q));const ms=(Date.now()-t0)/qs.length;
  ok(ms<40,'a search is quick: '+ms.toFixed(1)+' ms');
  console.log((fails?fails+' FAILED of ':'all ')+n+' world food checks'+(fails?'':' pass')+' ('+W.n+' foods, '+ms.toFixed(1)+' ms a search)');
  process.exit(fails?1:0);
})();
