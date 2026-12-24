/* pictures of what he does:  node acts.js <out.png> act[+shot][@weapon][/pet] ...   twelve moments of each, 0.35 s apart (STEP=) */
(async()=>{const {bench}=require('./shot.js'),out=process.argv[2],l=process.argv.slice(3),n=+(process.env.N||12),st=+(process.env.STEP||.35),cw=Math.round(1800/n),ch=Math.round(cw*+(process.env.AR||1.3)),{b,p}=await bench(n*cw,l.length*ch);
 const r=await p.evaluate(async({l,n,st,cw,ch,at0})=>{const c=document.createElement('canvas');c.width=cw;c.height=ch;const res=[];
  for(const q of l){const m=/^(\w+?)(?:\+(\w+))?(?:@(\w+))?(?:\/(\w+))?$/.exec(q),cv=c.cloneNode();const H=HunterEngine(cv,MODEL,{keep:1}),D=H3Acts(H,MODEL);D.gear({weapon:m[3]||'blade',pet:m[4]||'none'});D.go(m[1]);D.step(.001);D.shown();for(let i=0;i<60;i++)D.step(1/60);if(m[2])res.push(q+' '+D.once(m[2]));
   for(let i=0;i<n;i++){const steps=Math.round(st*60);for(let k=0;k<steps;k++)D.step(1/60);D.draw();const d=document.createElement('canvas');d.width=cw;d.height=ch;document.body.appendChild(d);const x=d.getContext('2d');x.drawImage(cv,0,0);x.fillStyle='#fff';x.font='11px sans-serif';x.fillText(i?((i+1)*st).toFixed(1):q,4,12)}
   H.gl.getExtension('WEBGL_lose_context').loseContext()}
  return res.join(' | ')},{l,n,st,cw,ch});if(r)console.log(r);await p.screenshot({path:out});await b.close()})().catch(e=>{console.log('FAIL',e.stack);process.exit(1)});
