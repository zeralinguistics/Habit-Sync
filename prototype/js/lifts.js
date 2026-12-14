/* lifts.js: the exercise library, ranked. Only S, A and B tier lifts from Jeff Nippard's "best and worst" videos are kept, grouped by muscle (and by
   part of the muscle where he splits it). Each lift has a looping animation (fig, see figures-lifts.js) and a link that opens the video at the
   place where he talks about it. The timestamps are the video's own chapter times, read from YouTube. The tier letters come from write-ups of the
   videos (the videos themselves could not be read); a lift marked chk:1 is one where those write-ups disagree. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};

HS.LIFT_VIDEOS={chest:'fGm-ef-4PVk',biceps:'GNO4OtYoCYk',triceps:'OpRMRhr0Ycc',back:'jLvqKgW-_G8',quads:'kIXcoivzGf8',glutes:'3ryh7PNhz3E',shoulders:'SgyUoY0IZ7A'};
HS.liftUrl=function(l){const v=HS.LIFT_VIDEOS[l.v];return v?'https://youtu.be/'+v+(l.t?'?t='+l.t:''):''};
HS.liftTime=function(l){const m=Math.floor((l.t||0)/60),s=(l.t||0)%60;return m+':'+String(s).padStart(2,'0')};

/* muscle groups, in the order they are shown; parts are the sub-muscles */
HS.MUSCLES=[
  {id:'chest',t:'Chest',parts:['Chest']},
  {id:'shoulders',t:'Shoulders',parts:['Front delts','Side delts','Rear delts']},
  {id:'back',t:'Back',parts:['Lats','Mid back']},
  {id:'biceps',t:'Biceps',parts:['Biceps']},
  {id:'triceps',t:'Triceps',parts:['Triceps']},
  {id:'quads',t:'Quads',parts:['Quads']},
  {id:'glutes',t:'Glutes',parts:['Glutes']}
];
/* [id, name, muscle, part, tier, video, seconds, figure, check] */
const R=[
  /* chest (fGm-ef-4PVk) */
  ['machine_chest_press','Machine chest press','chest','Chest','S','chest',276,'machinepress'],
  ['seated_cable_flye','Seated cable pec flye','chest','Chest','S','chest',649,'cablefly'],
  ['bench_press','Barbell bench press','chest','Chest','A','chest',107,'benchpress'],
  ['incline_bench','Incline barbell bench press','chest','Chest','A','chest',153,'inclinepress'],
  ['db_bench','Flat dumbbell press','chest','Chest','A','chest',215,'dbbench'],
  ['db_incline','Incline dumbbell press','chest','Chest','A','chest',256,'dbincline'],
  ['dips','Dips','chest','Chest','A','chest',308,'dips'],
  ['deficit_pushup','Deficit push-up','chest','Chest','A','chest',405,'pushup'],
  ['smith_bench','Smith machine bench press','chest','Chest','A','chest',568,'benchpress'],
  ['cable_crossover','Cable crossover','chest','Chest','A','chest',614,'cablefly'],
  ['pec_deck','Pec deck','chest','Chest','A','chest',669,'pecdeck'],
  ['db_flye','Dumbbell flye','chest','Chest','A','chest',692,'dbfly'],
  ['decline_bench','Decline barbell bench press','chest','Chest','B','chest',176,'benchpress',1],
  ['banded_pushup','Banded push-up','chest','Chest','B','chest',390,'pushup',1],
  /* shoulders (SgyUoY0IZ7A): the write-ups disagree on some placements, those are marked */
  ['seated_db_press','Seated dumbbell shoulder press','shoulders','Front delts','A','shoulders',325,'ohpress'],
  ['machine_shoulder_press','Machine shoulder press','shoulders','Front delts','A','shoulders',349,'machinepress'],
  ['overhead_press','Barbell overhead press','shoulders','Front delts','B','shoulders',230,'ohpress'],
  ['cable_lateral','Single-arm cable lateral raise','shoulders','Side delts','S','shoulders',477,'latraise'],
  ['leanin_lateral','Lean-in dumbbell lateral raise','shoulders','Side delts','A','shoulders',163,'latraise',1],
  ['side_lying_raise','Side-lying dumbbell raise','shoulders','Side delts','A','shoulders',382,'latraise'],
  ['seated_machine_lateral','Seated machine lateral raise','shoulders','Side delts','A','shoulders',458,'latraise',1],
  ['db_lateral','Standing dumbbell lateral raise','shoulders','Side delts','B','shoulders',100,'latraise'],
  ['reverse_pec_deck','Reverse pec deck','shoulders','Rear delts','S','shoulders',626,'reversefly'],
  ['face_pull','Rope face pull','shoulders','Rear delts','A','shoulders',661,'facepull'],
  ['upright_row','Rope upright row','shoulders','Side delts','B','shoulders',595,'uprightrow'],
  /* back (jLvqKgW-_G8) */
  ['wide_pulldown','Wide-grip lat pulldown','back','Lats','S','back',218,'pulldown'],
  ['neutral_pulldown','Neutral-grip lat pulldown','back','Lats','S','back',239,'pulldown'],
  ['half_kneel_pulldown','Half-kneeling one-arm lat pulldown','back','Lats','S','back',248,'pulldown'],
  ['meadows_row','Meadows row','back','Mid back','S','back',388,'row'],
  ['chest_supported_row','Chest-supported row','back','Mid back','S','back',533,'row'],
  ['cable_row','Seated cable row','back','Mid back','S','back',562,'cablerow'],
  ['wide_cable_row','Wide-grip cable row','back','Mid back','S','back',577,'cablerow'],
  ['wide_pullup','Wide-grip pull-up','back','Lats','A','back',166,'pullup'],
  ['neutral_pullup','Neutral-grip pull-up','back','Lats','A','back',196,'pullup'],
  ['pull_around','Cross-body lat pull-around','back','Lats','A','back',278,'pulldown'],
  ['deficit_pendlay','Deficit Pendlay row','back','Mid back','A','back',378,'row'],
  ['db_row','One-arm dumbbell row','back','Mid back','A','back',446,'dbrow'],
  ['kroc_row','Kroc row','back','Mid back','A','back',477,'dbrow',1],
  ['cable_pullover','Cable lat pull-over','back','Lats','A','back',637,'cablepullover'],
  ['db_pullover','Dumbbell lat pull-over','back','Lats','A','back',674,'dbpullover'],
  ['chinup','Chin-up','back','Lats','B','back',203,'pullup'],
  ['barbell_row','Barbell row','back','Mid back','B','back',299,'row'],
  ['pendlay_row','Pendlay row','back','Mid back','B','back',351,'row'],
  /* biceps (GNO4OtYoCYk) */
  ['bayesian_away','Face-away Bayesian cable curl','biceps','Biceps','S','biceps',628,'curl'],
  ['db_preacher','Dumbbell preacher curl','biceps','Biceps','S','biceps',265,'preacher'],
  ['machine_preacher','Machine preacher curl','biceps','Biceps','S','biceps',421,'preacher'],
  ['preacher_hammer','Preacher hammer curl','biceps','Biceps','S','biceps',855,'preacher'],
  ['bayesian_var','Bayesian cable curl','biceps','Biceps','A','biceps',671,'curl'],
  ['ez_curl','EZ-bar curl','biceps','Biceps','A','biceps',165,'curl'],
  ['db_curl','Standing dumbbell curl','biceps','Biceps','A','biceps',217,'curl'],
  ['incline_curl','Incline dumbbell curl','biceps','Biceps','A','biceps',320,'inclinecurl'],
  ['lying_curl','Lying dumbbell curl','biceps','Biceps','A','biceps',334,'curl'],
  ['cable_curl','Standard cable curl','biceps','Biceps','A','biceps',612,'curl'],
  ['hammer_curl','Hammer curl','biceps','Biceps','A','biceps',786,'curl'],
  ['zottman','Inverse Zottman curl','biceps','Biceps','A','biceps',865,'curl'],
  ['barbell_curl','Barbell curl','biceps','Biceps','B','biceps',116,'curl'],
  ['bench_curl','Flat bench curl','biceps','Biceps','B','biceps',390,'curl'],
  /* triceps (OpRMRhr0Ycc) */
  ['overhead_cable_ext','Overhead cable triceps extension','triceps','Triceps','S','triceps',193,'overheadext'],
  ['skullcrusher','Barbell skullcrusher','triceps','Triceps','S','triceps',410,'skull'],
  ['pressdown_bar','Triceps pressdown (bar)','triceps','Triceps','A','triceps',129,'pushdown'],
  ['overhead_rope','Overhead cable extension (rope)','triceps','Triceps','A','triceps',275,'overheadext'],
  ['katana','Katana cable extension','triceps','Triceps','A','triceps',295,'overheadext'],
  ['db_overhead_1arm','One-arm dumbbell overhead extension','triceps','Triceps','A','triceps',390,'overheadext'],
  ['db_skull','Dumbbell skullcrusher','triceps','Triceps','A','triceps',453,'skull'],
  ['kickback_cable','Cable triceps kickback','triceps','Triceps','A','triceps',545,'kickback'],
  ['cg_bench','Close-grip bench press','triceps','Triceps','A','triceps',728,'benchpress'],
  ['pressdown_rope','Triceps pressdown (rope)','triceps','Triceps','B','triceps',60,'pushdown'],
  ['db_french','Dumbbell French press','triceps','Triceps','B','triceps',348,'overheadext'],
  ['jm_press','JM press','triceps','Triceps','B','triceps',478,'skull'],
  ['cg_dips','Close-grip dips','triceps','Triceps','B','triceps',645,'dips'],
  /* quads (kIXcoivzGf8) */
  ['hack_squat','Hack squat','quads','Quads','S','quads',276,'hacksquat'],
  ['back_squat','Barbell back squat','quads','Quads','S','quads',121,'squat'],
  ['pendulum_squat','Pendulum squat','quads','Quads','S','quads',307,'hacksquat'],
  ['smith_squat','Smith machine squat','quads','Quads','S','quads',325,'squat'],
  ['bulgarian','Bulgarian split squat','quads','Quads','S','quads',574,'split',1],
  ['front_squat','Barbell front squat','quads','Quads','A','quads',184,'squat'],
  ['low_bar_squat','Low-bar squat','quads','Quads','A','quads',248,'squat'],
  ['leg_press','45-degree leg press','quads','Quads','A','quads',350,'legpress'],
  ['leg_ext','Leg extension','quads','Quads','A','quads',425,'legext'],
  ['reverse_nordic','Reverse Nordic','quads','Quads','A','quads',494,'revnordic'],
  ['lunge','Lunge','quads','Quads','B','quads',399,'split'],
  ['goblet','Goblet squat','quads','Quads','B','quads',530,'squat'],
  ['sissy','Sissy squat','quads','Quads','B','quads',656,'squat',1],
  /* glutes (3ryh7PNhz3E) */
  ['walking_lunge','Walking lunge','glutes','Glutes','S','glutes',565,'split'],
  ['hip_abduction','Machine hip abduction','glutes','Glutes','S','glutes',500,'abduction'],
  ['back_ext','45-degree back extension','glutes','Glutes','S','glutes',728,'backext'],
  ['smith_lunge_ffe','Smith machine lunge, front foot elevated','glutes','Glutes','S','glutes',623,'split'],
  ['machine_thrust','Machine hip thrust','glutes','Glutes','A','glutes',231,'hipthrust'],
  ['sl_thrust','Single-leg dumbbell hip thrust','glutes','Glutes','A','glutes',261,'hipthrust'],
  ['kickback_glute','Glute kickback','glutes','Glutes','A','glutes',443,'glutekick'],
  ['rdl','Romanian deadlift','glutes','Glutes','A','glutes',701,'trapbar'],
  ['barbell_thrust','Barbell hip thrust','glutes','Glutes','B','glutes',126,'hipthrust'],
  ['glute_bridge','Glute bridge','glutes','Glutes','B','glutes',283,'bridge'],
  ['curtsy','Curtsy lunge','glutes','Glutes','B','glutes',630,'split'],
  ['sumo_dl','Sumo deadlift','glutes','Glutes','B','glutes',680,'sumo']
];
HS.LIFTS=R.map(r=>({id:r[0],n:r[1],m:r[2],part:r[3],tier:r[4],v:r[5],t:r[6],fig:r[7],chk:!!r[8]}));
/* the owner's own 30 to 40 kg limit covers squat and deadlift patterns */
const CAP=new Set(['back_squat','front_squat','low_bar_squat','smith_squat','goblet','sissy','rdl','sumo_dl']);
HS.LIFTS.forEach(l=>{if(CAP.has(l.id))l.cap=true});
HS.LIFT_BY_ID={};HS.LIFTS.forEach(l=>{HS.LIFT_BY_ID[l.id]=l});
const TO={S:0,A:1,B:2};
/* the lifts of one muscle, grouped by part and ordered S, A, B */
HS.liftsOf=function(muscle){
  const g=HS.MUSCLES.find(m=>m.id===muscle);if(!g)return[];
  return g.parts.map(p=>({part:p,list:HS.LIFTS.filter(l=>l.m===muscle&&l.part===p).sort((a,b)=>TO[a.tier]-TO[b.tier])})).filter(x=>x.list.length);
};
/* what each session works. Push, Pull and Legs pick the best lift of each part; the owner can swap any lift for another of its muscle in the Hunter tab. */
HS.SESSION_MUSCLES={Push:['chest','shoulders','triceps'],Pull:['back','biceps'],Legs:['quads','glutes']};
/* the starting pick for each session: the top-ranked lift that is also easy on the owner's own limits (shoulder, wrist, knee, lower back) */
HS.SESSION_PICKS={
  Push:['machine_chest_press','db_incline','cable_lateral','seated_db_press','overhead_cable_ext','pressdown_bar'],
  Pull:['wide_pulldown','chest_supported_row','cable_row','reverse_pec_deck','bayesian_away','db_preacher'],
  Legs:['hack_squat','leg_press','rdl','hip_abduction','machine_thrust','back_ext']
};
})();
