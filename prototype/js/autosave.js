/* autosave.js: the owner's log as a file on the phone, without being asked, since version 0.15. The log itself lives inside the app and goes with it when the app is removed;
   this writes one dated copy a day to Documents/Habit Sync, reads it back and compares it, and keeps the last seven. Android 11 and newer allow this without a question;
   on an older phone, or in a browser, nothing is written and the backup sheet says so. Nothing leaves the phone. Loads after native.js. */
(function(){
'use strict';
const HS=window.HS=window.HS||{},E=HS.E,V=HS.autosave={};
const DIR='Habit Sync',KEEP=7,GAP=10*60e3;
let busy=null,rev=-1;
const fs=()=>HS.native&&HS.native.native()?HS.native.plugin('Filesystem'):null;
const st=()=>{const s=E.S();return s.autoSave};
/* true when the phone lets the app write there without asking first */
V.can=async function(){const f=fs();if(!f)return false;try{const p=await f.checkPermissions();return p&&p.publicStorage==='granted'}catch(e){return false}};
async function put(f,name,txt){
  const path=DIR+'/'+name;
  await f.writeFile({path:path,data:txt,directory:'DOCUMENTS',encoding:'utf8',recursive:true});
  const back=await f.readFile({path:path,directory:'DOCUMENTS',encoding:'utf8'});
  if(!back||back.data!==txt)throw new Error('the copy differs');
}
async function run(force){
  const f=fs(),a=st();
  if(!f||!a.on)return false;
  const days=Object.keys(E.S().days).length;
  if(!Object.keys(E.S().weights).length&&days<2)return false;   /* an empty app must not cover a real copy of the same day */
  if(!force&&(rev===E.rev&&a.day===E.dkey()||Date.now()-a.at<GAP&&a.day===E.dkey()))return false;
  if(!await V.can()){V.no=true;return false}
  const r0=E.rev,txt=E.backupText(),base='habit-sync-'+E.dkey();let name=base+'.json';
  try{await put(f,name,txt)}
  catch(e){name=base+'-'+Date.now().toString(36)+'.json';   /* a file of that name from an earlier install belongs to that install: use a new name */
    try{await put(f,name,txt)}catch(e2){a.err=Date.now();E.persist();return false}}
  rev=r0;a.at=Date.now();a.day=E.dkey();a.days=days;a.name=name;a.err=0;
  a.files=a.files.filter(x=>x!==name).concat(name);
  while(a.files.length>KEEP){const old=a.files.shift();try{await f.deleteFile({path:DIR+'/'+old,directory:'DOCUMENTS'})}catch(e){}}
  E.persist();return true;
}
/* one at a time */
V.run=force=>busy||(busy=run(force).catch(()=>false).then(r=>{busy=null;return r}));
V.fresh=()=>{const a=st();return a.on&&a.at>0&&Date.now()-a.at<3*864e5};
V.where='Documents, '+DIR;
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)V.run()});
  setTimeout(()=>V.run(),12000);
}
})();
