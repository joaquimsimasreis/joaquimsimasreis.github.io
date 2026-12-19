/* Maquete 3D de verdade (Three.js): a foto aérea é o chão, os lotes são peças que sobem,
   o entorno ganha volume e a câmera voa. Sem WebGL, maquete.js (2D) assume. */
(() => {
'use strict';
const canvas=document.querySelector('#terrain'),controls=document.querySelector('#orbit'),host=document.querySelector('#scene3d');
if(!window.THREE||!canvas)return;
let renderer;
try{
 const teste=document.createElement('canvas');
 if(!(teste.getContext('webgl2')||teste.getContext('webgl')))return;
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
}catch{return}
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const calmo=matchMedia('(prefers-reduced-motion: reduce)');
const compact=matchMedia('(max-width:760px), (max-width:950px) and (pointer:coarse)');
const W=1600,H=899,X=px=>px-W/2,Z=py=>py-H/2;
const brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const m2=v=>Math.round(v).toLocaleString('pt-BR')+' m²';

renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0x9fb4a8,2600,6200);
const camera=new THREE.PerspectiveCamera(38,2,5,12000);

/* luz */
const amb=new THREE.HemisphereLight(0xffffff,0x5d6b55,.72);scene.add(amb);
const sun=new THREE.DirectionalLight(0xfff2dc,.5);sun.castShadow=true;
const fino=matchMedia('(pointer:coarse)').matches?1024:2048;sun.shadow.mapSize.set(fino,fino);sun.shadow.bias=-.0006;
Object.assign(sun.shadow.camera,{left:-950,right:950,top:650,bottom:-650,near:100,far:3200});
sun.shadow.camera.updateProjectionMatrix();scene.add(sun);
let hora=11;
function luz(){
 const a=(hora-6)/12*Math.PI,alt=Math.max(.12,Math.sin(a));
 sun.position.set(Math.cos(a)*1100,alt*950+80,420);
 const quente=1-alt;
 sun.color.setRGB(1,.96-quente*.3,.9-quente*.5);
 sun.intensity=.3+alt*.3;amb.intensity=.45+alt*.32;
 host.style.setProperty('--ceu',quente>.45?'#e8a873':'#a9c9dd');
 scene.fog.color.set(quente>.45?0xc79a78:0x9fb4a8);
}

/* chão */
const foto=new THREE.TextureLoader().load('aerea.webp',()=>{plantar();pede()});
foto.encoding=THREE.sRGBEncoding;foto.anisotropy=renderer.capabilities.getMaxAnisotropy();
const lambert=o=>new THREE.MeshLambertMaterial(o);
const fora_=new THREE.Mesh(new THREE.PlaneGeometry(9000,9000),lambert({color:0x2c4025}));
fora_.rotation.x=-Math.PI/2;fora_.position.y=-3;scene.add(fora_);
const chao=new THREE.Mesh(new THREE.PlaneGeometry(W,H),lambert({map:foto}));
chao.rotation.x=-Math.PI/2;chao.receiveShadow=true;scene.add(chao);

/* face plana com a própria foto como textura; pontos em pixels da foto */
function tampa(p,y){
 const g=new THREE.BufferGeometry(),pos=[],uv=[];
 p.forEach(([x,z])=>{pos.push(X(x),y,Z(z));uv.push(x/W,1-z/H)});
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex([0,3,2,0,2,1]);g.computeVertexNormals();return g;
}
function paredes(p,y0,y1){
 const g=new THREE.BufferGeometry(),pos=[],idx=[];
 p.forEach(([x,z],i)=>{const [x2,z2]=p[(i+1)%p.length],n=pos.length/3;
  pos.push(X(x),y0,Z(z),X(x2),y0,Z(z2),X(x2),y1,Z(z2),X(x),y1,Z(z));idx.push(n,n+1,n+2,n,n+2,n+3)});
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const retangulo=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
function predio(pai,[x0,y0,x1,y1,alt,parede]){
 const p=retangulo(x0,y0,x1,y1),g=new THREE.Group();
 const muro=new THREE.Mesh(paredes(p,0,alt),lambert({color:parede,side:THREE.DoubleSide}));
 const teto=new THREE.Mesh(tampa(p,alt),lambert({map:foto}));
 muro.castShadow=teto.castShadow=true;muro.receiveShadow=true;g.add(muro,teto);pai.add(g);return g;
}

/* entorno: construções contornadas sobre a foto [x0,y0,x1,y1,altura,cor] */
const entorno=new THREE.Group();scene.add(entorno);
[[512,144,812,252,30,0x8d9291],[512,250,762,325,26,0x7e8384],[808,176,958,256,30,0x8d9291],[786,262,958,325,24,0x7e8384],
 [281,133,314,204,20,0xe4ddd0],[315,118,366,232,24,0xe4ddd0],[259,232,340,280,20,0xd9cfbf],[200,238,258,280,16,0xd9cfbf],[282,284,340,320,16,0xe4ddd0],[0,148,80,198,22,0xe4ddd0],
 [874,2,975,68,24,0xb9bcbb],[1000,2,1055,42,18,0xe4ddd0],[996,54,1036,110,20,0xb9bcbb],[1126,0,1180,84,24,0xc9d2d8],[1136,84,1176,118,16,0xe4ddd0],
 [1248,60,1288,112,20,0xe4ddd0],[1300,68,1340,120,20,0xe4ddd0],[1378,22,1415,76,20,0xd9cfbf],[1422,32,1458,88,18,0xe4ddd0],[1492,20,1520,88,18,0xd9cfbf],
 [1048,223,1086,286,20,0xe4ddd0],[1088,218,1140,266,18,0xe4ddd0],[1150,196,1204,244,20,0xd9cfbf],[1176,242,1208,274,14,0xe4ddd0],[1218,176,1270,216,18,0xe4ddd0],
 [1364,160,1414,218,20,0xd9cfbf],[1426,153,1478,212,20,0xe4ddd0],[1322,208,1354,260,18,0xd9cfbf],[1488,238,1530,298,20,0xe4ddd0],[1492,330,1532,382,18,0xd9cfbf],[1053,184,1085,220,18,0xc9d2d8]
].forEach(b=>predio(entorno,b));

/* lotes */
const lotes=LOTS.map(l=>{
 const p=l.points.split(' ').map(s=>s.split(',').map(Number));
 const g=new THREE.Group();scene.add(g);
 const base=new THREE.Mesh(paredes(p,-34,8),lambert({color:0x5d9a4a,side:THREE.DoubleSide}));
 const topo=new THREE.Mesh(tampa(p,8),lambert({map:foto}));topo.receiveShadow=true;topo.userData.n=l.n;
 const veu=new THREE.Mesh(tampa(p,8.6),new THREE.MeshBasicMaterial({color:0x8fd36b,transparent:true,opacity:.16,depthWrite:false}));
 const linha=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(p.map(([x,z])=>new THREE.Vector3(X(x),9.4,Z(z)))),new THREE.LineBasicMaterial({color:0xffffff}));
 g.add(base,topo,veu,linha);
 const c=p.reduce((a,[x,z])=>[a[0]+x/p.length,a[1]+z/p.length],[0,0]);
 const rot=document.createElement('button');rot.type='button';rot.className='rot3d';rot.tabIndex=-1;
 return {l,p,g,base,topo,veu,c,rot,y:0};
});
/* galpão existente no lote 08 (está na foto) */
predio(lotes[7].g,[815,534,1066,627,34,0x8d9291]);

/* árvores: só onde a foto mostra mata */
const matas=[];
function plantar(){
 if(matas.length||!foto.image)return;
 const c=document.createElement('canvas');c.width=400;c.height=225;
 const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(foto.image,0,0,400,225);
 const d=x.getImageData(0,0,400,225).data;
 let seed=77;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 const verde=(px,py)=>{const i=((py/H*224|0)*400+(px/W*399|0))*4;return d[i+1]>d[i]+6&&d[i+1]<125&&d[i+1]>25};
 const tronco=new THREE.ConeGeometry(1,1,6);tronco.translate(0,.5,0);
 function bosque(pai,[x0,y0,x1,y1],n,y){
  const pontos=[];
  for(let t=0;t<n*4&&pontos.length<n;t++){const px=x0+rnd()*(x1-x0),py=y0+rnd()*(y1-y0);if(verde(px,py))pontos.push([px,py])}
  const im=new THREE.InstancedMesh(tronco,lambert({color:0xffffff}),pontos.length),o=new THREE.Object3D(),cor=new THREE.Color();
  pontos.forEach(([px,py],i)=>{const r=7+rnd()*9;o.position.set(X(px),y,Z(py));o.scale.set(r,r*(1.5+rnd()),r);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,cor.setHSL(.26+rnd()*.07,.42,.17+rnd()*.11))});
  im.castShadow=true;pai.add(im);matas.push(im);
 }
 bosque(entorno,[0,712,1600,899],520,0);
 bosque(entorno,[1495,330,1600,668],110,0);
 bosque(entorno,[1060,240,1500,325],60,0);
 bosque(lotes[8].g,[1134,345,1290,665],70,8);
 bosque(lotes[9].g,[1308,345,1478,665],70,8);
}

