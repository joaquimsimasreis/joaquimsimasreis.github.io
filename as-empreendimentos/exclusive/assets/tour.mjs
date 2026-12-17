import {navigation,distanceToDoor} from './nav.mjs';

const $=s=>document.querySelector(s), unit=document.body.dataset.unit;
const cover=$('#entrada'), panel=$('#tour'), canvas=$('#c'), status=$('#status');
const enter=$('#entrar'), guided=$('#guiado'), retry=$('#retry');
const room=$('#rooms'), lights=$('#lights'), play=$('#play'), hint=$('#hint');
const coarse=matchMedia('(pointer: coarse)');
const compactLightmaps=matchMedia('(any-pointer: coarse), (max-width: 767px)');
const stopViews={"01":{"Garagem":{"look":[525,2080],"tilt":-0.13},"Corredor":{"look":[68,735]},"Quintal":{"p":[685,62],"look":[479,206],"tilt":-0.25}},"02":{"Garagem":{"look":[535,2080],"tilt":-0.13},"Corredor":{"look":[305,1300]},"Serviço":{"p":[195,860],"look":[48,749],"tilt":-0.29}}};
const assets=new URL('./',import.meta.url);
let renderer,world,camera,home,doors,nav,fixtures,shown=false,started=false,lost=false;
let pos,yaw,pitch=0,eye,frame,last,selected=0,route=null,automatic=false,delay=0;
let restingLook=null,restingPitch=0;
let loading=false,connectionAttempt=false,hintTimer;
let lampPool=[],lit=false;
let baked=null;
const lampSwitch={value:0};
const keys=new Set(), pointers=new Map();
const walkKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);

function message(text){status.textContent=text;}
function failure(msg){
  show(false);
  enter.disabled=guided.disabled=true;retry.hidden=false;
  message(msg);
}
function show(active){
  shown=active;
  cover.hidden=active;panel.hidden=!active;
  if(!active){keys.clear();stopStick();return;}
  canvas.focus({preventScroll:true});
  hint.textContent=coarse.matches?'Arraste a imagem para olhar. Use o joystick para andar e girar.':
    'Arraste para olhar. Use W, A, S, D ou as setas para se mover.';
  hint.hidden=false;clearTimeout(hintTimer);hintTimer=setTimeout(()=>{hint.hidden=true;},6500);
}

