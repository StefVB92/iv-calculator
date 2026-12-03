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
if(process.argv[1]?.endsWith('test-zoom-policy.mjs'))console.log(testZoomPolicy(fs.readFileSync('index.html','utf8')));