/* rótulos */
const palco=document.createElement('div');palco.className='stage3d';canvas.before(palco);palco.append(canvas);
const camada=document.createElement('div');camada.className='rots';palco.append(camada);
lotes.forEach(o=>{camada.append(o.rot);o.rot.addEventListener('click',()=>escolhe(o.l.n));o.rot.addEventListener('pointerenter',e=>{hover=o.l.n;avisa(hover,e);pede()});o.rot.addEventListener('pointerleave',()=>{hover=0;avisa(0);pede()})});
const legenda=document.createElement('div');legenda.className='tour-cap';legenda.hidden=true;palco.append(legenda);

/* câmera em órbita */
let w=0,h=0;
const meio=()=>({x:X(750),y:0,z:Z(505)});
function casa(){
 const asp=w&&h?w/h:1.8,pe=compact.matches&&asp<1.3;
 return pe?{yaw:-1.22,pitch:.98,dist:clamp(1750/asp,1500,2700),...meio()}:{yaw:-.3,pitch:.82,dist:clamp(2250/asp,1050,2300),...meio()};
}
let cam=casa(),tween=null,spin=false,tour=null,hover=0,frame=0,antes=0,entrou=false,mexeu=false,nomes=true;
function vai(para,dur=750){
 const de={...cam},alvo={...cam,...para};
 alvo.pitch=clamp(alvo.pitch,.1,1.54);alvo.dist=clamp(alvo.dist,180,3200);alvo.x=clamp(alvo.x,-850,850);alvo.z=clamp(alvo.z,-480,480);
 let d=alvo.yaw-de.yaw;alvo.yaw=de.yaw+Math.atan2(Math.sin(d),Math.cos(d));
 if(calmo.matches){cam=alvo;tween=null}else tween={de,alvo,t0:performance.now(),dur};
 pede();
}
function focar(n,extra){const o=lotes[n-1];vai({x:X(o.c[0]),z:Z(o.c[1]),y:0,dist:compact.matches?900:620,pitch:.72,...extra},1100)}
function gira(v){if(spin===v)return;spin=v;document.dispatchEvent(new CustomEvent('maquete-giro',{detail:v}));pede()}
function avisa(n,e){document.dispatchEvent(new CustomEvent('lote-hover',{detail:{n,x:e?.clientX||0,y:e?.clientY||0}}))}
function escolhe(n){if(window.loteFora?.(n))return;parar();ultimoSel=n;select(n);focar(n);avisa(0)}

