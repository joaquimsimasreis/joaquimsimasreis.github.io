import {navigation,distanceToDoor} from './nav.mjs?v=24f07d68aa';
import {bakedFinish,carregarMateriais,surfaceFinish,ceu} from './materiais.mjs?v=8fbff2721e';

const assets=new URL('./',import.meta.url);
const unidade=document.body.dataset.unit;
const compactLightmaps=matchMedia('(pointer: coarse), (max-width: 767px)');
const stopViews={"01":{"Garagem":{"look":[525,2080],"tilt":-0.13},"Corredor":{"p":[64,1165],"look":[74,1385],"tilt":-0.09},"Quintal":{"p":[430,237],"look":[297,67],"tilt":-0.18},"Jardim e entrada":{"p":[270,2380],"look":[365,1910],"tilt":-0.25},"Sala de estar e jantar":{"p":[175,1320],"look":[148,1515],"tilt":-0.25},"Banheiro da suíte":{"p":[442,412],"look":[448,311],"tilt":-0.54,"wideBath":true},"Banheiro":{"p":[259,1260],"look":[258,1152],"tilt":-0.54,"wideBath":true}},"02":{"Garagem":{"look":[535,2080],"tilt":-0.13},"Corredor":{"p":[322,1150],"look":[95,1150],"tilt":-0.16},"Serviço":{"p":[97,850],"look":[218,756],"tilt":-0.1},"Quintal":{"p":[372,263],"look":[238,76],"tilt":-0.18},"Jardim e entrada":{"p":[256,2400],"look":[344,1930],"tilt":-0.25},"Quarto":{"p":[365,1273]},"Sala de estar e jantar":{"p":[162,1241],"look":[101,1543],"tilt":-0.2},"Banheiro da suíte":{"p":[500,942],"look":[505,1033],"tilt":-0.56,"wideBath":true},"Banheiro":{"p":[500,1178],"look":[505,1087],"tilt":-0.56,"wideBath":true}}};
const dados={"luz":"2bdea683e6f75259","casca":"estrutura.glb?v=18bda75bd840","decor":"models/decoracao-2f044e81f176.glb","decorCompacta":"models/decoracao-2f044e81f176.glb.gz","descricoes":{"01":{"Fachada":"Fachada voltada para a rua, com acesso social e acesso de veículos.","Jardim e entrada":"Área externa entre o portão social e a entrada da casa.","Garagem":"Uma vaga coberta e uma vaga descoberta.","Sala de estar e jantar":"Sala integrada com pé-direito duplo.","Cozinha":"Integrada à sala de jantar e ligada à área de serviço.","Corredor":"Circulação entre a sala, os quartos e os banheiros.","Banheiro":"Banheiro social com box de vidro.","Quarto":"Dormitório com janela para a área externa.","Quarto 1":"Dormitório com janela para a área externa.","Quarto 2":"Dormitório com janela para a área externa.","Suíte":"Dormitório com banheiro próprio.","Banheiro da suíte":"Banheiro privativo com box de vidro.","Quintal":"Área aberta nos fundos da casa.","Serviço":"Aberto para o pátio lateral, com churrasqueira e espaço para máquina."},"02":{"Fachada":"Fachada voltada para a rua, com acesso social e acesso de veículos.","Jardim e entrada":"Área externa entre o portão social e a entrada da casa.","Garagem":"Uma vaga coberta e uma vaga descoberta.","Sala de estar e jantar":"Sala integrada com pé-direito duplo.","Cozinha":"Integrada à sala de jantar e ligada à área de serviço.","Corredor":"Circulação entre a sala, os quartos e os banheiros.","Banheiro":"Banheiro social com box de vidro.","Quarto":"Dormitório com janela para a área externa.","Quarto 1":"Dormitório com janela para a área externa.","Quarto 2":"Dormitório com janela para a área externa.","Suíte":"Dormitório com banheiro próprio.","Banheiro da suíte":"Banheiro privativo com box de vidro.","Quintal":"Área aberta nos fundos da casa.","Serviço":"Área com tanque e saída para o pátio lateral."}},"paredes":{"01":287,"02":212}};

