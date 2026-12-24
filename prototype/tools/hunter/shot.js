/* a test bench: draws the hunter in Chromium and saves the picture.  node shot.js <out.png> <scene.js> [width] [height]
   scene.js is one expression; MODEL (unpacked), HunterEngine and everything of js/h3-*.js are there. */
const path=require('path'),fs=require('fs'),J=path.join(__dirname,'..','..','js'),{chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/node-tools/node_modules/playwright');
const GPU=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
async function bench(w,h){
  const b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:GPU}),p=await b.newPage({viewport:{width:w||1200,height:h||900},deviceScaleFactor:1});
  p.on('console',m=>/GL Driver/.test(m.text())||console.log('>',m.text()));p.on('pageerror',e=>console.log('ERR',e.stack||e.message));
  await p.setContent('<body style="margin:0;background:#000;display:flex;flex-wrap:wrap"></body>');
  for(const f of ['hunter-mesh.js','h3-mesh.js','h3-cloth.js','h3-engine.js','h3-act.js','h3-worker.js'])if(fs.existsSync(path.join(J,f)))await p.addScriptTag({content:fs.readFileSync(path.join(J,f),'utf8')});
  await p.evaluate(async()=>{window.MODEL=await H3Mesh(HS.hunterMesh)});return{b,p};
}
module.exports={bench,GPU};
if(require.main===module)(async()=>{const [,,out,code,w,h]=process.argv,{b,p}=await bench(+w,+h);const r=await p.evaluate(fs.readFileSync(code,'utf8'));if(r)console.log(typeof r==='string'?r:JSON.stringify(r));await p.screenshot({path:out});await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