/* barra de ferramentas */
const barra=document.createElement('div');barra.className='tools3d';
barra.innerHTML='<button type="button" data-t="tour" aria-pressed="false">▶ Voo guiado</button><button type="button" data-t="chao" aria-pressed="false">Ver do chão</button><button type="button" data-t="sim" aria-pressed="false">Simular galpão</button><button type="button" data-t="nomes" aria-pressed="true">Valores</button><button type="button" data-t="entorno" aria-pressed="true">Entorno 3D</button><label>Iluminação (ilustrativa) <input type="range" min="6.6" max="17.4" step="0.2" value="11" aria-label="Iluminação ilustrativa"></label>';
palco.after(barra);
const painel=document.createElement('div');painel.className='sim3d';painel.hidden=true;
painel.innerHTML='<label>Ocupação do lote <output></output><input type="range" min="15" max="70" step="5" value="45"></label><label>Altura <output></output><input type="range" min="4" max="12" step="1" value="8"></label><p aria-live="polite"></p><small>Simulação ilustrativa de volume. Não considera recuos nem as regras de construção do município.</small>';
barra.after(painel);
const [ocup,alt]=painel.querySelectorAll('input'),[oOcup,oAlt]=painel.querySelectorAll('output'),aviso=painel.querySelector('p');
const bt=t=>barra.querySelector('[data-t='+t+']');
let galpao=null,simChave='';
function simular(){
 const ligado=bt('sim').getAttribute('aria-pressed')==='true',o=lotes[ativo()-1];
 const chave=ligado?[o.l.n,o.l.price,o.l.area,ocup.value,alt.value].join():'';
 painel.hidden=!ligado;
 if(chave===simChave)return;simChave=chave;
 if(galpao){galpao.parent.remove(galpao);galpao=null}
 if(!ligado)return;
 const f=ocup.value/100,a=+alt.value;oOcup.textContent=ocup.value+'%';oAlt.textContent=a+' m';
 if(!o.l.price){aviso.textContent='Lote '+o.l.id+' já foi vendido. Escolha um lote disponível para simular.';return}
 aviso.innerHTML='Lote '+o.l.id+': cerca de <b>'+m2(o.l.area*f)+'</b> cobertos e <b>'+m2(o.l.area*(1-f))+'</b> de pátio.';
 /* escala aproximada: área do lote ÷ área do desenho */
 let px2=0;o.p.forEach(([x,z],i)=>{const [x2,z2]=o.p[(i+1)%4];px2+=x*z2-x2*z});
 const porPx=Math.sqrt(o.l.area/Math.abs(px2/2)),k=Math.sqrt(f),H3=a/porPx;
 const q=o.p.map(([x,z])=>[o.c[0]+(x-o.c[0])*k,o.c[1]+(z-o.c[1])*k]);
 galpao=new THREE.Group();
 const muro=new THREE.Mesh(paredes(q,8,8+H3),lambert({color:0xf1efe8,side:THREE.DoubleSide}));
 const teto=new THREE.Mesh(tampa(q,8+H3),lambert({color:0x5f7480,side:THREE.DoubleSide}));
 const arestas=new THREE.LineSegments(new THREE.EdgesGeometry(muro.geometry),new THREE.LineBasicMaterial({color:0x20352c}));
 muro.castShadow=teto.castShadow=true;galpao.add(muro,teto,arestas);o.g.add(galpao);
}
const ativo=()=>Number(document.querySelector('.lot.active')?.dataset.lot)||1;
let ultimoSel=ativo();
function parar(){if(!tour)return;clearTimeout(tour.t);tour=null;legenda.hidden=true;bt('tour').setAttribute('aria-pressed','false');bt('tour').textContent='▶ Voo guiado';gira(false)}
function voar(){
 parar();gira(false);bt('chao').setAttribute('aria-pressed','false');if(matas[0])matas[0].visible=true;
 const fila=lotes.filter(o=>o.l.price&&!window.loteFora?.(o.l.n));
 if(!fila.length)return;
 let i=0;tour={t:0};bt('tour').setAttribute('aria-pressed','true');bt('tour').textContent='■ Parar voo';
 const passo_=()=>{
  if(!tour)return;
  if(i>=fila.length){parar();vai(casa(),1400);return}
  const o=fila[i++];ultimoSel=o.l.n;select(o.l.n);focar(o.l.n,{yaw:-.9+i*.45,pitch:i%2?.55:.8});
  legenda.hidden=false;legenda.innerHTML='<b>Lote '+o.l.id+'</b>'+m2(o.l.area)+' · '+brl(o.l.price)+'<small>'+i+' de '+fila.length+' disponíveis</small>';
  tour.t=setTimeout(passo_,3400);
 };
 passo_();
}
barra.addEventListener('click',e=>{
 const b=e.target.closest('[data-t]');if(!b)return;
 const t=b.dataset.t,on=b.getAttribute('aria-pressed')!=='true';
 if(t==='tour'){on?voar():(parar(),vai(casa()));return}
 parar();b.setAttribute('aria-pressed',String(on));
 if(t==='chao'){gira(false);if(on)focar(ativo(),{yaw:-.25,pitch:.2,dist:compact.matches?520:400,y:14});else focar(ativo())}
 /* do chão, a mata da frente sai da frente da câmera */
 if(matas[0])matas[0].visible=bt('chao').getAttribute('aria-pressed')!=='true';
 if(t==='sim'&&on)focar(ativo(),{pitch:.6});
 if(t==='nomes')nomes=on;
 if(t==='entorno')entorno.visible=on;
 redraw();
});
barra.querySelector('input').addEventListener('input',e=>{hora=+e.target.value;luz();pede()});
[ocup,alt].forEach(i=>i.addEventListener('input',redraw));

