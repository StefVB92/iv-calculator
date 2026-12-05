import fs from 'node:fs';
export function testZoomPolicy(html){
 let count=0;const check=(ok,message)=>{if(!ok)throw Error(message);count++};
 const viewport=html.match(/<meta name="viewport" content="([^"]+)"/)?.[1]||'';
 check(viewport.includes('width=device-width')&&viewport.includes('initial-scale=1'),'viewport');
 check(!/user-scalable\s*=\s*(no|0)|maximum-scale\s*=/i.test(viewport),'accessible pinch zoom');
 const style=html.slice(html.indexOf('/* N29:'),html.indexOf('</style>',html.indexOf('/* N29:')));
 check(style.includes('html,body,main,dialog,button,a,summary,label,input,select,textarea{touch-action:manipulation}'),'pan and pinch policy');
 check(style.includes('dialog textarea,dialog select{font-size:max(16px,1em)}'),'minimum input font');
 check(!/touch-action\s*:\s*none/.test(style),'no touch-action none');
 check(!/preventDefault\(|gesturestart|gesturechange|touchstart|touchend/.test(style),'no gesture cancellation');
 return count;
}

// N29: actual handler registration exercised with synthetic touch sequences.
export function testMainTapGuard(html){
 const start=html.indexOf('function installMainTapGuard('),end=html.indexOf('// End N29 main-screen fallback.',start);
 if(start<0||end<0)throw Error('guard source missing');
 const install=new Function(html.slice(start,end)+'\nreturn installMainTapGuard')();
 let checks=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 let at=0,dialog=false;const listeners={};
 const main={contains:t=>t?.main===true};
 const doc={querySelector:s=>s==='main'?main:s==='dialog[open]'&&dialog?{}:null,addEventListener:(name,fn,opts)=>{listeners[name]={fn,opts}}};
 const button={main:true,disabled:false,clicks:0,click(){this.clicks++},closest(){return this}};
 const other={main:true,disabled:false,clicks:0,click(){this.clicks++},closest(){return this}};
 const plain={main:true,closest:()=>null},outside={main:false,closest:()=>null};
 install(doc,()=>at);
 check(listeners.touchend.opts.passive===false,'cancelable end listener');
 check(['touchstart','touchmove','touchcancel'].every(k=>listeners[k].opts.passive===true),'passive tracking');
 const t=(x=0,y=0,id=1)=>({clientX:x,clientY:y,identifier:id});
 const fire=(name,target,touches,changed,cancelable=true,already=false)=>{
  const e={target,touches,changedTouches:changed,cancelable,defaultPrevented:already,preventDefault(){if(this.cancelable)this.defaultPrevented=true}};
  listeners[name].fn(e);return e;
 };
 const clear=()=>{fire('touchcancel',plain,[],[]);at+=1000;button.clicks=0;other.clicks=0;button.disabled=false;dialog=false};
 const tap=(target,x=0,y=0,{duration=40,gap=80,cancelable=true,already=false}={})=>{at+=gap;const p=t(x,y);fire('touchstart',target,[p],[p]);at+=duration;return fire('touchend',target,[],[p],cancelable,already)};
 clear();check(!tap(button).defaultPrevented&&button.clicks===0,'first native tap');
 check(tap(button).defaultPrevented&&button.clicks===1,'second tap replayed once');
 check(tap(button).defaultPrevented&&button.clicks===2,'third rapid tap replayed once');
 clear();tap(button);check(tap(other,20).defaultPrevented&&other.clicks===1&&button.clicks===0,'adjacent button activation');
 clear();tap(button);check(!tap(other,80).defaultPrevented&&other.clicks===0,'distant taps native');
 clear();tap(plain);check(tap(plain).defaultPrevented&&button.clicks===0,'background double tap');
 clear();tap(button);button.disabled=true;check(tap(button).defaultPrevented&&button.clicks===0,'disabled button not replayed');
 clear();tap(button);check(!tap(button,0,0,{gap:400}).defaultPrevented,'slow taps native');
 clear();tap(button);check(!tap(button,0,0,{duration:400}).defaultPrevented,'long press native');
 clear();tap(button);check(!tap(button,0,0,{cancelable:false}).defaultPrevented&&button.clicks===0,'noncancelable native');
 clear();tap(button);check(tap(button,0,0,{already:true}).defaultPrevented&&button.clicks===0,'already handled not replayed');
 clear();tap(plain);const p=t(),q=t(30,0,2);fire('touchstart',plain,[p],[p]);fire('touchstart',plain,[p,q],[q]);check(!fire('touchend',plain,[p],[q]).defaultPrevented&&!fire('touchend',plain,[],[p]).defaultPrevented,'pinch untouched');
 check(!tap(plain).defaultPrevented,'pinch clears tap history');
 clear();tap(plain);fire('touchstart',plain,[p],[p]);fire('touchmove',plain,[t(0,50)],[t(0,50)]);check(!fire('touchend',plain,[],[t(0,50)]).defaultPrevented,'pan untouched');
 clear();tap(plain);check(!tap(outside).defaultPrevented,'outside main untouched');check(!tap(plain).defaultPrevented,'outside clears sequence');
 clear();tap(button);dialog=true;check(!tap(button).defaultPrevented&&button.clicks===0,'open dialog untouched');
 clear();tap(button);fire('touchstart',button,[p],[p]);check(!fire('touchend',button,[],[t(0,0,2)]).defaultPrevented,'different touch id native');
 clear();tap(button);fire('touchstart',button,[p],[p]);fire('touchcancel',button,[],[p]);check(!fire('touchend',button,[],[p]).defaultPrevented,'cancel clears sequence');
 return checks;
}
if(process.argv[1]?.endsWith('test-zoom-policy.mjs')){const html=fs.readFileSync('index.html','utf8');console.log(JSON.stringify({policy:testZoomPolicy(html),guard:testMainTapGuard(html)}))}
