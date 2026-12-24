/* h3-worker.js: the hunter's own thread. knight.js builds the worker from the text of this function and of the four other h3-*.js files, hands it the canvas once
   and from then on only sends short messages: what he wears, what he does, how big he is, where the finger is. Drawing him never costs the app a millisecond.
   The loop runs only while he moves: when the page says hush he slows down, stands still, and nothing is drawn until the next message. */
'use strict';
function H3Worker(){
  let cv=null,H=null,A=null,run=false,calm=false,hush=false,W=300,Y=300,q=1,last=0,raf=0,frames=0,first=false,sum=0,n=0,skip=0,dirty=true,view={k:1,y:0},stopped=true,poster=null,col='',bad=0,soft=false;
  const say=(k,o,t)=>self.postMessage(Object.assign({k:k},o),t||[]),now=()=>performance.now();
  const next=f=>self.requestAnimationFrame?self.requestAnimationFrame(f):setTimeout(()=>f(now()),16);
  const size=(w,h)=>{w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h};
  const paint=()=>{size(W*q,Y*q);A.draw({view:view});frames++;dirty=false;if(!first){first=true;say('first')}};
  /* at rest he is drawn once more with every dot the screen has */
  const halt=()=>{stopped=true;last=0;sum=n=0;if(A&&q<1){size(W,Y);A.draw({view:view});frames++}if(poster&&A){const k=poster;poster=null;try{A.draw({view:view});cv.convertToBlob({type:'image/webp',quality:.86}).then(b=>say('poster',{key:k,b:b})).catch(()=>{})}catch(e){}}say('still',{frames:frames})};
  const tick=t=>{
    raf=0;if(!A||!run){halt();return}
    const ms=last?t-last:16.7;if(last&&ms<9.5){raf=next(tick);return}   /* never faster than the eye needs: a 120 Hz screen gets every second picture */
    last=t;A.step(Math.min(ms/1000,.05),ms/1000);paint();
    /* a phone that cannot keep up gets fewer dots, not fewer pictures */
    if(++skip>12&&ms<900){sum+=ms;if(++n>=(sum>1500?12:36)){const a=sum/n;sum=n=0;if(a>23&&q>.5){q=Math.max(.5,q*(a>50?.6:.8));skip=6;bad=0}else if(a>75&&q<=.5&&!soft){if(++bad>2){run=false;say('slow');return}}else bad=0}}
    if(hush&&A.still()){halt();return}
    raf=next(tick);
  };
  const go=()=>{if(!A||!run)return;if(calm){if(!dirty)return;/* animations removed: one picture, a new one only when something about him changed */for(let i=0;i<100;i++)A.step(1/30);A.shown();A.step(1/60);paint();halt();return}if(!raf){stopped=false;skip=0;last=0;raf=next(tick)}};
  self.onmessage=e=>{
    const m=e.data;
    if(m.k==='init'){
      cv=m.cv;soft=!!m.soft;cv.addEventListener('webglcontextlost',x=>{x.preventDefault();run=false;A=null;say('lost')});
      H3Mesh(m.D).then(M=>{H=HunterEngine(cv,M,{keep:false,soft:m.soft});if(!H){say('none');return}A=H3Acts(H,M);say('ready')}).catch(x=>say('none',{why:String(x&&x.message||x)}));return;
    }
    if(!A)return;
    if(m.k==='set'){
      if(m.w&&(m.w!==W||m.h!==Y)){W=m.w;Y=m.h;dirty=true}if(m.view&&(m.view.k!==view.k||m.view.y!==view.y)){view=m.view;dirty=true}if(m.gear&&A.gear(m.gear))dirty=true;if(m.col&&JSON.stringify(m.col)!==col){col=JSON.stringify(m.col);A.colours(m.col);dirty=true}if('calm' in m&&m.calm!==calm){calm=m.calm;A.fidget(!calm);dirty=true}if(m.act&&m.act!==A.act){A.go(m.act);dirty=true}
      if(m.shown)A.shown();if(m.enter)A.enter();if('poster' in m)poster=m.poster;
      if('hush' in m&&m.hush!==hush){hush=m.hush;A.hush(hush)}
      if('run' in m){run=m.run;if(!run&&raf){if(self.cancelAnimationFrame)self.cancelAnimationFrame(raf);raf=0;halt()}}   /* off the screen or into the background: at once, no picture more */
      if(run&&(dirty||!hush||m.enter)&&(stopped||calm))go();   /* still, but something changed: move for a moment and come to rest again */
    }else if(m.k==='once'){if(calm)return;A.once(m.s,m.o);if(run&&stopped)go()}
    else if(m.k==='look')A.look(m.x,m.y,m.s);
    else if(m.k==='turn'){A.turn(m.d,m.v);if(calm&&run){A.step(1/60);paint()}}
    else if(m.k==='snap'){   /* one big picture: drawn, copied and the screen's size put back before anything is shown */
      const w=cv.width,h=cv.height;let p=null;try{size(m.w,m.h);A.draw({view:m.view||view});p=createImageBitmap(cv)}catch(x){}size(w,h);A.draw({view:view});
      Promise.resolve(p).then(b=>say('snap',{id:m.id,b:b},b?[b]:[])).catch(()=>say('snap',{id:m.id}));
    }else if(m.k==='lose'){const x=H.gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}   /* only the checks ask for this */
    else if(m.k==='stat')say('stat',{id:m.id,frames:frames,stopped:stopped,act:A.act,shot:A.shot,q:q,w:cv.width,h:cv.height,t:A.t,dis:A.dis,gear:Object.assign({},A.g),wait:A.waiting});
  };
}
