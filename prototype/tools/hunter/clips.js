/* cuts the moves the app needs out of the recordings and packs them into js/hunter-mesh.js (run it after rig.py).   node clips.js
   Fifteen poses a second are enough: the app draws a smooth line through them. Data from mocap.cs.cmu.edu (free to use), see NOTICE. */
const fs=require('fs'),path=require('path'),zlib=require('zlib'),{retarget}=require('./mocap.js');
const F=path.join(__dirname,'..','..','js','hunter-mesh.js'),FPS=15;
/* name: [recording, from, to (seconds), options] */
const CUT={
  idle:['77_02',1.2,7.6],yawn:['113_23',.55,7.0],drink:['14_37',.30,4.20],wave:['141_16',.10,2.0],watch:['40_10',18.9,21.7],hips:['40_10',22.0,27.0],
  sitdown:['114_16',2.4,8.6],sit:['114_16',10.6,14.35],slash:['02_09',1.45,3.3],slash2:['02_09',3.4,5.3],press:['79_93',4.7,7.1],squat:['13_29',31.75,34.55],bend:['14_06',21.5,27.5],raise:['02_06',1.2,3.3]
};
const CH=['p','pr','s','c','n','h','hL','oL','hR','oR','fL','fLr','fR','fRr','kL','kR'],ANG=/^(pr|s|c|n|h|f.r)$/;
global.window={};require(F);const D=window.HS.hunterMesh,H={bones:D.bones,rest:D.rest};
const zz=d=>d<0?-2*d-1:2*d,list=[],lo=[],hi=[];
for(const k in CUT){const [id,a,b,o]=CUT[k],P=retarget(id,Object.assign({from:a,to:b,fps:FPS,soft:.04},o),H);list.push([k,P.length]);
  for(const c of CH)for(let j=0;j<3;j++){let x=0;for(const f of P){const q=Math.round(f[c][j]*(ANG.test(c)?400:/^[ok]/.test(c)?60:64)),z=zz(q-x);x=q;lo.push(z&255);hi.push(z>>8)}}}
const z=zlib.deflateRawSync(Buffer.from(lo.concat(hi)),{level:9});
D.moves={fps:FPS,ch:CH,list,z:z.toString('base64')};
const head=fs.readFileSync(F,'utf8').split('*/')[0]+'*/';
fs.writeFileSync(F,head+'\n(function(){var g=typeof window!=="undefined"?window:self,HS=g.HS=g.HS||{};HS.hunterMesh='+JSON.stringify(D)+'})();\n');
console.log(list.map(l=>l[0]+' '+(l[1]/FPS).toFixed(1)+' s').join(', '),'| moves',Math.round(z.length/1024)+' KB, file',Math.round(fs.statSync(F).size/1024)+' KB');