async function download(){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),16000);
  try{
    const response=await fetch(new URL('estrutura.glb',assets),{signal:controller.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    return await response.arrayBuffer();
  }finally{clearTimeout(timer);}
}

function texture(name){
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const ctx=tile.getContext('2d');
  ctx.fillStyle=['piso','umido','quartzo'].includes(name)?'#f7f5f0':'#deddd9';
  ctx.fillRect(0,0,128,128);
  const data=ctx.getImageData(0,0,128,128);
  let seed=41;
  for(let i=0;i<data.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const v=(seed>>>25)-64, x=i/4%128, y=Math.floor(i/512);
    let n=v*.14;
    if(name==='grama')n=v*.46+9*Math.sin(x*.3)*Math.sin(y*.25);
    if(name==='carvalho'||name==='nogueira'){
      const wave=x+1.7*Math.sin(y*Math.PI/64)+.8*Math.sin(y*Math.PI/32+x*Math.PI/16);
      n+=8*Math.sin(wave*Math.PI/4)+4*Math.cos(wave*Math.PI/2);
    }
    if(name==='piso'||name==='quartzo')n+=4*Math.sin(x*.12+y*.07+1.6*Math.sin(y*.1));
    if(name==='pedra')n+=12*Math.sin(x*.23)*Math.sin(y*.21)+7*Math.sin(x*.61+y*.51);
    if(name==='linho'||name==='tecido')n+=(x%2+y%2)*8-8;
    for(let c=0;c<3;c++)data.data[i+c]+=n;
  }
  ctx.putImageData(data,0,0);
  if(name==='paver'||name==='piso'||name==='umido'){
    const tiles=name==='paver'?5:name==='umido'?2:1, width=128/tiles;
    ctx.strokeStyle=name==='paver'?'#a8a7a2':'#cbc7bf';ctx.lineWidth=name==='piso'?.75:1.2;
    for(let i=0;i<=tiles;i++){
      ctx.beginPath();ctx.moveTo(0,i*width);ctx.lineTo(128,i*width);ctx.stroke();
      for(let j=-1;j<=tiles;j++){
        const x=(j+(name==='paver'&&i%2?.5:0))*width;
        ctx.beginPath();ctx.moveTo(x,i*width);ctx.lineTo(x,(i+1)*width);ctx.stroke();
      }
    }
  }
  if(name==='espelho'){
    const sheen=ctx.createLinearGradient(0,0,128,128);
    sheen.addColorStop(0,'#d2d8d8');sheen.addColorStop(.39,'#eff1ef');
    sheen.addColorStop(.59,'#d3d9d9');sheen.addColorStop(1,'#aab4b7');
    ctx.fillStyle=sheen;ctx.fillRect(0,0,128,128);
  }
  const t=new THREE.CanvasTexture(tile);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return t;
}

// The build exports an uncompressed glTF with tightly packed attributes.
async function loadBakedLight(){
  const version=document.body.dataset.luz;
  if(!version)return null;
  const suffix=compactLightmaps.matches?'-m':'';
  const loader=new THREE.TextureLoader();
  let timer;
  try{
    return await Promise.race([
      Promise.all(['dia','lamp'].map(async layer=>{
        const texture=await loader.loadAsync(new URL(`luz-${version}-${layer}${suffix}.webp`,assets).href);
        texture.flipY=false;
        texture.encoding=THREE.LinearEncoding;
        texture.generateMipmaps=false;
        texture.minFilter=THREE.LinearFilter;
        return texture;
      })),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo de carga da iluminação')),12000);})
    ]);
  }catch(error){
    if(navigator.onLine)console.warn('Iluminação assada',error);
    return null;
  }finally{clearTimeout(timer);}
}

function bakeMaterial(material,half){
  material.lightMap=baked[0];
  material.customProgramCacheKey=()=>'exclusive-light-v2';
  material.onBeforeCompile=shader=>{
    shader.uniforms.lampMap={value:baked[1]};
    shader.uniforms.lampSwitch=lampSwitch;
    shader.uniforms.atlasHalf={value:half};
    shader.fragmentShader=`
      uniform sampler2D lampMap;
      uniform float lampSwitch;
      uniform float atlasHalf;
      vec3 decodeLight(vec3 encoded){
        vec3 l=min(pow(encoded,vec3(2.2)),vec3(.98));
        return l/(1.0-l);
      }
      float lightLevel(vec3 color){
        return dot(color,vec3(.2126,.7152,.0722));
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_maps>','')
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;',`
        vec2 lightUV=vec2((vUv2.x+atlasHalf)*.5,vUv2.y);
        vec3 day=decodeLight(texture2D(lightMap,lightUV).rgb);
        vec3 lamp=decodeLight(texture2D(lampMap,lightUV).rgb);
        // Lift indirect daylight and compress sunlit texels with the same curve.
        vec3 daylight=vec3(.40)+.80*day/(.16+lightLevel(day));
        // Use the baked intensity for lamp shadows and a bounded warm tint.
        float lampLevel=lightLevel(lamp);
        vec3 warm=vec3(1.0,.80,.61)*(.54*lampLevel/(.80+lampLevel));
        vec3 incident=daylight+lampSwitch*warm;
        vec3 outgoingLight=diffuseColor.rgb*incident*(1.0-.45*metalnessFactor)
          +.12*reflectedLight.directSpecular+totalEmissiveRadiance;
      `);
  };
}

function sceneFromGlb(buffer){
  const view=new DataView(buffer), get=i=>view.getUint32(i,true);
  if(get(0)!==0x46546c67||get(4)!==2||get(8)!==buffer.byteLength)throw Error('Arquivo 3D incompleto');
  const length=get(12), payload=28+length;
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));
  const attr=i=>{
    const a=data.accessors[i],v=data.bufferViews[a.bufferView];
    const size={SCALAR:1,VEC2:2,VEC3:3}[a.type];
    const Type=a.componentType===5126?Float32Array:Uint32Array;
    return new THREE.BufferAttribute(new Type(buffer,payload+v.byteOffset,a.count*size),size);
  };
  const mats=data.materials.map(mat=>{
    const p=mat.pbrMetallicRoughness, color=new THREE.Color().fromArray(p.baseColorFactor);
    const glass=mat.alphaMode==='BLEND';
    const material=new THREE.MeshStandardMaterial({name:mat.name,color,metalness:p.metallicFactor,
      side:mat.doubleSided?THREE.DoubleSide:THREE.FrontSide,
      roughness:p.roughnessFactor,transparent:glass,opacity:p.baseColorFactor[3],depthWrite:!glass});
    if(['grama','piso','umido','paver','asfalto','carvalho','nogueira','linho','tecido','pedra','quartzo','espelho'].includes(mat.name))material.map=texture(mat.name);
    if(mat.name==='espelho'){material.emissive.set('#aab3b4');material.emissiveIntensity=.25;}
    return material;
  });
  fixtures=[];
  home=data.extras.homes.find(h=>h.unit===unit);
  doors=[];
  let half=0;
  for(const node of data.nodes){
    const group=new THREE.Group();group.name=node.name;
    for(const p of data.meshes[node.mesh].primitives){
      const g=new THREE.BufferGeometry();
      for(const [name,key] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',TEXCOORD_1:'uv2'})){
        g.setAttribute(key,attr(p.attributes[name]));
      }
      g.setIndex(attr(p.indices));g.computeBoundingSphere();
      const original=mats[p.material];
      const material=baked&&!node.extras&&!original.transparent?original.clone():original;
      if(material!==original)bakeMaterial(material,half);
      if(material.name==='led'&&!fixtures.includes(material))fixtures.push(material);
      const mesh=new THREE.Mesh(g,material);
      mesh.castShadow=!node.extras&&!mesh.material.transparent;
      mesh.receiveShadow=!mesh.material.transparent;
      group.add(mesh);
    }
    if(node.translation)group.position.fromArray(node.translation);
    world.add(group);
    if(node.extras?.unit===unit)doors.push({...node.extras,group,origin:node.translation,k:0});
    if(!node.extras)half++;
  }
}

// Renderer settings and touch response from the approved tour.
function makeRenderer(){
  const opts={alpha:false,depth:true,stencil:true,antialias:true,powerPreference:'high-performance'};
  const context=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts);
  if(!context)throw Error('WebGL indisponível');
  const R=new THREE.WebGLRenderer({canvas,context,...opts});
  R.outputEncoding=THREE.sRGBEncoding;
  R.toneMapping=THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled=true;
  R.shadowMap.type=THREE.PCFSoftShadowMap;
  R.shadowMap.autoUpdate=false;
  R.shadowMap.needsUpdate=true;
  return R;
}
function size(){
  if(!renderer||!camera)return;
  const w=innerWidth,h=innerHeight;
  const mobile=coarse.matches,max=mobile?Math.min(2.5,devicePixelRatio||1):1.75;
  const ratio=Math.max(.75,Math.min(max,Math.sqrt((mobile?2300000:3600000)/(w*h))));
  renderer.setDrawingBufferSize(w,h,ratio);
  camera.aspect=w/h;
  const vertical=2*Math.atan(Math.tan(52*Math.PI/180)/camera.aspect)*180/Math.PI;
  camera.fov=Math.min(108,Math.max(65,vertical));
  camera.updateProjectionMatrix();
}
function aim(spot){
  const look=spot.lookWide&&camera.aspect>1.18?spot.lookWide:spot.look;
  return Math.atan2(look[0]-spot.p[0],look[1]-spot.p[1]);
}
function pose(){
  camera.position.set((pos[0]+home.offset)/100,eye/100,pos[1]/100);
  camera.lookAt(camera.position.x+Math.sin(yaw),camera.position.y+Math.tan(pitch),camera.position.z+Math.cos(yaw));
}
async function initialize(){
  if(loading||started)return;
  loading=true;retry.hidden=true;message('Preparando o tour 3D…');
  try{
    if(!window.THREE)throw Error('Motor 3D indisponível');
    const [buffer,lightmaps]=await Promise.all([download(),loadBakedLight()]);
    baked=lightmaps;
    renderer??=makeRenderer();
    renderer.shadowMap.enabled=!baked;
    world=new THREE.Scene();
    world.background=new THREE.Color('#a7c5d8');
    world.fog=new THREE.Fog('#a7c5d8',36,62);
    camera=new THREE.PerspectiveCamera(55,1,.045,90);
    world.add(new THREE.HemisphereLight('#eaf2ff','#ada094',.92));
    const sun=new THREE.DirectionalLight('#fff2dc',1.55);
    sun.position.set(-8,18,26);sun.target.position.set(7,0,13);
    sun.castShadow=!baked;sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-21,right:21,top:19,bottom:-19,near:.4,far:48});
    sun.shadow.normalBias=.018;sun.shadow.bias=-.00022;
    world.add(sun,sun.target);
    lit=lights.getAttribute('aria-pressed')==='true';
    sceneFromGlb(buffer);
    home.spots=home.spots.map(spot=>({...spot,...stopViews[unit]?.[spot.name]}));
    nav=navigation(home,doors);
    addLamps();
    pos=home.spots[0].p.slice();eye=nav.floor(pos)+160;
    updateLamps();
    room.replaceChildren(...home.spots.map(({name},i)=>new Option(name,i)));
    size();yaw=aim(home.spots[0]);pose();renderer.render(world,camera);
    started=true;
    message('Tour pronto.');
    enter.disabled=guided.disabled=false;
    last=performance.now();
    frame=requestAnimationFrame(loop);
  }catch(err){
    if(navigator.onLine)console.warn('Tour 3D',err);
    connectionAttempt=!navigator.onLine;
    failure(connectionAttempt?'Sem internet. O tour retoma quando a conexão voltar.':
      'O tour 3D está indisponível por enquanto.');
  }finally{loading=false;}
}
addEventListener('offline',()=>{
  if(!started){connectionAttempt=true;message('Sem internet. O tour retoma quando a conexão voltar.');}
});
addEventListener('online',()=>{
  if(connectionAttempt){connectionAttempt=false;initialize();}
});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;cancelAnimationFrame(frame);
  failure('O navegador pausou o 3D. Aguardando a recuperação.');
});
canvas.addEventListener('webglcontextrestored',()=>{
  if(!started)return;
  lost=false;retry.hidden=true;enter.disabled=guided.disabled=false;
  renderer.shadowMap.needsUpdate=true;
  message('Tour pronto.');last=performance.now();frame=requestAnimationFrame(loop);
});
retry.onclick=()=>{if(lost)location.reload();else initialize();};
addEventListener('resize',size);
coarse.addEventListener('change',size);

function stop(){
  route=null;automatic=false;delay=0;restingLook=null;
  play.textContent='Passeio guiado';
}
function go(index){
  const spot=home.spots[index], path=nav.path(pos,spot.p);
  if(!path){$('#anuncio').textContent='A passagem está bloqueada. Escolha outro cômodo.';stop();return false;}
  selected=index;room.value=index;route={path,next:1,spot,waiting:0};restingLook=null;
  $('#local').textContent=spot.name;$('#anuncio').textContent='Indo para '+spot.name;
  return true;
}
function tour(){
  automatic=true;delay=0;play.textContent='Pausar passeio';
  go(selected===home.spots.length-1?0:selected+1);
}
enter.onclick=()=>show(true);
guided.onclick=()=>{show(true);tour();};
play.onclick=()=>{if(automatic||route)stop();else tour();};
room.onchange=()=>{stop();go(Number(room.value));};
lights.onclick=()=>{
  lit=!lit;
  lights.setAttribute('aria-pressed',lit);lights.textContent=lit?'Luzes acesas':'Luzes apagadas';
  lampSwitch.value=lit?1:0;
  for(const material of fixtures){
    material.emissive.set(lit?'#ffd8a1':'#151413');material.emissiveIntensity=lit?1.1:0;
  }
  updateLamps();
};

function addLamps(){
  lampPool=Array.from({length:5},()=>new THREE.PointLight('#ffdbab',0,0,1.6));
  world.add(...lampPool);
}

function updateLamps(){
  const nearby=lit?home.lamps.map(lamp=>({
    lamp,d:Math.hypot(lamp[0]-pos[0],lamp[1]-pos[1])/100
  })).filter(({lamp,d})=>d<lamp[4]+2).sort((a,b)=>a.d-b.d):[];
  for(const [i,light] of lampPool.entries()){
    const entry=nearby[i];
    if(!entry){light.intensity=0;continue;}
    const [x,y,z,power,range]=entry.lamp;
    light.position.set((x+home.offset)/100,z/100,y/100);
    light.distance=range;light.intensity=(baked ? .35 : 1)*power*(1-THREE.MathUtils.smoothstep(entry.d,range,range+2));
  }
}
function updateDoors(dt){
  for(const d of doors){
    const near=distanceToDoor(pos,d,0);
    const open=near<(d.code==='P5'?72:146)||(d.k>.01&&near<(d.code==='P5'?100:190));
    const target=open?1:0, k=d.k+(target-d.k)*(1-Math.exp(-dt/.18));
    // A leaf may resume closing as soon as the visitor leaves its sweep.
    if((distanceToDoor(pos,d,k)>13+d.thickness||distanceToDoor(pos,d,k)>distanceToDoor(pos,d,d.k))){
      d.k=Math.abs(k-target)<.001?target:k;
    }
    const e=d.k*d.k*(3-2*d.k);
    d.group.rotation.y=d.angle*e;
    d.group.position.set(d.origin[0]+d.shift[0]*e/100,d.origin[1],d.origin[2]+d.shift[1]*e/100);
  }
}

function updateWalk(dt){
  const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
  const turn=Number(keys.has('a')||keys.has('arrowleft'))-Number(keys.has('d')||keys.has('arrowright'));
  const forward=(f*220-stick.y*160)*dt;
  yaw+=(turn*1.2-stick.x*.9)*dt;
  if(forward)pos=nav.walk(pos,[pos[0]+Math.sin(yaw)*forward,pos[1]+Math.cos(yaw)*forward]);
}
function rotateToward(target,dt){
  const diff=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
  yaw+=diff*Math.min(1,dt*6);
}
function updateTour(dt){
  if(route){
    const dest=route.path[route.next],dx=dest[0]-pos[0],dy=dest[1]-pos[1];
    const d=Math.hypot(dx,dy);
    if(d<1.5){
      if(++route.next>=route.path.length){
        $('#anuncio').textContent=route.spot.name;
        restingLook=aim(route.spot);
        restingPitch=route.spot.tilt??0;
        delay=automatic?3.2:0;route=null;
      }
      return;
    }
    rotateToward(Math.atan2(dx,dy),dt);
    pitch*=1-Math.min(1,dt*3);
    const t=Math.min(1,155*dt/d);
    const next=nav.walk(pos,[pos[0]+dx*t,pos[1]+dy*t]);
    route.waiting=Math.hypot(next[0]-pos[0],next[1]-pos[1])<.12?route.waiting+dt:0;
    pos=next;
    if(route.waiting>3.5){
      $('#anuncio').textContent='A passagem está bloqueada.';
      stop();
    }
  }else if(restingLook!==null){
    rotateToward(restingLook,dt);
    pitch+=(restingPitch-pitch)*Math.min(1,dt*5);
    if(!automatic)return;
    delay-=dt;
    if(delay<=0){
      if(selected+1<home.spots.length)go(selected+1);
      else stop();
    }
  }
}

const stick={id:null,x:0,y:0};
const pad=$('#walk-stick'), knob=pad.firstElementChild;
function stopStick(){
  if(stick.id!==null&&pad.hasPointerCapture(stick.id))pad.releasePointerCapture(stick.id);
  stick.id=null;stick.x=stick.y=0;knob.style.transform='';
}
function stickMove(e){
  const r=pad.getBoundingClientRect(),travel=r.width*.30;
  const dx=(e.clientX-r.left-r.width/2)/travel,dy=(e.clientY-r.top-r.height/2)/travel;
  const length=Math.hypot(dx,dy),strength=Math.max(0,Math.min(1,(length-.16)/.84));
  stick.x=length?dx/length*strength:0;stick.y=length?dy/length*strength:0;
  knob.style.transform='translate('+stick.x*travel+'px,'+stick.y*travel+'px)';
}
pad.addEventListener('contextmenu',e=>e.preventDefault());
pad.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
pad.addEventListener('pointerdown',e=>{
  if(stick.id!==null)return;
  e.preventDefault();stop();pad.setPointerCapture(e.pointerId);stick.id=e.pointerId;stickMove(e);
});
pad.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)stickMove(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture']){
  pad.addEventListener(type,e=>{if(stick.id===e.pointerId)stopStick();});
}
function layoutStick(){
  pad.hidden=!coarse.matches;
  if(!pad.hidden){
    const dock=$('.dock').getBoundingClientRect(),left=parseFloat(getComputedStyle(pad).left);
    const boundary=dock.left>left+112?innerHeight-12:dock.top-10;
    const diameter=Math.min(112,Math.max(64,boundary-61));
    pad.style.width=pad.style.height=diameter+'px';
    pad.style.top=boundary-diameter+'px';
  }
}
for(const type of ['resize','orientationchange'])addEventListener(type,()=>{if(shown)layoutStick();});
coarse.addEventListener('change',()=>{if(shown)layoutStick();});
canvas.addEventListener('pointerdown',e=>{
  if(pointers.size)return;
  stop();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
});
canvas.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  yaw-=(e.clientX-p[0])*.004;pitch=Math.max(-1.05,Math.min(1.05,pitch+(e.clientY-p[1])*.004));
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(!shown||!walkKeys.has(k)||e.ctrlKey||e.altKey||e.metaKey||
     (e.target.closest?.('button,a,input,select')&&k.startsWith('arrow')))return;
  e.preventDefault();stop();keys.add(k);
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>{keys.clear();stopStick();pointers.clear();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();stopStick();pointers.clear();}});

let rendered=false,roomsAt=0;
function currentRoom(t){
  if(t-roomsAt<250||route||automatic)return;
  roomsAt=t;
  const floor=home.areas?.find(a=>a.rects.some(([x,y,X,Y])=>pos[0]>=x&&pos[0]<=X&&pos[1]>=y&&pos[1]<=Y));
  const name=floor?.name||(pos[1]>2485?'Fachada':pos[1]>1840?'Jardim e entrada':'Quintal');
  $('#local').textContent=name;
}
function update(t,dt){
  if(!rendered){layoutStick();rendered=true;}
  updateDoors(dt);updateWalk(dt);updateTour(dt);currentRoom(t);
  eye+=(nav.floor(pos)+160-eye)*(1-Math.exp(-dt*12));
  updateLamps();pose();
}
function loop(t){
  const dt=Math.min(.05,Math.max(0,(t-last)/1000));
  last=t;
  if(shown){
    update(t,dt);renderer.render(world,camera);
  }else rendered=false;
  frame=requestAnimationFrame(loop);
}
initialize();
