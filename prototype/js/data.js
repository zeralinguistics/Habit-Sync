/* data.js: foods, mess menu, rehab plan, default routine. Food nutrients come from IFCT 2017 (see nutri-data.js). */
(function(){
'use strict';
const HS=window.HS=window.HS||{};

/* Foods. The nutrients of every food (per 100 g) live in nutri-data.js, generated from IFCT 2017 ingredients and the recipes in
   prototype/tools/nutrition (see REPORT.md there). This file turns those rows into food objects and holds the mess menu. */
const COLS=HS.NUT_COLS,IX={};COLS.forEach((c,i)=>{IX[c]=i});
HS.NUT_IX=IX;

const CARB=/rice|pulao|biryani|chapati|phulka|idli|dosa|paratha|poha|upma|pav\b|pongal|semeya|uttapam|kallappam|bread|vada|parotta|chocos|corn flakes|fryums|pappad|puttu|appam|noodles|oats|momos|roll|sandwich|pizza|samosa|fries/i;

/* emoji per food, for recognition at a glance */
const EMO=[[/shawarma|alfaham|roll/i,'\u{1F32F}'],[/omelette|bhurji/i,'\u{1F373}'],[/egg/i,'\u{1F95A}'],[/fish|tuna/i,'\u{1F41F}'],[/chicken/i,'\u{1F357}'],[/beef/i,'\u{1F969}'],[/paneer/i,'\u{1F9C0}'],
  [/protein bar|whey|chikki/i,'\u{1F4AA}'],[/peanut|almond|makhana|dates|chana,? roasted|roasted chana/i,'\u{1F95C}'],[/soya|pulses|rajma|chole|chana|lobia|kadala|peas/i,'\u{1FAD8}'],
  [/biryani|rice|pulao|puttu/i,'\u{1F35A}'],[/chapati|phulka|paratha|parotta|pav\b|bread|pappad|sandwich/i,'\u{1FAD3}'],[/idli/i,'\u{1F358}'],[/dosa|uttapam|kallappam|appam/i,'\u{1F32F}'],[/vada|fryums|fried|fry\b|samosa|fries|chips|pori/i,'\u{1F35F}'],
  [/pizza/i,'\u{1F355}'],[/momos/i,'\u{1F95F}'],[/maggi|noodles/i,'\u{1F35C}'],
  [/salad|pickle/i,'\u{1F957}'],[/milk|buttermilk|curd|raitha|lassi|oats/i,'\u{1F95B}'],[/black tea|tea|coffee|chai/i,'☕'],[/banana/i,'\u{1F34C}'],[/apple/i,'\u{1F34E}'],[/orange/i,'\u{1F34A}'],[/grapes/i,'\u{1F347}'],[/mango/i,'\u{1F96D}'],[/pineapple/i,'\u{1F34D}'],
  [/papaya|watermelon|fruits|guava|pomegranate|sapota|muskmelon/i,'\u{1F349}'],[/coconut water/i,'\u{1F965}'],[/juice|soda|soft drink/i,'\u{1F379}'],
  [/ice-cream/i,'\u{1F368}'],[/gulab|halwa|boondi|kheer|custard|balushahi|jaggery/i,'\u{1F36E}'],[/shake/i,'\u{1F964}'],[/biscuit/i,'\u{1F36A}'],[/chocos|flakes/i,'\u{1F963}'],
  [/aloo|potato/i,'\u{1F954}'],[/gobhi|bhindi|palak|corn|veg|gourd|lowki|poriyal|salan|methi/i,'\u{1F966}'],[/dal|sambar|rasam|curry|masala|stew|kuruma|kadhi|gatte|manchurian|pakwana|bhaaji|sabji/i,'\u{1F35B}'],
  [/poha|upma|semeya|pongal/i,'\u{1F963}'],[/chutney/i,'\u{1F963}']];
HS.emoji=function(name){for(let i=0;i<EMO.length;i++)if(EMO[i][0].test(name))return EMO[i][1];return '\u{1F37D}️'};

/* what a food is, for the tabs and the loot-style colours: protein if it is protein-dense, carb by name, treat if sugary or outside */
function catOf(f){
  if(f.out||f.sugar)return 'treat';
  const d=f.p/Math.max(1,f.kcal);
  if(f.p>=10||d>=.15||(f.p>=5&&d>=.045&&!CARB.test(f.name)))return 'protein';
  return CARB.test(f.name)?'carb':'side';
}
const TIERS={A:'IFCT 2017 value',B:'Recipe built from IFCT 2017 ingredients',C:'Typical value (pack label or restaurant), approximate'};
HS.TIERS=TIERS;
function finish(f){
  f.k100=f.n[0];f.p100=f.n[1];f.c100=f.n[2];f.f100=f.n[3];f.fi100=f.n[4];
  f.kcal=Math.round(f.k100*f.ug/100);f.p=Math.round(f.p100*f.ug/10)/10;f.c=Math.round(f.c100*f.ug/10)/10;f.f=Math.round(f.f100*f.ug/10)/10;f.fi=Math.round(f.fi100*f.ug/10)/10;
  f.cat=catOf(f);
  /* rarity by protein density: loot-style colour on tiles */
  const dens=f.p/Math.max(1,f.kcal);
  f.rar=f.sugar||f.out?'treat':dens>=.14?'legend':dens>=.08?'epic':dens>=.05?'rare':'common';
  return f;
}
HS.mkRow=finish;   /* a ready row (world.js) becomes a food like any other */
/* a food made from your own label: per serving of g grams (kcal, protein, carbs, fat, fibre, sugar, sodium in mg) */
HS.mkCustom=function(o){
  const g=o.g>0?o.g:100,per=x=>(+x||0)/g*100,n=COLS.map(()=>0);
  n[IX.k]=per(o.kcal);n[IX.p]=per(o.p);n[IX.c]=per(o.c);n[IX.f]=per(o.f);n[IX.fi]=per(o.fi);n[IX.su]=per(o.su);n[IX.na]=per(o.na);
  const f={name:o.name,unit:o.unit||'serving',ug:g,sugar:!!o.sugarPen,out:!!o.out,tier:'L',note:o.note||'From your own label or estimate.',n:n.map(x=>Math.round(x*100)/100),custom:true};
  return finish(f);
};
/* the old API: a food from a name and kcal only (kept so older saves and typed input still work) */
HS.mkFood=function(n,k,p,u,fl){
  const f=HS.mkCustom({name:n,kcal:+k,p:+p,g:100,unit:u||'serving',out:(fl||'').includes('o'),sugarPen:(fl||'').includes('s')});
  f.tier='L';f.note='Your own entry: kcal only.';return f;
};
const DB=HS.DB={};
HS.NUT_ROWS.forEach(r=>{
  const f=finish({name:r[0],unit:r[1],ug:r[2],sugar:r[3].includes('s'),out:r[3].includes('o'),tier:r[4],note:r[5],n:r[6].split(',').map(Number)});
  DB[f.name]=f;
});
/* names the app used before this update, so saved days still find their food */
HS.ALIAS={'Soya chunks (60 g)':'Soya chunks, dry','Boiled chicken (100 g)':'Chicken breast, raw'};

/* IIM Kozhikode students mess, December 2026: one weekly rotation, Monday to Sunday, repeated every week of the month, typed from the printed menu.
   Every row below is one line of the printed board, one entry per day. '' = nothing that day, 'a|b' = two dishes in one cell.
   Every name is the name of a food row in nutri-data.js (a test fails on a dish without a row). */
HS.MENU_MONTH='December 2026';
const R={
  b:[   /* breakfast: the four dish rows, then the egg and the cereal of the day */
    ['Idli','Vada pav|Bread pakoda','Masala dosa','Dal pakwana','Aloo paratha','Missi/Methi roti','Pav'],
    ['Medu vada','Green moong khichdi','Veg poha','Set dosa','Veg wheat upma','Pessarattu','Ragi dosa'],
    ['Coconut chutney','Coriander mint & khajur chutney','Sambar','Imli amchur chutney','Curd','Tomato chutney','Misal'],
    ['Sambar','Pickle','Coriander chutney','Vada curry','Coriander mint chutney','Aloo matar sabji','Red chutney'],
    ['Boiled egg','Boiled egg','Boiled egg','Boiled egg','Boiled egg','Boiled egg','Omelette'],
    ['Chocos','Corn flakes','Chocos','Corn flakes','Chocos','Corn flakes','Chocos'],
    /* fixed every day: boiled pulses; then the fruit of the day; then bread, butter and jam; then milk, tea and coffee */
    ['Boiled pulses','Boiled pulses','Boiled pulses','Boiled pulses','Boiled pulses','Boiled pulses','Boiled pulses'],
    ['Mixed fruits','Papaya','Guava','Mixed fruits','Watermelon','Banana','Papaya'],   /* Monday is "chef's choice of fruit": the mixed-fruit bowl stands in */
    ['Bread, butter, jam','Bread, butter, jam','Bread, butter, jam','Bread, butter, jam','Bread, butter, jam','Bread, butter, jam','Bread, butter, jam'],
    ['Milk','Milk','Milk','Milk','Milk','Milk','Milk'],
    ['Tea (sugar)','Tea (sugar)','Tea (sugar)','Tea (sugar)','Tea (sugar)','Tea (sugar)','Tea (sugar)'],
    ['Tea (no sugar)','Tea (no sugar)','Tea (no sugar)','Tea (no sugar)','Tea (no sugar)','Tea (no sugar)','Tea (no sugar)'],
    ['Coffee (sugar)','Coffee (sugar)','Coffee (sugar)','Coffee (sugar)','Coffee (sugar)','Coffee (sugar)','Coffee (sugar)'],
    ['Coffee (no sugar)','Coffee (no sugar)','Coffee (no sugar)','Coffee (no sugar)','Coffee (no sugar)','Coffee (no sugar)','Coffee (no sugar)']
  ],
  l:[   /* lunch: the fixed items first (salad, bread, white rice, pappad), then the printed rows: dal, veg dry, gravy, variety rice, sambar or rasam, curd or buttermilk, sweet, special veg, fish or egg */
    ['Veg salad','Veg salad','Veg salad','Veg salad','Veg salad','Veg salad','Veg salad'],
    ['Chapati','Chapati','Chapati','Chapati','Chapati','Puri','Chapati'],
    ['Plain rice','Plain rice','Plain rice','Plain rice','Plain rice','Plain rice','Plain rice'],
    ['Pappad','Pappad','Pappad','Pappad','Pappad','Pappad','Pappad'],
    ['Ash gourd dal','Palak dal','Dal tadka','Bengal gram dal fry','Dal makkani','Yellow dal','Arhar dal'],
    ['Baingan bharta','Carrot matar','Cabbage muttar masala','Dum aloo banaras','Corn palak','Kadai veg dry','Honey chilli potato'],
    ['Punjabi chole','Kadhi pakoda','Veg kofta curry','Rajma raseela','Kootu curry','Pindi chole','Soya capsicum'],
    ['Lemon rice','Curry leaves rice','Tomato rice','Coconut rice','Corn pulao','Tamarind rice','Tawa pulao'],
    ['Rasam','Sambar','Rasam','Sambar','Rasam','Sambar','Rasam'],
    ['Sweet lassi','Curd','Buttermilk','Jeera buttermilk','Curd','Sweet lassi','Jeera buttermilk'],   /* the printed "Lassi" is the sweet one */
    ['','','Halwa (dal/carrot)','','','Sweet boondi',''],
    ['Golden corn gobhi dry','Rajma masala','Soya curry','Bhindi kurkure','Besan gatte','','Masala peanut dry'],
    ['Fish curry','Egg pepper roast','Kerala fish curry','Egg curry','Fish curry (Nellore)','','Egg bhurji']
  ],
  d:[   /* dinner: salad, bread and pickle first, then the printed rows: veg gravy, veg dry, rice, dal, curd or buttermilk, pappad or fryums, dessert, veg, non-veg */
    ['Veg salad','Veg salad','Veg salad','Veg salad','Onion salad','Veg salad','Veg salad'],
    ['Chapati|Phulka','Chapati|Phulka','Chapati|Phulka','Chapati|Phulka','','Chapati|Phulka','Chapati|Phulka'],
    ['Pickle','Pickle','Pickle','Pickle','Pickle','Pickle','Pickle'],
    ['','Shev bhaji','Kadala curry','Mutter masala','','Lowki tomatar','White peas kuruma'],
    ['Bhindi fry','Raw banana fry','Gobhi dry','Mix veg poriyal','Mirchi ka salan','Paneer lababdar','Cluster beans'],
    ['Peas pulao','Bisi bele bath|Plain rice','Vangi bath','Jeera rice','Hyd paneer dum biryani','Bhagara rice','Veg pulao'],
    ['Masala dal','Chana dal','','Tomato pappu','Hyd chicken dum biryani','Dal tadka','Dal maharani'],
    ['Jeera buttermilk','Boondi raitha','Curd','Buttermilk','Onion cucumber raitha','Curd','Buttermilk'],
    ['Fryums','Spicy boondi','Fryums','Fryums','','Fryums','Fryums'],
    ['Ice-cream','Gulab jamun','','Fruit custard','Semiya kheer','','Balushahi'],
    ['Palak paneer','','Kadai paneer','Shahi paneer','','Peanut masala','Paneer tikka masala'],
    ['Chettinad chicken','','Kadai chicken','Chicken kolhapuri','','Egg kolhapuri','Chicken tikka masala']
  ]
};
/* the week as the code reads it: MENU[day 0 = Monday].b / .l / .d is that meal's dishes in printed order */
const MENU=[0,1,2,3,4,5,6].map(di=>{const o={};['b','l','d'].forEach(m=>{o[m]=[].concat.apply([],R[m].map(row=>(row[di]||'').split('|'))).filter(n=>n&&n!=='-')});return o});
HS.MENU=MENU;
/* Mess menu entries that have no database row are skipped, so a missing item never breaks the log. */
HS.menuFor=function(meal,di){
  if(meal==='snack')return [];
  const m=MENU[di],out=m[meal==='breakfast'?'b':meal==='lunch'?'l':'d'];
  return out.filter((n,i)=>{if(out.indexOf(n)!==i)return false;if(DB[n])return true;(HS.MENU_MISSING=HS.MENU_MISSING||{})[n]=1;return false});   /* a printed dish without a row is recorded here, and a test fails on it */
};
/* the whole day's menu in one list, for the "Today's menu" sheet */
HS.menuDay=function(di){return{breakfast:HS.menuFor('breakfast',di),lunch:HS.menuFor('lunch',di),dinner:HS.menuFor('dinner',di)}};
/* what you bring or buy yourself: protein you add to the mess meals, and snacks */
HS.STAPLES=['Boiled egg','Egg white','Omelette','Chicken breast, cooked','Chicken breast, raw','Soya chunks, boiled','Soya chunks, dry','Paneer, plain','Curd','Milk','Protein bar (20 g protein)','Protein bar (10 g protein)','Yogabar Pro Clean Plant Protein (1 scoop)','Plant protein powder (1 scoop)','Whey protein (1 scoop)','Peanut butter','Roasted chana','Peanuts, roasted','Almonds','Makhana, roasted','Banana','Apple','Tea (no sugar)','Coffee (no sugar)','Tea (sugar)','Black tea or coffee'];
HS.OUTSIDE=['Shawarma (full)','Alfaham (half)','Shake','Parotta','Beef fry','Fried chicken (2 pc)','Biscuits','Soft drink','Chai + biscuits','Samosa','Vada pav','Veg momos (6 pc)','Chicken momos (6 pc)','Maggi noodles (1 pack)','French fries','Chicken biryani (Calicut)','Chicken fried rice','Egg roll','Chicken roll','Veg sandwich','Pizza slice','Pazham pori','Banana chips','Unniyappam','Fresh juice (with sugar)','Lime soda (sweet)','Sweet lassi','Peanut chikki'];

/* Rehab: copied from the external physio's written plan. Third value is the animation key.
   A fourth value of 1 marks an exercise the user chose to skip. "S/B" is kept as written and drawn as a Swiss ball.
   A fifth value {sides:'each'} means do the sets on each side (knee to chest: 3 holds on the left leg, then 3 on the right);
   {sides:'alt'} means the sets alternate sides (bird dog: left, right, left, right).
   Knee to chest is held for 30 seconds per leg; the physio confirmed it (the printed sheet says 10 seconds). */
HS.BLOCK=[['Lumbar rotation','8 × 3','rot'],['Knee-to-chest stretch','30 sec × 3 each leg','kneechest',0,{sides:'each'}],['Cobra','10 sec × 3','cobra'],['Pelvic bridge + adductor pillow squeeze','20 sec × 3','bridge'],['Knee range-of-motion exercise','4 to 5 days a week, each leg','heelslide',0,{sides:'each'}]];
HS.RDAYS=[
 {t:'Day 1: core and stability',x:[['Pallof press','10 × 3 each side','pallof',0,{sides:'each'}],['Dead bug','20 sec × 3','deadbug'],['Superman','20 sec × 3','superman'],['Push-up plank','10 sec × 3','plank'],['Jefferson curl','10 × 2',null,1],['Seated hinges','10 × 2','hinge'],['Uneven-load farmer\'s walk','3 laps × 2 sets','farmer',0,{sides:'alt'}]]},
 {t:'Day 2: S/B work',x:[['S/B lumbar extension','3 sec × 10 reps','sbext'],['S/B squats','8 × 3','sbsquat'],['S/B bridging','20 sec × 4','sbbridge'],['S/B plank','20 sec × 4','sbplank'],['S/B bird dog','20 sec × 4','birddog',0,{sides:'alt'}],['Side plank','20 sec × 2 each side','sideplank',0,{sides:'each'}],['Step-ups to the side','8 × 3 each leg','stepup',0,{sides:'each'}],['S/B calf raise','12 × 3','sbcalf'],['Static squats, eyes closed','30 sec × 2','static']]},
 {t:'Day 3: lower-body strength',x:[['Squats','8 × 3','squat'],['Trap-bar deadlift','8 × 3','trapbar'],['Split squats','8 × 3 each leg','split',0,{sides:'each'}],['Sumo squat','8 × 3','sumo'],['Hip thrust','10 × 3','hipthrust'],['Calf raise','15 × 3','calf'],['Single-leg balance','20 sec × 3 each leg','balance',0,{sides:'each'}]]}
];
/* which rehab day goes with which gym session */
HS.REHAB_FOR={Push:'Day 1',Pull:'Day 2',Legs:'Day 3',Rest:'Day 1 and a walk'};

/* Default gym routine. Everything here is editable in Settings. cap=true flags lifts covered by the user's own 30 to 40 kg limit. */
HS.ROUTINE_DEFAULT={
  Push:[{n:'Incline dumbbell press',g:'Chest',sets:3,reps:10},{n:'Pec deck fly',g:'Chest',sets:3,reps:12},{n:'Seated dumbbell shoulder press',g:'Shoulders',sets:3,reps:10},{n:'Lateral raise',g:'Shoulders',sets:3,reps:12},{n:'Rope pushdown',g:'Triceps',sets:3,reps:12},{n:'Overhead cable extension',g:'Triceps',sets:3,reps:12}],
  Pull:[{n:'Lat pulldown',g:'Back',sets:3,reps:10},{n:'Seated cable row',g:'Back',sets:3,reps:10},{n:'Dumbbell curl',g:'Biceps',sets:3,reps:12},{n:'Hammer curl',g:'Biceps',sets:3,reps:12}],
  Legs:[{n:'Squats',g:'Quads',sets:3,reps:8,cap:true},{n:'Trap-bar deadlift',g:'Posterior chain',sets:3,reps:8,cap:true},{n:'Split squats',g:'Quads',sets:3,reps:8},{n:'Sumo squat',g:'Glutes',sets:3,reps:8},{n:'Hip thrust',g:'Glutes',sets:3,reps:10},{n:'Calf raise',g:'Calves',sets:3,reps:15}]
};
HS.CAP_KG=40;
})();
