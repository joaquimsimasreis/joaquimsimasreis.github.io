(() => {
'use strict';
if(window.Maquete)return; /* a maquete 3D (maquete3d.js) já assumiu o canvas */
const canvas=document.querySelector('#terrain'), controls=document.querySelector('#orbit'), host=document.querySelector('#scene3d');
const ctx=canvas.getContext('2d');
if(!ctx){document.querySelector('#aerial').click();document.querySelector('#three').disabled=true;return}
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), tau=2*Math.PI;
const defaults={yaw:-.38,pitch:.93,zoom:1};
const compact=matchMedia("(max-width:760px), (max-width:950px) and (pointer:coarse)"), wideScreen=matchMedia("(orientation:landscape)");
const home=()=>compact.matches?{yaw:wideScreen.matches?-.24:-.81,pitch:1.12,zoom:1}:{...defaults};
let cam=home(), w=0,h=0,ratio=1, targets=[],labels=[], frame=0,hover=0,gesture=false;
const touches=new Map();
const point=(x,z,y=0)=>[x-750,y,z-505];
const parcels=LOTS.map(l=>({...l,poly:l.points.split(' ').map(s=>{const [x,z]=s.split(',').map(Number);return point(x,z,8)})}));
const square=(x,z,dx,dz,y)=>[point(x,z,y),point(x+dx,z,y),point(x+dx,z+dz,y),point(x,z+dz,y)];
const ground=square(-75,213,1720,615,0);
const southRoad=[point(-56,687,1),point(1570,681,1),point(1595,722,1),point(-75,730,1)];
const westRoad=[point(-68,696,1),point(112,244,1),point(159,251,1),point(-12,697,1)];
const roof=square(778,491,238,109,64), wallBase=square(778,491,238,109,8);
const trees=[];
let seed=219; const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
for(let i=0;i<32;i++){const x=-18+random()*1590,z=747+random()*53,r=8+random()*11;trees.push({x,z,r})}
function projection(){
 const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch);
 const distance=2280/cam.zoom;
 if(compact.matches){
  const base=2280;
  const raw=([x,y,z],d)=>{const rx=x*cy-z*sy,rz=x*sy+z*cy,dep=d-rz*cp-y*sp,factor=base/Math.max(130,dep);return {x:rx*factor,y:(rz*sp-y*cp)*factor,dep,factor}};
  const ext=ground.flatMap(([x,y,z])=>[raw([x,y,z],base),raw([x,-43,z],base)]);
  const [left,right]=[Math.min(...ext.map(p=>p.x)),Math.max(...ext.map(p=>p.x))];
  const [top,bottom]=[Math.min(...ext.map(p=>p.y)),Math.max(...ext.map(p=>p.y))];
  const scale=Math.min((w-26)/(right-left),(h-36)/(bottom-top));
  return point=>{const p=raw(point,distance);return {...p,x:w/2+(p.x-(left+right)/2)*scale,y:h/2+(p.y-(top+bottom)/2)*scale,factor:p.factor*scale}};
 }
 const focal=distance*Math.min(w/1670,h/1000)*cam.zoom;
 return ([x,y,z])=>{const rx=x*cy-z*sy,rz=x*sy+z*cy, dep=distance-rz*cp-y*sp, factor=focal/Math.max(130,dep);return {x:w/2+rx*factor,y:h*.51+(rz*sp-y*cp)*factor,dep,factor}};
}
function path(points){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}
function face(ps,fill,stroke='',weight=1){path(ps);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke()}}
function caption(x,y,s,size,fg,bg){
 ctx.font='750 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 if(bg){const ww=ctx.measureText(s).width+size*.9;ctx.fillStyle=bg;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x-ww/2,y-size*.72,ww,size*1.44,5);else ctx.rect(x-ww/2,y-size*.72,ww,size*1.44);ctx.fill()}
 ctx.fillStyle=fg;ctx.fillText(s,x,y+.5);
}
const calmo=matchMedia('(prefers-reduced-motion: reduce)');
const lift=new Array(parcels.length).fill(8);let tween=null,spin=false,antes=0,entrou=false;
function draw(){
 frame=0;if(host.hidden||!w||!h)return;
 ctx.setTransform(ratio,0,0,ratio,0,0);
 const backdrop=ctx.createLinearGradient(0,0,0,h);
 backdrop.addColorStop(0,'#1a2b25');backdrop.addColorStop(1,'#0d1814');ctx.fillStyle=backdrop;ctx.fillRect(0,0,w,h);
 const project=projection(), P=poly=>poly.map(project);
 const sides=ground.map((v,i)=>{const b=ground[(i+1)%4];const q=P([v,b,[b[0],-43,b[2]],[v[0],-43,v[2]]]);return {q,dep:q.reduce((s,o)=>s+o.dep,0)/4}}).sort((a,b)=>b.dep-a.dep);
 for(const {q} of sides)face(q,'#263b30','#3b5344');
 face(P(ground),'#314637','#536550');
 face(P(southRoad),'#52625c');face(P(westRoad),'#52625c');
 function edge(a,b,color,width,dash=[]){const p=project(a),q=project(b);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
 edge(point(-63,709,2),point(1580,702,2),'#a7ad91',1,[7,6]);
 edge(point(-36,689,2),point(135,248,2),'#a7ad91',1,[7,6]);
 const active=Number(document.querySelector('.lot.active')?.dataset.lot)||1;
 targets=[];labels=[];
 for(const l of parcels){
  const pts=P(l.poly), cx=l.poly.reduce((s,o)=>s+o[0],0)/4, cz=l.poly.reduce((s,o)=>s+o[2],0)/4;
  const sel=l.n===active, hi=l.n===hover, available=!!LOTS[l.n-1].price;
  const topY=lift[l.n-1];
  const fora=window.loteFora?window.loteFora(l.n):false;
  ctx.globalAlpha=fora?.22:1;
  const raised=l.poly.map(o=>[o[0],topY,o[2]]);
  const shape=P(raised), shade=available?'#3b5934':'#633d38';
  for(let i=0;i<4;i++){const a=raised[i],b=raised[(i+1)%4];face(P([a,b,[b[0],1,b[2]],[a[0],1,a[2]]]),shade)}
  face(shape,available?(sel?'#c3df8d':hi?'#a4c87e':'#81a963'):(sel?'#db9c8a':hi?'#cb8276':'#ae7268'),sel?'#fff9cf':available?'#d3e7ab':'#e4ab9b',sel?2.25:1);
  targets.push({id:l.n,pts});
  const lab=project([cx,l.n===8?73:topY+2,cz]);
  const size=compact.matches?clamp(w/28,11,16):clamp(w/54,11,18);
  labels.push({id:l.n,x:lab.x,y:lab.y,r:size*1.15,txt:l.id,size,available,sel,fora})
 }
 ctx.globalAlpha=1;
 const roofSides=roof.map((v,i)=>{const j=(i+1)%4;const q=P([v,roof[j],wallBase[j],wallBase[i]]);return {q,k:i,dep:q.reduce((s,o)=>s+o.dep,0)/4}}).sort((a,b)=>b.dep-a.dep);
 for(const {q,k} of roofSides)face(q,['#74747a','#666b72','#515964','#636771'][k],'#394047');
 face(P(roof),'#97989b','#c5c4b8',1);
 for(let x=800;x<1000;x+=28)edge(point(x,495,65),point(x,595,65),'#777c82',.8);
 for(const {x,z,r} of trees){const p=project(point(x,z,18));const rr=Math.max(1.6,p.factor*r);ctx.fillStyle='#132f24';ctx.beginPath();ctx.ellipse(p.x+2,p.y+3,rr*1.3,rr*.76,0,0,tau);ctx.fill();ctx.fillStyle='#537352';ctx.beginPath();ctx.arc(p.x,p.y,rr,0,tau);ctx.fill();ctx.fillStyle='#729266';ctx.beginPath();ctx.arc(p.x-rr*.2,p.y-rr*.24,rr*.62,0,tau);ctx.fill()}
 if(compact.matches){
  const occupied=[];
  for(const l of labels){
   const ax=l.x,ay=l.y, halfW=l.size*1.05,halfH=l.size*.72;
   let placed=false;
   for(const radius of [0,8,14,20,27,34]){
    const steps=radius?12:1;
    for(let j=0;j<steps;j++){
     const angle=j*tau/steps,x=ax+radius*Math.cos(angle),y=ay+radius*Math.sin(angle);
     if(x<halfW+3||x>w-halfW-3||y<halfH+3||y>h-halfH-3)continue;
     if(occupied.some(b=>Math.abs(x-b.x)<halfW+b.halfW+1&&Math.abs(y-b.y)<halfH+b.halfH+1))continue;
     occupied.push({x,y,halfW,halfH});l.x=x;l.y=y;placed=true;break;
    }
    if(placed)break;
   }
   if(Math.hypot(l.x-ax,l.y-ay)>7){
    ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(l.x,l.y);ctx.strokeStyle='#e0e9d0';ctx.lineWidth=1;ctx.stroke();
   }
  }
 }
 for(const l of labels){ctx.globalAlpha=l.fora?.3:1;caption(l.x,l.y,l.txt,l.size,l.sel?'#172018':'#fff',l.sel?'#eff8c7':l.available?'#263e28':'#58322d');
  if(w>700&&cam.zoom>=1.1) caption(l.x,l.y+l.size*1.25,l.available?'Disponível':'Vendido',l.size*.68,'#fff',l.available?'#263e28':'#58322d')}
 ctx.globalAlpha=1;
 ctx.fillStyle='#b5c6b4';ctx.font='500 12px system-ui';ctx.textAlign='left';ctx.textBaseline='alphabetic';if(!compact.matches)ctx.fillText('Maquete ilustrativa • sem levantamento de relevo',14,h-14);
}
/* um só ciclo: eleva o lote sob o mouse ou escolhido, move a câmera com suavidade e gira sozinho */
function passo(t){
 const dt=Math.max(0,Math.min(50,antes?t-antes:16));antes=t;let mexe=false;
 const ativo=Number(document.querySelector('.lot.active')?.dataset.lot)||1;
 for(let i=0;i<lift.length;i++){const alvo=i+1===hover?34:i+1===ativo?27:8,d=alvo-lift[i];
  if(calmo.matches||Math.abs(d)<.25)lift[i]=alvo;else{lift[i]+=d*Math.min(1,dt/110);mexe=true}}
 if(tween){const k=calmo.matches?1:clamp((t-tween.t0)/tween.dur,0,1),e=1-Math.pow(1-k,3);
  for(const c of ['yaw','pitch','zoom'])cam[c]=tween.de[c]+(tween.para[c]-tween.de[c])*e;
  if(k<1)mexe=true;else tween=null}
 if(spin&&!host.hidden&&!document.hidden){cam.yaw+=dt*.00016;mexe=true}
 draw();
 if(mexe)frame=requestAnimationFrame(passo);else antes=0;
}
function redraw(){if(!frame)frame=requestAnimationFrame(passo)}
function vai(para,dur=480){tween={de:{...cam},para:{...cam,...para},t0:performance.now(),dur};redraw()}
function gira(v){if(spin===v)return;spin=v;document.dispatchEvent(new CustomEvent('maquete-giro',{detail:v}));redraw()}
function avisa(n,e){document.dispatchEvent(new CustomEvent('lote-hover',{detail:{n,x:e?.clientX||0,y:e?.clientY||0}}))}
window.Maquete={redraw};
if(!calmo.matches&&'IntersectionObserver' in window){
 new IntersectionObserver((es,o)=>{if(entrou||!es[0].isIntersecting)return;entrou=true;o.disconnect();
  const fim={...cam};cam.yaw-=.9;cam.zoom*=.78;lift.fill(1);vai(fim,1300)},{threshold:.35}).observe(canvas);
}
new ResizeObserver(()=>{if(host.hidden)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;w=r.width;h=r.height;ratio=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);redraw()}).observe(canvas);
function inside(x,y,p){let v=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)v=!v}return v}
function hit(e){
 const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
 let closest=0,dist=Infinity;
 for(const l of labels){const d=Math.hypot(l.x-x,l.y-y);if(d<dist&&d<(compact.matches?Math.max(l.r,17):l.r)){dist=d;closest=l.id}}
 const n=closest||targets.find(q=>inside(x,y,q.pts))?.id||0;
 return n&&!window.loteFora?.(n)?n:0;
}
function two(){const p=[...touches.values()];return Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;gira(false);tween=null;avisa(0);canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});gesture=gesture||touches.size>1;canvas.classList.add('drag')});
canvas.addEventListener('pointermove',e=>{const p=touches.get(e.pointerId);if(!p){const n=hit(e);if(e.pointerType==='mouse')avisa(n,e);if(n!==hover){hover=n;canvas.classList.toggle('hot',!!n);redraw()}return}
 const before=touches.size===2?two():0,dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(touches.size===1){if(Math.hypot(p.x-p.startX,p.y-p.startY)>5)gesture=true;if(gesture){cam.yaw+=dx*.007;if(e.pointerType!=='touch'||!compact.matches)cam.pitch=clamp(cam.pitch+dy*.006,.38,1.48)}}
 else if(touches.size===2&&before>4)cam.zoom=clamp(cam.zoom*two()/before,.63,2.55);
 redraw();
});
function release(e,cancel){if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);if(!touches.size){canvas.classList.remove('drag');if(!gesture&&!cancel){const n=hit(e);if(n){select(n);redraw()}}gesture=false}}
canvas.addEventListener('pointerup',e=>release(e,false));canvas.addEventListener('pointercancel',e=>release(e,true));
canvas.addEventListener('lostpointercapture',e=>release(e,true));
canvas.addEventListener('pointerleave',()=>{hover=0;avisa(0);redraw()});
controls.addEventListener('click',e=>{const act=e.target.closest('[data-action]')?.dataset.action;if(!act||act==='full')return;
 if(act==='spin'){gira(!spin);return}
 gira(false);const c=tween?tween.para:cam,p={yaw:c.yaw,pitch:c.pitch,zoom:c.zoom};
 if(act==='reset')Object.assign(p,home());if(act==='in')p.zoom=clamp(c.zoom*1.23,.63,2.55);if(act==='out')p.zoom=clamp(c.zoom/1.23,.63,2.55);if(act==='left')p.yaw=c.yaw-.31;if(act==='right')p.yaw=c.yaw+.31;if(act==='top'){p.pitch=1.48;if(compact.matches){p.yaw=0;p.zoom=1}}vai(p)});
canvas.addEventListener('keydown',e=>{const key={'ArrowLeft':'left','ArrowRight':'right','+':'in','-':'out','Home':'reset'}[e.key];if(key){e.preventDefault();controls.querySelector('[data-action='+key+']').click()}});
compact.addEventListener('change',()=>{cam=home();redraw()});
wideScreen.addEventListener('change',()=>{if(compact.matches){cam=home();redraw()}});
new MutationObserver(redraw).observe(document.querySelector('#data'),{subtree:true,childList:true});
document.querySelector('#three').addEventListener('click',redraw);
})();