/* desenho sob demanda */
const v=new THREE.Vector3();
function estado(){
 const sel=ativo();let mexe=false;
 lotes.forEach(o=>{
  const n=o.l.n,aberto=!!o.l.price,fora=!!window.loteFora?.(n),s=n===sel,q=n===hover;
  o.base.material.color.set(s?0xe2b45f:aberto?0x5d9a4a:0xa8503f);
  o.topo.material.color.setScalar(fora?.38:1);
  o.veu.material.color.set(s?0xffdc7a:aberto?0x8fd36b:0xd9604a);
  o.veu.material.opacity=fora?.05:s?.26:q?.34:aberto?.16:.26;
  const noChao=bt('chao').getAttribute('aria-pressed')==='true';
  const alvo=noChao?0:s?36:q?24:0;
  if(Math.abs(alvo-o.y)>.3){o.y+=(alvo-o.y)*(calmo.matches?1:.2);mexe=true}else o.y=alvo;
  o.g.position.y=o.y;
  const texto='<b>'+o.l.id+'</b>'+(nomes?'<span>'+(aberto?'R$ '+Math.round(o.l.price/1000)+' mil':'Vendido')+'</span>':'');
  if(o.rot.dataset.t!==texto){o.rot.dataset.t=texto;o.rot.innerHTML=texto}
  o.rot.className='rot3d'+(aberto?'':' sold')+(s?' on':'')+(fora?' off':'');
 });
 return mexe;
}
function posiciona(){
 const cp=Math.cos(cam.pitch);
 camera.position.set(cam.x+cam.dist*cp*Math.sin(cam.yaw),cam.y+cam.dist*Math.sin(cam.pitch),cam.z+cam.dist*cp*Math.cos(cam.yaw));
 camera.lookAt(cam.x,cam.y,cam.z);camera.updateMatrixWorld();
}
function quadro(agora){
 frame=0;if(host.hidden||!w||!h)return;
 const dt=Math.min(64,agora-(antes||agora));antes=agora;let mexe=false;
 if(tween){const t=clamp((agora-tween.t0)/tween.dur,0,1),e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  for(const k in tween.alvo)cam[k]=tween.de[k]+(tween.alvo[k]-tween.de[k])*e;
  if(t===1)tween=null;else mexe=true}
 else if((spin||tour)&&!document.hidden&&!calmo.matches){cam.yaw+=dt*(tour?.00006:.00016);mexe=true}
 if(estado())mexe=true;
 simular();posiciona();renderer.render(scene,camera);
 const usados=[];
 [...lotes].sort((a,b)=>(b.l.n===ativo())-(a.l.n===ativo())).forEach(o=>{
  v.set(X(o.c[0]),o.y+(o.l.n===8?46:14),Z(o.c[1])).project(camera);
  const x=(v.x+1)/2*w,y=(1-v.y)/2*h,fora=v.z>1||x<0||x>w||y<0||y>h;
  /* evita rótulos empilhados: o que bater em outro mostra só o número */
  const bate=(lw,lh)=>usados.some(u=>Math.abs(u.x-x)<(u.w+lw)/2&&Math.abs(u.y-y)<(u.h+lh)/2);
  /* no celular só o lote escolhido leva o valor; os outros mostram o número */
  const esc=o.l.n===ativo(),pe=compact.matches;
  const curto=!esc&&(pe||bate(nomes?66:30,nomes?34:24)),some=curto&&bate(pe?17:30,pe?15:24);
  const lw=curto||!nomes?(pe?22:30):(pe?54:66),lh=curto||!nomes?(pe?19:24):(pe?30:34);
  if(!fora&&!some)usados.push({x,y,w:lw,h:lh});
  o.rot.classList.toggle('mini',curto);o.rot.hidden=fora||some;o.rot.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
 });
 if(mexe)pede();else antes=0;
}
function pede(){if(!frame)frame=requestAnimationFrame(quadro)}
function redraw(){simChave=simChave&&'?';pede()}
function medir(){
 if(host.hidden)return;
 const nw=palco.clientWidth,nh=canvas.clientHeight;if(!nw||!nh)return;
 const primeira=!w,mudou=Math.abs(nw/nh-(w/h||0))>.25;
 w=nw;h=nh;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 if(primeira||mudou&&!mexeu){cam=casa();tween=null}
 pede();
}
new ResizeObserver(medir).observe(palco);

