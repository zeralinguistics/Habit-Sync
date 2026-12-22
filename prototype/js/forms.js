/* forms.js: one form video for every rehab and joint move, since version 0.15 (the lifts have theirs in lifts.js, the mobility drills in mobility.js).
   The key is the move's outline (the third value in HS.BLOCK, HS.RDAYS and HS.JOINT). Each entry: YouTube id, channel, and the second the move starts when the video
   covers more. Every id was looked up on YouTube and its title names the move (Dec 2026). A clinic or a coach who shows one move in under two minutes was preferred.
   test/forms.js fails when a move has no video. U.vid (ui-core.js) draws the link, the same small button in every list. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
HS.FORM={
  /* the physio's daily block */
  rot:['dMe2wEY4Atg','OrthoIndy'],
  kneechest:['Yd9wY25koVk','AskDoctorJo'],
  cobra:['Z1IM_NDRWn4','[P]rehab'],
  bridge:['y6kquy65vnc','E3 Rehab'],
  heelslide:['YpCn6njeNaU','Baptist Health'],
  /* Day 1 */
  pallof:['QGrE4L2o4J0','Dr. Carl Baird'],
  deadbug:['GbSC02oU3To','Hinge Health'],
  superman:['PKQlXa3qdJo','AskDoctorJo'],
  plank:['EKZfeoVuPbE','Dr. Carl Baird'],
  hinge:['Zi6TH4qEqME','Congruency Therapy'],
  farmer:['0EES22DaNHg','Mike Robertson'],
  /* Day 2, S/B is the exercise ball */
  sbext:['YGqr6rLaBdM','Vive Health'],
  sbsquat:['vujBdEdSj5M','Physical Therapy First'],
  sbbridge:['ER1JfoZF9vQ','Vive Health'],
  sbplank:['7f_htgPOAYQ','Health'],
  birddog:['NNBukIt5ocQ','Backcountry Physical Therapy'],
  sideplank:['VAPN4CmUWqk','Northern Nevada Chiropractic'],
  stepup:['L1PXpRQ3Y7M','The FARM'],
  sbcalf:['lOE-sPrCrQg','MassageNerd'],
  static:['Nh5XijaZrm8','ALTA Physical Therapy'],
  /* Day 3 */
  squat:['my0tLDaWyDU','Squat University'],
  trapbar:['TU2xZ7s4jus','Alan Thrall'],
  split:['PmcMG7iSjpo','Dr. Carl Baird'],
  sumo:['u2oXPmPH0hA','Hinge Health'],
  hipthrust:['LM8XHLYJoYs','Bret Contreras'],
  calf:['k8ipHzKeAkQ','Children\'s Hospital Colorado'],
  balance:['7SF7AYh2_Yw','Coury & Buehler PT'],
  /* the joint routines */
  touchdown:['Eerfi7WaiDE','The Active Life'],
  slrdl:['Zfr6wizR8rs','Squat University'],
  hipairplane:['zNGpdD6ig4U','Squat University',267],
  slcalf:['qPd73snQfUs','Hospital for Special Surgery'],
  sider:['RyCYh7EUyMk','Medbridge'],
  serratus:['hnIC3mScB28','Motus Rx'],
  lock3:['rKVuKuR4SA4','TSAOG Orthopaedics'],
  hkpress:['_ArzG9qz-yM','Eric Cressey'],
  wristcurl:['eOYwu-dHAD4','Rehab My Patient'],
  pronsup:['TwRnf0T0Be8','E3 Rehab'],
  deviation:['saJbuK47z-4','Rehab My Patient'],
  curlup:['vLpHJ1Cxj6k','Northern Nevada Chiropractic'],
  wallhinge:['4VDafFbBSao','Momentum Physical Therapy']
};
HS.formUrl=function(fig){const f=HS.FORM[fig];return f?'https://www.youtube.com/watch?v='+f[0]+(f[2]?'&t='+f[2]+'s':''):''};
HS.formBy=function(fig){const f=HS.FORM[fig];return f?f[1]:''};
/* the video of any item in a session, whichever list it comes from: a mobility drill carries its own */
HS.videoOf=function(it){return !it?'':it.v?'https://www.youtube.com/watch?v='+it.v+(it.vt?'&t='+it.vt+'s':''):HS.formUrl(it.fig)};
})();
