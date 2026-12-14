/* joint.js: the 10-minute joint routines (right knee, left shoulder, left wrist, lower back) from the owner's Joint Resilience Programme.
   They are added to the physio's plan, never in place of it: the daily block and the Day 1, 2 and 3 work stay exactly as written.
   Push alternates shoulder and wrist, Pull is the back, Legs is the knee, a rest day gets a short symptom check. */
(function(){
'use strict';
const HS=window.HS=window.HS||{};
/* [name, prescription, figure, extra] . extra.sides 'each' = done on both sides. Prescriptions are written reps × sets so the guided player can read them. */
HS.JOINT={
  knee:{t:'Right knee',x:[
    ['Touchdown squat (step-down)','8 × 2 each side','touchdown',{sides:'each'}],
    ['Single-leg Romanian deadlift','8 × 2 each side','slrdl',{sides:'each'}],
    ['Hip airplane','5 × 2 each side','hipairplane',{sides:'each'}],
    ['Single-leg calf raise and stick','6 × 2 each side','slcalf',{sides:'each'}]]},
  shoulder:{t:'Left shoulder',x:[
    ['Side-lying external rotation (towel)','12 × 3','sider'],
    ['Banded serratus wall slide','8 × 2','serratus'],
    ['Prone I, T and Y raises','10 × 2','lock3'],
    ['Half-kneeling scapular-plane press','8 × 2 each side','hkpress',{sides:'each'}]]},
  wrist:{t:'Left wrist',x:[
    ['Forearm-supported wrist flexion and extension','12 × 2','wristcurl'],
    ['Click-free forearm pronation and supination','10 × 2','pronsup'],
    ['Radial and ulnar deviation','12 × 2','deviation']]},
  back:{t:'Lower back',x:[
    ['McGill modified curl-up','10 sec × 7 reps','curlup'],
    ['Wall hip hinge','10 × 2','wallhinge']]},
  recovery:{t:'Symptom check',x:[
    ['Symptom check, 5 minutes','Rate knee, shoulder, back and wrist from 0 to 10',null]]}
};
Object.assign(HS.CUES=HS.CUES||{},{
  touchdown:'Stand on a 2 to 4 inch step. Lower over 3 seconds with the kneecap over your 2nd to 3rd toe, lightly tap the other heel, then drive up.',
  slrdl:'Soft knee, brace, hinge from the hips and keep the pelvis level. Reach the weight toward the middle of your foot, then drive the hips forward.',
  hipairplane:'Hold a rack, hinge forward about 45 degrees, rotate the pelvis open for 2 seconds, then close for 2 seconds.',
  slcalf:'6 raises with a straight knee, 6 with the knee bent about 20 degrees, then step off and hold a quarter squat for 10 seconds.',
  sider:'Towel between elbow and ribs, elbow at 90 degrees. Rotate the forearm toward the ceiling and lower over 3 seconds. Pause 1 second at the top.',
  serratus:'Band around the wrists, forearms against the wall. Pull gently outward, round the shoulder blades forward and slide up without shrugging.',
  lock3:'Lie face down, forehead on a towel. Lift arms by the sides (I), out at 90 degrees (T), then at 30 to 45 degrees (Y). 10 slow reps of each.',
  hkpress:'Kneel on one knee, squeeze the glute, ribs down. Elbow about 30 degrees forward, press overhead and lower over 3 seconds. A landmine press is fine if lockout hurts.',
  wristcurl:'Forearm flat on a bench, wrist past the edge. Slow curls palm up, then palm down, lowering over 3 seconds. Stop if it pinches.',
  pronsup:'Hold a light dumbbell slightly off-centre, forearm supported. Rotate palm down and up inside the smooth, click-free range only.',
  deviation:'Light dumbbell held off-centre at your side. Tilt the heavy end up toward the thumb, then back toward the little finger. Elbow straight, slow.',
  curlup:'One knee bent, hands under the arch of your back. Brace and lift head, neck and shoulders about 2 inches as one unit. Hold 8 to 10 seconds. Reps go 4, 2, 1.',
  wallhinge:'Stand 6 to 8 inches from a wall, knees soft. Push the hips straight back to tap the wall and keep the spine long and rigid.'
});
/* the animations (movement outlines) */
const F=HS.FIG,LY=HS.FIG_LYING;
if(F){
  const add={
    touchdown:{a:{p:[96,40],t:0,f:[96,100],f2:[110,96],box:[82,100,30,24]},b:{p:[96,66],t:0,f:[96,100],f2:[112,122],box:[82,100,30,24]}},
    slrdl:{a:{p:[100,64],t:0,f:[100,124],f2:[106,116],h:[104,70],wts:[5,0]},b:{p:[96,66],t:75,f:[100,124],f2:[52,58],h:[126,106],wts:[5,0]}},
    hipairplane:{a:{p:[100,66],t:45,f:[100,124],f2:[62,94],h:[122,92],box:[120,90,30,4]},b:{p:[100,66],t:45,f:[100,124],f2:[60,84],h:[122,92],box:[120,90,30,4]}},
    slcalf:{a:{p:[100,64],t:0,f:[100,124],f2:[110,106],box:[86,124,28,4]},b:{p:[100,56],t:0,f:[100,116],f2:[110,98],box:[86,124,28,4]}},
    sider:{a:{p:[122,116],t:270,f:[184,122],f2:[184,122],h:[94,124],h2:[94,124]},b:{p:[122,116],t:270,f:[184,122],f2:[184,122],h:[96,94],h2:[94,124]}},
    serratus:{a:{p:[100,64],t:0,f:[94,124],f2:[106,124],h:[140,62],wall:150},b:{p:[100,64],t:0,f:[94,124],f2:[106,124],h:[146,8],wall:150}},
    lock3:{a:{p:[122,114],t:270,f:[182,122],h:[48,121]},b:{p:[122,114],t:284,f:[182,104],h:[50,98]}},
    hkpress:{a:{p:[100,88],t:0,f:[74,122],f2:[128,124],h:[108,34],wts:[5,0]},b:{p:[100,88],t:0,f:[74,122],f2:[128,124],h:[104,2],wts:[5,0]}},
    wristcurl:{a:{p:[84,92],t:14,f:[110,124],f2:[116,124],seat:[68,96,34,6],h:[132,92],box:[100,84,40,6],wts:[5,0]},b:{p:[84,92],t:14,f:[110,124],f2:[116,124],seat:[68,96,34,6],h:[134,76],box:[100,84,40,6],wts:[5,0]}},
    pronsup:{a:{p:[84,92],t:14,f:[110,124],f2:[116,124],seat:[68,96,34,6],h:[132,84],box:[100,84,40,6],wts:[5,0]},b:{p:[84,92],t:14,f:[110,124],f2:[116,124],seat:[68,96,34,6],h:[136,80],box:[100,84,40,6],wts:[5,0]}},
    deviation:{a:{p:[100,64],t:0,f:[94,124],f2:[106,124],h:[102,72],wts:[5,0]},b:{p:[100,64],t:0,f:[94,124],f2:[106,124],h:[112,70],wts:[5,0]}},
    curlup:{a:{p:[112,117],t:270,f:[142,100],f2:[176,122],h:[96,122]},b:{p:[112,117],t:281,f:[142,100],f2:[176,122],h:[96,122]}},
    wallhinge:{a:{p:[96,64],t:0,f:[96,124],f2:[106,124],h:[104,58],wall:78},b:{p:[84,72],t:42,f:[100,124],f2:[110,124],h:[104,64],wall:78}}
  };
  Object.keys(add).forEach(k=>{if(!F[k])F[k]=add[k]});
  ['sider','lock3','curlup'].forEach(k=>{LY[k]=1});
}
})();