/* toque, mouse e teclado */
const ray=new THREE.Raycaster(),ponto=new THREE.Vector2(),toques=new Map();let arrastou=false,dois=null;
function hit(e){
 const r=canvas.getBoundingClientRect();ponto.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
 posiciona();scene.updateMatrixWorld();ray.setFromCamera(ponto,camera);
 const n=ray.intersectObjects(lotes.map(o=>o.topo))[0]?.object.userData.n||0;
 return n&&!window.loteFora?.(n)?n:0;
}
function mover(dx,dy){
 const k=cam.dist*.69/h,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw);
 cam.x=clamp(cam.x-dx*k*c-dy*k*s,-850,850);cam.z=clamp(cam.z+dx*k*s-dy*k*c,-480,480);
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button===1)return;parar();gira(false);tween=null;mexeu=true;avisa(0);
 canvas.setPointerCapture(e.pointerId);toques.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,btn:e.button});
 if(toques.size>1)arrastou=true;dois=null;canvas.classList.add('drag');
});
canvas.addEventListener('pointermove',e=>{
 const p=toques.get(e.pointerId);
 if(!p){const n=hit(e);if(e.pointerType==='mouse')avisa(n,e);if(n!==hover){hover=n;canvas.classList.toggle('hot',!!n);pede()}return}
 const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(Math.hypot(p.x-p.x0,p.y-p.y0)>6)arrastou=true;
 if(toques.size===2){
  const [a,b]=[...toques.values()],d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  if(dois){cam.dist=clamp(cam.dist*dois.d/Math.max(d,1),180,3200);mover(mx-dois.x,my-dois.y)}
  dois={d,x:mx,y:my};
 }else if(arrastou){
  if(p.btn===2||e.shiftKey)mover(dx,dy);
  else{cam.yaw-=dx*.006;if(e.pointerType!=='touch')cam.pitch=clamp(cam.pitch+dy*.005,.1,1.54)}
 }
 pede();
});
function solta(e,cancel){
 if(!toques.has(e.pointerId))return;const p=toques.get(e.pointerId);toques.delete(e.pointerId);dois=null;
 if(!toques.size){canvas.classList.remove('drag');if(!arrastou&&!cancel&&p.btn===0){const n=hit(e);if(n)escolhe(n)}arrastou=false}
}
canvas.addEventListener('pointerup',e=>solta(e,false));canvas.addEventListener('pointercancel',e=>solta(e,true));canvas.addEventListener('lostpointercapture',e=>solta(e,true));
canvas.addEventListener('pointerleave',()=>{hover=0;avisa(0);pede()});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
 /* a roda só dá zoom depois de clicar na maquete, para não prender a rolagem da página */
 if(!e.ctrlKey&&document.activeElement!==canvas&&!document.fullscreenElement)return;
 e.preventDefault();parar();tween=null;mexeu=true;cam.dist=clamp(cam.dist*Math.exp(e.deltaY*.0011),180,3200);pede();
},{passive:false});
canvas.addEventListener('mousedown',()=>canvas.focus({preventScroll:true}));
canvas.addEventListener('dblclick',e=>{const n=hit(e);if(n)focar(n,{dist:400})});
controls.addEventListener('click',e=>{const act=e.target.closest('[data-action]')?.dataset.action;if(!act||act==='full')return;
 parar();mexeu=true;
 if(act==='spin'){gira(!spin);return}
 gira(false);
 const passo={left:{yaw:cam.yaw+.45},right:{yaw:cam.yaw-.45},in:{dist:cam.dist*.75},out:{dist:cam.dist/.75},top:{pitch:1.54,yaw:0},reset:casa()}[act];
 if(act==='reset'||act==='top'){mexeu=act==='top';bt('chao').setAttribute('aria-pressed','false');if(matas[0])matas[0].visible=true}
 if(passo)vai(passo);
});
canvas.addEventListener('keydown',e=>{const key={ArrowLeft:'left',ArrowRight:'right','+':'in','-':'out',Home:'reset'}[e.key];if(key){e.preventDefault();controls.querySelector('[data-action='+key+']').click()}});
canvas.setAttribute('aria-label','Maquete 3D. Arraste para girar, toque em um lote para abrir a ficha ou use a lista abaixo.');
document.querySelector('.desktop-help').textContent='Arraste para girar, botão direito para mover, clique num lote para voar até ele. Clique na maquete para dar zoom com a roda.';
document.querySelector('.touch-help').textContent='Deslize para os lados para girar, use dois dedos para zoom e mover, toque num lote para voar até ele.';
document.querySelector('#three').addEventListener('click',()=>requestAnimationFrame(medir));
/* ficha trocada por fora (lista, próximo, foto do topo): a câmera acompanha */
new MutationObserver(()=>{const n=ativo();if(n!==ultimoSel&&!tour){ultimoSel=n;gira(false);mexeu=true;focar(n)}pede()}).observe(document.querySelector('#data'),{subtree:true,childList:true});

/* entrada: a câmera desce do alto quando a maquete aparece */
if('IntersectionObserver' in window&&!calmo.matches){
 const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&w&&!entrou){entrou=true;io.disconnect();const fim=casa();cam={...fim,yaw:fim.yaw-1.1,pitch:1.5,dist:fim.dist*1.45};vai(fim,2200)}},{threshold:.35});
 io.observe(palco);
}
window.Maquete={redraw,tipo:'3d',voar,estado:()=>({...cam,spin,tour:!!tour,lotes:lotes.map(o=>({n:o.l.n,y:o.y,cor:o.base.material.color.getHexString()}))}),
 ponto:n=>{const o=lotes[n-1];posiciona();v.set(X(o.c[0]),o.y+8,Z(o.c[1])).project(camera);const r=canvas.getBoundingClientRect();return{x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height}}};
luz();medir();
})();
