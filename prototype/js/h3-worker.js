/* h3-worker.js: the hunter's own thread. knight.js builds the worker from the text of this function and of the four other h3-*.js files, hands it the canvas once
   and from then on only sends short messages: what he wears, what he does, how big he is, where the finger is. Drawing him never costs the app a millisecond.
   The loop runs only while he moves: when the page says hush he slows down, stands still, and nothing is drawn until the next message.
   Evenness comes first (0.20): a picture that comes late is worse than one with fewer dots, so when more than a quarter of the pictures come late he gets fewer dots,
   down to half; when that is not enough he takes every second beat of the screen, evenly, instead of stumbling. What this phone can do is remembered by the page. */
'use strict';
function H3Worker(){
  let cv=null,H=null,A=null,run=false,calm=false,hush=0,W=300,Y=300,FW=300,FY=300,q=1,half=false,last=0,raw=0,raf=0,frames=0,first=false,dirty=true,view={k:1,y:0},stopped=true,poster=null,col='',soft=false;
  /* the pace: pictures, late ones and time of this window; pictures still to be ignored; beats of 90 a second and of faster screens seen */
  let n=0,late=0,sum=0,skip=0,f90=0,f120=0,good=false,tops=1,falls=0,tried=0,worst=0;
  const say=(k,o,t)=>self.postMessage(Object.assign({k:k},o),t||[]),now=()=>performance.now();
  const next=f=>self.requestAnimationFrame?self.requestAnimationFrame(f):setTimeout(()=>f(now()),16);
  const size=(w,h)=>{w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h};
  const paint=()=>{size(W*q,Y*q);A.draw({view:view});frames++;dirty=false;if(!first){first=true;say('first')}};
  /* at rest he is drawn once more with every dot the screen has, but only where he can be seen */
  const halt=sharp=>{
    stopped=true;last=raw=0;n=late=sum=0;
    if(A&&sharp){size(FW,FY);A.draw({view:view});frames++;if(poster&&A.settled&&cv.convertToBlob){const k=poster;poster=null;try{A.draw({view:view});cv.convertToBlob({type:'image/webp',quality:.86}).then(b=>say('poster',{key:k,b:b})).catch(()=>{})}catch(e){}}}
    say('still',{frames:frames});
  };
  const beat=()=>(f90>8&&f90>f120?11.1:16.7)*(half?f90>8&&f90>f120?2:f120>8?1.5:2:1);
  const less=k=>{q=Math.max(.5,q*k);tops=Math.min(tops,q);falls++;good=false;skip=16;say('q',{q:q,half:half})};
  const pace=ms=>{
    if(skip>0){skip--;return}if(ms>900)return;
    const b=beat();n++;sum+=ms;if(ms>b*1.3)late++;if(n<40&&(sum<1100||n<8))return;
    const a=sum/n,l=late/n;n=late=sum=0;good=l<.08;
    if(l<=.25){worst=0;return}
    if(q>.5){less(Math.max(.6,Math.min(.86,Math.sqrt(b/a)*.97)));return}
    if(!half){half=true;skip=16;say('q',{q:q,half:half});return}
    if(a>75&&!soft&&++worst>2){run=false;say('slow')}
  };
  const tick=t=>{
    raf=0;if(!A||!run){halt(false);return}
    if(raw){const d=t-raw;f120=f120*.98+(d>4&&d<9.5?1:0);f90=f90*.98+(d>=9.5&&d<13?1:0)}raw=t;
    const ms=last?t-last:16.7;if(last&&ms<(half?19:9.5)){raf=next(tick);return}   /* never faster than the eye needs: a 120 Hz screen gets every second picture */
    last=t;A.step(Math.min(ms/1000,.05),ms/1000);paint();pace(ms);if(!run){halt(false);return}
    if(hush&&A.still()){halt(hush<2);return}
    raf=next(tick);
  };
  const go=()=>{
    if(!A||!run)return;
    if(calm){if(!dirty)return;/* animations removed: one picture, a new one only when something about him changed */for(let i=0;i<100;i++)A.step(1/30);A.shown();A.step(1/60);paint();halt(true);return}
    if(raf)return;
    /* after a rest he may try more dots again, twice at most */
    if(q<1&&good&&falls<3&&now()-tried>6e4){tried=now();q=Math.min(1,q/.82);if(q>.6)half=false}
    stopped=false;skip=10;last=raw=0;raf=next(tick);
  };
  self.onmessage=e=>{
    const m=e.data;
    if(m.k==='init'){
      cv=m.cv;soft=!!m.soft;if(m.q){q=Math.max(.5,Math.min(1,m.q));half=!!m.half;good=true;tried=now()}cv.addEventListener('webglcontextlost',x=>{x.preventDefault();run=false;A=null;say('lost')});
      const no=x=>say('none',{why:String(x&&x.message||x)});
      H3Mesh(m.D).then(M=>{H=HunterEngine(cv,M,{keep:false,soft:m.soft});if(!H){say('none');return}
        /* the graphics driver prepares his programs beside us; he comes when they are done */
        const t0=now(),wait=()=>{try{if(H.busy()&&now()-t0<12000){setTimeout(wait,24);return}H.link();A=H3Acts(H,M);say('ready')}catch(x){if(H.gl.isContextLost())say('lost');else no(x)}};wait()}).catch(no);return;
    }
    if(!A)return;
    if(m.k==='set'){
      if(m.w&&(m.w!==W||m.h!==Y)){W=m.w;Y=m.h;dirty=true;skip=Math.max(skip,16)}if(m.fw){FW=m.fw;FY=m.fh}if(m.air)A.air(m.air.at,m.air.hot);if(m.view&&(m.view.k!==view.k||m.view.y!==view.y)){view=m.view;dirty=true}if(m.gear&&A.gear(m.gear))dirty=true;if(m.col&&JSON.stringify(m.col)!==col){col=JSON.stringify(m.col);A.colours(m.col);dirty=true}if('calm' in m&&m.calm!==calm){calm=m.calm;A.fidget(!calm);dirty=true}if(m.act){if(m.act!==A.act)dirty=true;A.go(m.act)}
      if(m.shown)A.shown();if(m.enter)A.enter();if('poster' in m)poster=m.poster;
      if('hush' in m&&m.hush!==hush){hush=m.hush;A.hush(hush)}
      if('run' in m){run=m.run;if(!run&&raf){if(self.cancelAnimationFrame)self.cancelAnimationFrame(raf);raf=0;halt(false)}}   /* off the screen or into the background: at once, no picture more */
      if(run&&(dirty||!hush||m.enter)&&(stopped||calm))go();   /* still, but something changed: move for a moment and come to rest again */
    }else if(m.k==='once'){if(calm)return;A.once(m.s,m.o);if(run&&stopped)go()}
    else if(m.k==='look')A.look(m.x,m.y,m.s);
    else if(m.k==='turn'){A.turn(m.d,m.v);if(calm&&run){A.step(1/60);paint()}else if(run&&stopped)go()}
    else if(m.k==='whole')A.whole();
    else if(m.k==='snap'){   /* one big picture: drawn, copied and the screen's size put back before anything is shown */
      const w=cv.width,h=cv.height;let p=null;try{size(m.w,m.h);A.draw({view:m.view||view,noair:true});p=createImageBitmap(cv)}catch(x){}size(w,h);A.draw({view:view});skip=Math.max(skip,16);
      Promise.resolve(p).then(b=>say('snap',{id:m.id,b:b},b?[b]:[])).catch(()=>say('snap',{id:m.id}));
    }else if(m.k==='lose'){const x=H.gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}   /* only the checks ask for this */
    else if(m.k==='boom')throw new Error('a check')
    else if(m.k==='stat')say('stat',{id:m.id,frames:frames,stopped:stopped,act:A.act,shot:A.shot,q:q,half:half,w:cv.width,h:cv.height,t:A.t,dis:A.dis,gear:Object.assign({},A.g),wait:A.waiting,air:A.wind,settled:A.settled});
  };
}