export async function montarCena(renderer){
  const mobile=compactLightmaps.matches;
  const scene=new THREE.Scene();
  const world=new THREE.Group(), roof=new THREE.Group(), furn=new THREE.Group();
  scene.add(world,roof,furn);
  scene.background=new THREE.Color('#a7c5d8');
  scene.fog=new THREE.Fog('#a7c5d8',36,62);
  const atmosphere=ceu(scene,renderer,assets,mobile);
  const hemi=new THREE.HemisphereLight('#eaf2ff','#ada094',.92);
  const sun=new THREE.DirectionalLight('#fff2dc',1.55);
  sun.target.position.set(7,0,13);
  const radians=Math.PI/180, lat=-27.269572*radians;
  function direction(azimuth,elevation){
    const az=azimuth-100*radians;
    const vector=new THREE.Vector3(-Math.sin(az)*Math.cos(elevation),
      Math.max(.03,Math.sin(elevation)),Math.cos(az)*Math.cos(elevation));
    sun.position.copy(sun.target.position).addScaledVector(vector,34);
  }
  direction(89.6*radians,60.3*radians);
  sun.castShadow=!mobile;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:19,bottom:-19,near:.4,far:48});
  sun.shadow.normalBias=.018;
  sun.shadow.bias=-.00022;
  scene.add(hemi,sun,sun.target);
  const lampPool=Array.from({length:5},()=>new THREE.PointLight('#ffdbab',0,0,1.6));
  scene.add(...lampPool);

  const version=dados.luz;
  let baked=null;
  let lightLoading,renderedBaked=false;
  const lampSwitch={value:1};
  async function download(file){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),45000);
    try{
      const response=await fetch(new URL(file,assets),{signal:controller.signal});
      if(!response.ok)throw Error('HTTP '+response.status);
      if(file.endsWith('.gz')){
        const decoded=response.body.pipeThrough(new DecompressionStream('gzip'));
        return await new Response(decoded).arrayBuffer();
      }
      return await response.arrayBuffer();
    }finally{clearTimeout(timer);}
  }

  async function loadBakedLight(){
    if(!version)return null;
    const suffix=compactLightmaps.matches?'-m':'';
    const loader=new THREE.TextureLoader();
    let timer;
    try{
      return await Promise.race([
        Promise.all(['dia','lamp'].map(async layer=>{
          const texture=await loader.loadAsync(new URL(`luz/luz-${version}-${layer}${suffix}.webp`,assets).href);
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


  const luzInicial=mobile&&!new URLSearchParams(location.search).has('noluz')
    ?prepararLuz():null;
  const DynamicMaterial=mobile?THREE.MeshLambertMaterial:THREE.MeshStandardMaterial;

  function bakeMaterial(material,half,source){
    material.lightMap=baked[0];
    if(mobile)material.defines={EXCLUSIVE_DISPLAY_RGB:1};
    const paintReflection=mobile&&['carro','piso','umido','quartzo','ceramica','inox','metal','espelho'].includes(material.name);
    material.customProgramCacheKey=()=>paintReflection?'exclusive-baked-paint':mobile?'exclusive-baked-basic':'exclusive-baked-standard';
    material.onBeforeCompile=shader=>{
      shader.uniforms.lampMap={value:baked[1]};
      shader.uniforms.lampSwitch=lampSwitch;
      shader.uniforms.atlasHalf={value:half};
      shader.uniforms.finishLight={value:bakedFinish(material.name)};
      const metalness=source.metalness??0;
      if(mobile)shader.uniforms.baseReflectivity={value:1-.45*metalness};
      const lighting=`
        vec2 lightUV=vec2((vUv2.x+atlasHalf)*.5,vUv2.y);
        vec3 day=decodeLight(texture2D(lightMap,lightUV).rgb);
        float level=lightLevel(day);
        vec3 balanced=mix(day,vec3(level),finishLight.y);
        vec3 incident=vec3(.19)+1.34*balanced/(.63+.32*level)
          +vec3(finishLight.x*(.65+.35*level/(.45+level)));
        if(lampSwitch>.0){
          float lampLevel=lightLevel(decodeLight(texture2D(lampMap,lightUV).rgb));
          incident+=vec3(1.0,.90,.77)*(.73*lampLevel/(.82+lampLevel));
        }
      `;
      const header=`
        uniform sampler2D lampMap;
        uniform float lampSwitch;
        uniform float atlasHalf;
        uniform vec2 finishLight;
        uniform float baseReflectivity;
        vec3 decodeLight(vec3 encoded){
          // Approximate the atlas gamma only on the mobile path.
          vec3 decoded=${mobile?'encoded*encoded*(.6822+encoded*(.4356-.1178*encoded))':'pow(encoded,vec3(2.2))'};
          vec3 l=min(decoded,vec3(.98));
          return l/(1.0-l);
        }
        float lightLevel(vec3 color){return dot(color,vec3(.2126,.7152,.0722));}
      `;
      if(mobile){
        const reflection=paintReflection?'+ finishReflection*paintHighlight*vec3(.74,.86,1.0)*min(incident,vec3(1.0))':'';
        if(paintReflection){
          shader.uniforms.finishReflection={value:(.025+.29*metalness)*(1-.6*(source.roughness??.6))};
          shader.vertexShader='varying float paintHighlight;\n'+shader.vertexShader.replace(
            '#include <project_vertex>',`#include <project_vertex>
              vec3 paintNormal=normalize(normalMatrix*normal);
              float grazing=1.0-max(dot(paintNormal,normalize(-mvPosition.xyz)),0.0);
              paintHighlight=(.18+.82*grazing*grazing)*smoothstep(-.50,.62,paintNormal.y);`);
        }
        shader.uniforms.bakedLed={value:material.name==='led'?1:0};
        // AgX writes sRGB directly here, folding the two output gamma curves.
        shader.fragmentShader=header+(paintReflection?'varying float paintHighlight;\nuniform float finishReflection;\n':'')+'uniform float bakedLed;\n'
          +shader.fragmentShader.replace('#include <encodings_fragment>','').replace(
          /ReflectedLight reflectedLight[\s\S]*?(?=gl_FragColor =)/,`
          ${lighting}
          vec3 outgoingLight=diffuseColor.rgb*incident*baseReflectivity
            + bakedLed*lampSwitch*vec3(1.1,.755,.36) ${reflection};
          `);
      }else{
        shader.fragmentShader=header+shader.fragmentShader.replace(
          'vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;',`
          ${lighting}
          float finishRelief=1.0;
          #if defined(USE_NORMALMAP) && !defined(FLAT_SHADED)
            vec3 fillDirection=(viewMatrix*vec4(-0.33,0.86,0.36,0.0)).xyz;
            finishRelief+=0.22*dot(normal-normalize(vNormal),fillDirection)*(1.0-0.25*roughnessFactor);
          #endif
          vec3 outgoingLight=diffuseColor.rgb*incident*finishRelief*(1.0-.45*metalnessFactor)
            +.10*reflectedLight.directSpecular+.48*reflectedLight.indirectSpecular+totalEmissiveRadiance;
          `);
      }
    };
  }

  function readGeometry(buffer){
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
    return {data,attr};
  }
  const shell=readGeometry(await download(dados.casca));
  const {data}=shell;
  const foliage=new THREE.TextureLoader().load(new URL('tex/copa.png',assets).href);
  foliage.flipY=false;
  foliage.encoding=THREE.sRGBEncoding;
  const mats=data.materials.map(mat=>{
    const p=mat.pbrMetallicRoughness, color=new THREE.Color().fromArray(p.baseColorFactor);
    const glass=mat.alphaMode==='BLEND';
    const material=new DynamicMaterial({name:mat.name,color,
      side:mat.doubleSided?THREE.DoubleSide:THREE.FrontSide,
      transparent:glass,opacity:p.baseColorFactor[3],depthWrite:!glass});
    material.metalness=p.metallicFactor;
    material.roughness=p.roughnessFactor;
    if(mat.name==='copa'){
      material.map=foliage;
      material.alphaTest=.5;
    }
    surfaceFinish(material);
    return material;
  });
  const home=data.extras.homes.find(h=>h.unit===unidade);
  const slats=new DynamicMaterial({name:'ripado',color:new THREE.Color('#bc9c84').convertSRGBToLinear()});
  slats.roughness=.82;
  mats.push(slats);
  const doors=[], surfaces=[], fixtures=new Set(), bakedMaterials=[new Map(),new Map()];

  function splitWindowSurround(geometry){
    const position=geometry.attributes.position, normal=geometry.attributes.normal;
    const rest=[], surround=[];
    const index=geometry.index.array;
    for(let i=0;i<index.length;i+=3){
      const corners=[index[i],index[i+1],index[i+2]];
      // The inside face of the Casa 01 tall window wall uses the same concrete batch as the façade.
      const inside=corners.every(v=>normal.getZ(v)<-.99 && Math.abs(position.getZ(v)-18.15)<.001
        && position.getX(v)>=.699 && position.getX(v)<=1.906 && position.getY(v)<=4.451);
      (inside?surround:rest).push(...corners);
    }
    if(!surround.length)return null;
    const section=new THREE.BufferGeometry();
    for(const [name,attribute] of Object.entries(geometry.attributes))section.setAttribute(name,attribute);
    section.setIndex(surround);
    geometry.setIndex(rest);
    return section;
  }

  function decorationSections(geometry){
    const points=geometry.attributes.position;
    const index=geometry.index.array;
    const sections=new Map(), point=new THREE.Vector3();
    // Keep the large furniture batches cullable by house and depth along the lot.
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      const x=(points.getX(a)+points.getX(b)+points.getX(c))/3;
      const z=(points.getZ(a)+points.getZ(b)+points.getZ(c))/3;
      const key=Math.floor(z/7.3)*2+Number(x>=7.43);
      if(!sections.has(key))sections.set(key,{indices:[],box:new THREE.Box3()});
      const {indices,box}=sections.get(key);
      indices.push(a,b,c);
      box.expandByPoint(point.fromBufferAttribute(points,a));
      box.expandByPoint(point.fromBufferAttribute(points,b));
      box.expandByPoint(point.fromBufferAttribute(points,c));
    }
    return [...sections.values()].map(({indices,box})=>{
      const section=new THREE.BufferGeometry();
      for(const [name,attribute] of Object.entries(geometry.attributes))section.setAttribute(name,attribute);
      section.setIndex(indices);
      section.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
      return section;
    });
  }

  function attach({data,attr}){
    for(const node of data.nodes){
      const group=new THREE.Group();
      group.name=node.name;
      const decoration=node.name.startsWith('Decoração fixa');
      for(const p of data.meshes[node.mesh].primitives){
        const g=new THREE.BufferGeometry();
        for(const [name,key] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',TEXCOORD_1:'uv2'})){
          g.setAttribute(key,attr(p.attributes[name]));
        }
        g.setIndex(attr(p.indices));
        const material=mats[p.material];
        const surround=!node.extras&&!decoration&&material.name==='cimento'?splitWindowSurround(g):null;
        const pieces=surround?[[g,material],[surround,slats]]:
          (mobile&&decoration&&g.index.count>=4500?decorationSections(g):[g]).map(part=>[part,material]);
        for(const [geometry,finish] of pieces){
          if(!geometry.boundingSphere)geometry.computeBoundingSphere();
          const mesh=new THREE.Mesh(geometry,finish);
          mesh.castShadow=!node.extras&&!finish.transparent;
          mesh.receiveShadow=!finish.transparent;
          if(!node.extras&&!finish.transparent){
            const surface={mesh,material:finish,half:decoration?1:0};
            surfaces.push(surface);
            if(renderedBaked)applyBaked(surface,true);
          }
          if(finish.name==='led')fixtures.add(finish);
          if(!node.extras&&!decoration&&['forro','cobertura'].includes(finish.name))roof.add(mesh);
          else group.add(mesh);
        }
      }
      if(node.translation)group.position.fromArray(node.translation);
      (decoration?furn:world).add(group);
      if(node.extras?.unit===unidade)doors.push({...node.extras,group,origin:node.translation,k:0,target:0});
    }
  }
  attach(shell);
  function entorno(){
    const positions=[[-4,0,13],[-5,0,21],[-2.6,0,-2.6],[16.8,0,12],[17.4,0,4],
      [6,0,-5],[12,0,-6],[20,0,25],[-10,0,25],[-10,0,2],[27,0,17]];
    const crown=new THREE.PlaneGeometry(2,2);
    const leaves=new THREE.InstancedMesh(crown,
      new DynamicMaterial({map:foliage,side:THREE.DoubleSide,alphaTest:.5}),positions.length*10);
    const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.14,2.6,7),
      new DynamicMaterial(mobile?{color:'#57453a'}:{color:'#57453a',roughness:1}),positions.length);
    const pose=new THREE.Object3D();
    for(const [i,[x,,z]] of positions.entries()){
      const scale=.8+(i%4)*.17;
      pose.position.set(x,.76*scale,z);pose.scale.setScalar(scale);pose.rotation.set(0,0,0);
      pose.updateMatrix();trunks.setMatrixAt(i,pose.matrix);
      for(let j=0;j<10;j++){
        const a=j*2.4+i;
        pose.position.set(x+Math.cos(a)*scale*.86,1.25+scale*(1.18+(j%4)*.32),z+Math.sin(a)*scale*.88);
        pose.rotation.set(Math.sin(j*1.7)*1.05,a,j*.14);
        pose.scale.set(scale*(.82-j%3*.11),scale*(.7-j%3*.08),scale*.63);
        pose.updateMatrix();
        leaves.setMatrixAt(i*10+j,pose.matrix);
        leaves.setColorAt(i*10+j,new THREE.Color(['#e5e9dc','#fff5dc','#d6e1d3'][j%3]).convertSRGBToLinear());
      }
    }
    scene.add(trunks,leaves);

  }
  if(dados.decor)entorno();
  let detailLoading,appearanceLoading;
  async function carregarGeometriaDecoracao(){
    if(compactLightmaps.matches&&dados.decorCompacta&&typeof DecompressionStream==='function'){
      try{return readGeometry(await download(dados.decorCompacta));}
      catch(error){console.warn('O tour vai carregar a decoração original.',error);}
    }
    return readGeometry(await download(dados.decor));
  }
  async function detalhes(){
    appearanceLoading??=Promise.all([
      carregarMateriais([...mats,...new Set(surfaces.flatMap(surface=>surface.assada?[surface.assada]:[]))],
        renderer,assets,mobile),
      atmosphere.load()
    ]).catch(error=>console.warn('Acabamentos do tour',error));
    detailLoading??=(dados.decor?carregarGeometriaDecoracao().then(attach):Promise.resolve())
      .catch(error=>{detailLoading=null;console.warn('Mobília do tour',error);return false;});
    const [loaded]=await Promise.all([detailLoading,appearanceLoading]);
    renderer.shadowMap.needsUpdate=true;
    return loaded!==false;
  }
  const navMobiliada=navigation(home,doors);
  const navVazia=navigation({...home,blocks:home.blocks.slice(0,dados.paredes[unidade])},doors);
  const nav=()=>furn.visible?navMobiliada:navVazia;
  const local=(x,z)=>[x-home.offset,z];
  const global=([x,z])=>[x+home.offset,z];
  const pose=(spot,aspect)=>{
    const target=aspect>1.18&&spot.lookWide?spot.lookWide:spot.look;
    const dist=Math.hypot(target[0]-spot.p[0],target[1]-spot.p[1]);
    return {target,height:spot.ez+dist*Math.tan(spot.tilt??0)};
  };
  const stops=home.spots.map(point=>{
    const spot={...point,...stopViews[unidade]?.[point.name]};
    const p=navMobiliada.path(spot.p,spot.p)?.[0];
    if(!p)throw Error('Parada sem acesso: '+spot.name);
    const rects=home.areas.find(area=>area.name===spot.name)?.rects;
    const cm2=rects?.reduce((sum,[x,z,X,Z])=>sum+(X-x)*(Z-z),0);
    return {...spot,p,n:spot.name,e:global(p),c:global(p),ez:navMobiliada.floor(p)+160,
      a:cm2?(cm2/10000).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'',
      d:dados.descricoes[unidade][spot.name] || ''};
  });

  function applyBaked(surface,active){
    if(active&&!surface.assada){
      const {material,half}=surface;
      const matches=bakedMaterials[half];
      if(!mobile||!matches.has(material)){
        const assada=mobile?new THREE.MeshBasicMaterial({
          name:material.name,color:material.color,map:material.map,side:material.side,alphaTest:material.alphaTest
        }):material.clone();
        bakeMaterial(assada,half,material);
        if(mobile)matches.set(material,assada);
        else if(material.name==='led')fixtures.add(assada);
        surface.assada=assada;
      }else surface.assada=matches.get(material);
    }
    const previous=surface.mesh.material;
    const next=active?surface.assada:surface.material;
    if(next.map!==surface.material.map){next.map=surface.material.map;next.needsUpdate=true;}
    if(next.clippingPlanes!==previous.clippingPlanes||next.clipShadows!==previous.clipShadows){
      next.clippingPlanes=previous.clippingPlanes;
      next.clipShadows=previous.clipShadows;
      next.needsUpdate=true;
    }
    surface.mesh.material=next;
  }
  function setBaked(active){
    active=!!(active&&baked);
    if(active===renderedBaked)return;
    renderedBaked=active;
    for(const surface of surfaces)applyBaked(surface,active);
    if(mobile){
      if(active)scene.remove(...lampPool);
      else scene.add(...lampPool);
    }
    renderer.shadowMap.enabled=!mobile&&!active;
    renderer.shadowMap.needsUpdate=true;
  }
  async function prepararLuz(){
    lightLoading??=loadBakedLight();
    baked=await lightLoading;
    if(!baked)lightLoading=null;
    return !!baked;
  }
  function lamps(lit,x,z){
    lampSwitch.value=lit?1:0;
    for(const material of fixtures){
      material.emissive.set(lit?'#ffd8a1':'#151413');
      material.emissiveIntensity=lit?1.1:0;
    }
    if(mobile&&renderedBaked)return;
    const p=local(x,z);
    const nearby=lit?home.lamps.map(lamp=>({lamp,d:Math.hypot(lamp[0]-p[0],lamp[1]-p[1])/100}))
      .filter(({lamp,d})=>d<lamp[4]+2).sort((a,b)=>a.d-b.d):[];
    for(const [i,light] of lampPool.entries()){
      const entry=nearby[i];
      if(!entry){light.intensity=0;continue;}
      const [x,z,y,power,range]=entry.lamp;
      light.position.set((x+home.offset)/100,y/100,z/100);
      light.distance=range;
      light.intensity=(renderedBaked?.35:1)*power*(1-THREE.MathUtils.smoothstep(entry.d,range,range+2));
    }
  }
  function doorTick(dt,eye,x,z){
    const p=local(x,z);
    for(const d of doors){
      const near=distanceToDoor(p,d,0), gate=d.code==='P5';
      if(eye&&near<(gate?72:d.code==='Box'?62:146))d.target=1;
      else if(!eye||near>(gate?100:d.code==='Box'?94:190))d.target=0;
      const next=d.k+(d.target-d.k)*(1-Math.exp(-dt/.18));
      const k=Math.abs(next-d.target)<.001?d.target:next;
      if(k===d.k)continue;
      const proximity=distanceToDoor(p,d,k);
      if(eye&&proximity<=13+d.thickness&&proximity<=distanceToDoor(p,d,d.k))continue;
      d.k=k;
      const e=k*k*(3-2*k);
      d.group.rotation.y=d.angle*e;
      d.group.position.set(d.origin[0]+d.shift[0]*e/100,d.origin[1],d.origin[2]+d.shift[1]*e/100);
      renderer.shadowMap.needsUpdate=true;
    }
  }
  function segment(a,b,planned=false){
    return nav().segment(local(...a),local(...b),planned);
  }
  function setSun(hour){
    const now=new Date(), day=Math.floor((now-new Date(now.getFullYear(),0,0))/864e5);
    const decl=23.44*radians*Math.sin(2*Math.PI*(284+day)/365), ha=(hour-12.1)*15*radians;
    const elevation=Math.asin(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha));
    const az=Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(lat)-Math.tan(decl)*Math.cos(lat))+Math.PI;
    direction(az,elevation);
    const dayFactor=THREE.MathUtils.clamp(elevation/(20*radians),0,1);
    sun.intensity=1.55*dayFactor;
    hemi.intensity=.17+.75*dayFactor;
    atmosphere.apply(dayFactor);
    renderer.shadowMap.needsUpdate=true;
  }
  function restaurarSol(){
    direction(89.6*radians,60.3*radians);sun.intensity=1.55;hemi.intensity=.92;
    atmosphere.apply(1);
    renderer.shadowMap.needsUpdate=true;
  }
  return {scene,world,roof,furn,stops,pose,setBaked,prepararLuz,luzInicial,detalhes,lamps,doorTick,segment,setSun,restaurarSol,
    center:(home.offset+371.5)/100,
    floor:(x,z)=>navMobiliada.floor(local(x,z)),
    path:(a,b)=>nav().path(local(...a),local(...b))?.map(global),
    walk:(a,b)=>global(nav().walk(local(...a),local(...b)))};
}
