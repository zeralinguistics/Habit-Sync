/* app.js: looks at the living hunter inside the app (software graphics, so slow, but the same code as on the phone).
   node tools/hunter/app.js out.png [state|state|…]   state: "name;size;iso time;js run after loading". Each becomes one picture of the sheet. */
const fs=require('fs'),path=require('path'),{GPU}=require('./shot.js'),{chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/node-tools/node_modules/playwright');
const seed=require('../../test/seed.js').src;
(async()=>{
  const out=process.argv[2],b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:GPU.concat(['--no-sandbox','--allow-file-access-from-files'])}),pics=[];
  const one=async(q,i)=>{
    const [name,sz,iso,js,wait]=q.split(';;'),[w,h]=(sz||'390x844').split('x').map(Number),c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:+process.env.DPR||1});
    await c.addInitScript(iso=>{const R=Date,off=new R(iso).getTime()-R.now();class F extends R{constructor(...a){if(a.length===0)super(R.now()+off);else super(...a)}static now(){return R.now()+off}}window.Date=F;window.HS={soft3d:1}},iso||'2026-10-05T12:30:00');
    await c.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{if(HS.ui)HS.ui.quoteMorning=()=>false}));
    const p=await c.newPage();p.on('pageerror',e=>console.log(name,'ERR',e.message));p.on('console',m=>/error/i.test(m.type())&&console.log(name,m.text()));
    await p.goto('file://'+path.resolve(__dirname,'..','..','index.html'));await p.waitForTimeout(700);
    await p.evaluate("("+seed+")(24);HS.E.S().newItems=[];HS.ui.clearCele();HS.ui.closeSheetQuiet();HS.ui.tab='home';HS.ui.render()");if(js)await p.evaluate(js).catch(e=>console.log(name,e.message.slice(0,200)));
    await p.waitForFunction(()=>HS.knight.on(),null,{timeout:30000}).catch(()=>console.log(name,'never came alive',''));await p.waitForTimeout(+(wait||3500));
    await p.evaluate(()=>{HS.ui.clearCele();document.getElementById('ov').className='';document.getElementById('sys').className=''});const st=await p.evaluate(()=>HS.knight.stat());await p.waitForTimeout(500);console.log(name,JSON.stringify(st));const f=out.replace(/\.png$/,'_'+i+'.png');await p.screenshot({path:f});pics[i]=f;await c.close();
  };
  const l=process.argv.slice(3).join(' ').split('|').map(s=>s.trim());for(let i=0;i<l.length;i+=3)await Promise.all(l.slice(i,i+3).map((q,j)=>one(q,i+j)));
  await b.close();require('child_process').execFileSync('convert',[...pics,'+append',out]);pics.forEach(f=>fs.unlinkSync(f));
})().catch(e=>{console.log('FAIL',e.stack);process.exit(1)});
