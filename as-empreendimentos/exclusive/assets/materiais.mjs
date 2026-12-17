// World-space UVs in the structure GLB are in metres.
const plaster=['painted_plaster_wall_diff','painted_plaster_wall_nor_gl',null,1.25,.12,.58];
const oak=['wood_floor_diff','wood_floor_nor_gl','wood_floor_rough',1.12,.16,.48];
const ceramic=['ceramica-acetinada',null,null,1.8,.04];
const fabric=['denim_fabric_nor_gl','denim_fabric_nor_gl',null,.34,.18];
const concrete=['concrete_floor_02_diff','concrete_floor_02_nor_gl',null,1.45,.23];
const stone=['pedra_diff','pedra_nor','pedra_rough',1.1,.36];
const ceiling=['forro_diff','forro_nor','forro_rough',1.2,.033,.88];
const lacquer=['ceramica-acetinada',plaster[1],null,.8,.02,.88];
const laminate=['laminate_floor_02_diff','laminate_floor_02_nor_gl','laminate_floor_02_rough',1.25,.09,.55];
const veneer=['oak_cinza','oak_veneer_01_nor_gl','oak_veneer_01_rough',1,.12,.42];
const rock=['rock_surface_diff','rock_surface_nor_gl',null,1.1,.13,.34];
export const finishes={
  parede:['painted_plaster_wall_diff',plaster[1],null,1.2,.085,.72],
  muro:plaster,cal:plaster,grafite:[...plaster.slice(0,4),.09,.75],
  cimento:[...concrete.slice(0,4),.10,.71],
  forro:ceiling,cobertura:[...concrete.slice(0,3),1.8,.08,.55],
  piso:ceramic,umido:[...ceramic.slice(0,3),1.2,.04],ceramica:ceramic,
  garagem:[...concrete.slice(0,3),2,.10,.58],placa:[...concrete.slice(0,3),2,.09,.65],
  paver:rock,pedrisco:rock,
  asfalto:['asphalt_02_diff','asphalt_02_nor_gl',null,3.5,.22,.32],
  grama:['leafy_grass_diff','leafy_grass_nor_gl',null,1.02,.27],
  gramajunta:['leafy_grass_diff','leafy_grass_nor_gl',null,.72,.10],
  pedra:[...stone,.43],quartzo:[...stone.slice(0,3),1.55,.09,.78],
  carvalho:oak,nogueira:veneer,porta:laminate,laca:lacquer,batente:lacquer,ripado:[...veneer.slice(0,3),.43,.12,.40],
  linho:fabric,cortina:fabric,tecido:fabric,areia:fabric,
  deck:['wood_floor_deck_diff','wood_floor_deck_nor_gl','wood_floor_deck_rough',1.5,.27]
};
export const images=[...new Set(Object.values(finishes).flatMap(v=>v.slice(0,3)).filter(Boolean)),'ceu'];

const paint={
  vidro:[.18,.13,1.1],boxvidro:[.05,.13,.55],espelho:[.92,.14,.9],
  carro:[.56,.22,1.02],laca:[0,.3,.58],metal:[.55,.44,.70],inox:[.82,.32,.95],piso:[0,.42,.44],
  ceramica:[0,.23,.65],umido:[0,.53,.34],quartzo:[0,.48,.42],parede:[0,.95,.13]
};
export function surfaceFinish(material){
  const [metalness,roughness,envMapIntensity]=paint[material.name]||[material.metalness,material.roughness,.29];
  Object.assign(material,{metalness,roughness,envMapIntensity});
  if(material.name==='parede')material.color.set('#f5f3ef').convertSRGBToLinear();
  if(material.name==='forro')material.color.set('#f8f7f4').convertSRGBToLinear();
  if(['grama','gramajunta'].includes(material.name))material.color.multiply(new THREE.Color(.79,1,.91));
  if(material.name==='muro')material.color.set('#d9d6ce').convertSRGBToLinear();
  if(['carvalho','nogueira','porta'].includes(material.name))
    material.color.lerp(new THREE.Color('#ad9279').convertSRGBToLinear(),.43);
}

export function bakedFinish(name){
  const [lift,neutral]={
    parede:[.31,.80],forro:[.37,.90],piso:[.15,.65],umido:[.12,.62],
    carvalho:[.13,.70],nogueira:[.15,.70],porta:[.10,.70],ripado:[.09,.77],
    muro:[.05,.55],grama:[.03,.32],grafite:[.01,.50]
  }[name]||[.04,.42];
  return new THREE.Vector2(lift,neutral);
}

function ripado(){
  const tile=document.createElement('canvas');
  tile.width=64;tile.height=128;
  const g=tile.getContext('2d'), shade=g.createLinearGradient(0,0,64,0);
  for(const [p,c] of [[0,'#534135'],[.09,'#66503f'],[.17,'#ab896b'],
    [.32,'#b29174'],[.77,'#a78367'],[.87,'#88684f'],[.94,'#5e4b3d'],[1,'#534135']]){
    shade.addColorStop(p,c);
  }
  g.fillStyle=shade;g.fillRect(0,0,64,128);
  return tile;
}

export function carregarMateriais(materials,renderer,base,mobile){
  const loader=new THREE.TextureLoader();
  const cache=new Map(), sources=new Map(), queue=[];
  const suffix=mobile?'-m':'';
  function load(file){
    if(!sources.has(file)){
      sources.set(file,loader.loadAsync(new URL('tex/'+file+suffix+'.jpg',base).href).then(texture=>{
        const {image}=texture;
        texture.dispose();
        return image;
      }));
    }
    return sources.get(file);
  }
  function image(file,period,srgb,wash,relief,pattern,normalSource,amplitude){
    const key=[file,period,srgb,wash,relief,pattern,normalSource,amplitude].join(':');
    if(cache.has(key))return cache.get(key);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1;
    const context=canvas.getContext('2d');
    context.fillStyle=srgb||file.includes('rough')?'#fff':'#8080ff';
    context.fillRect(0,0,1,1);
    const texture=new THREE.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.setScalar(1/period);
    texture.encoding=srgb?THREE.sRGBEncoding:THREE.LinearEncoding;
    texture.anisotropy=Math.min(mobile?2:16,renderer.capabilities.getMaxAnisotropy());
    queue.push(async()=>{
      const [source,normal]=await Promise.all([load(file),normalSource?load(normalSource):null]);
      if(wash||relief||normal||pattern){
        const {width,height}=source;
        canvas.width=width;canvas.height=height;
        context.drawImage(source,0,0);
        if(relief){
          const fabric=context.getImageData(0,0,width,height);
          for(let i=0;i<fabric.data.length;i+=4){
            const detail=Math.max(170,244+.38*(fabric.data[i]-128)-.28*(fabric.data[i+1]-128));
            fabric.data[i]=fabric.data[i+1]=fabric.data[i+2]=detail;
          }
          context.putImageData(fabric,0,0);
        }else if(wash){
          context.globalAlpha=wash;
          context.fillStyle='#f0ece4';
          context.fillRect(0,0,width,height);
        }
        if(normal){
          const tile=document.createElement('canvas');
          tile.width=width;tile.height=height;
          const layer=tile.getContext('2d');
          layer.drawImage(normal,0,0,width,height);
          const directions=layer.getImageData(0,0,width,height).data;
          const color=context.getImageData(0,0,width,height);
          for(let i=0;i<color.data.length;i+=4){
            const shade=1+amplitude*(.32*(directions[i]-128)-.46*(directions[i+1]-128))/128;
            for(let channel=0;channel<3;channel++)color.data[i+channel]*=shade;
          }
          context.putImageData(color,0,0);
        }
        if(pattern==='ripado'){
          context.globalAlpha=.78;
          context.globalCompositeOperation='multiply';
          for(let i=0;i<10;i++)context.drawImage(slats,i*width/10,0,width/10,height);
        }
        if(pattern==='paver'){
          const columns=6, rows=8;
          const w=width/columns,h=height/rows;
          context.strokeStyle='#706b61';
          context.globalAlpha=.36;
          context.lineWidth=width*.004;
          context.beginPath();
          for(let row=0;row<=rows;row++){
            context.moveTo(0,row*h);context.lineTo(width,row*h);
            for(let col=0;col<=columns;col++){
              const x=(col+(row%2)*.5)*w;
              context.moveTo(x,row*h);context.lineTo(x,(row+1)*h);
            }
          }
          context.stroke();
        }
      }else texture.image=source;
      texture.needsUpdate=true;
    });
    cache.set(key,texture);
    return texture;
  }
  const slats=ripado();
  for(const material of materials){
    const spec=finishes[material.name];
    if(!spec)continue;
    const [albedo,normal,rough,period,amplitude,wash]=spec;
    // Keep the Exclusive's finish colours visible through the photographic detail.
    const pattern=['ripado','paver'].includes(material.name)?material.name:null;
    if(albedo)material.map=image(albedo,period,true,wash,albedo===fabric[0],pattern,
      mobile&&normal!==albedo?normal:null,amplitude);
    if(!mobile&&normal){
      material.normalMap=image(normal,period,false);
      material.normalScale.set(amplitude,amplitude);
    }
    if(!mobile&&rough)material.roughnessMap=image(rough,period,false);
    material.needsUpdate=true;
  }
  return Promise.all(Array.from({length:3},async()=>{
    while(queue.length)await queue.shift()();
  }));
}

function ambienteInicial(){
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=128;
  const g=canvas.getContext('2d'),gradient=g.createLinearGradient(0,0,0,128);
  for(const [p,color] of [[0,'#7b9fcf'],[.35,'#abc3df'],[.49,'#e7e9e6'],
    [.53,'#97917e'],[.78,'#696957'],[1,'#4c5044']])gradient.addColorStop(p,color);
  g.fillStyle=gradient;g.fillRect(0,0,256,128);
  const texture=new THREE.CanvasTexture(canvas);
  texture.encoding=THREE.sRGBEncoding;
  return texture;
}

async function radiance(base){
  const response=await fetch(new URL('tex/ceu.hdr',base));
  if(!response.ok)throw Error('HDR '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  const header=new TextDecoder().decode(bytes.subarray(0,160));
  const size=header.match(/-Y (\d+) \+X (\d+)\n/);
  if(!size)throw Error('Cabeçalho Radiance inválido');
  const [,h,w]=size.map(Number);
  let p=size.index+size[0].length;
  const scan=new Uint8Array(w*4), pixels=new Float32Array(w*h*4);
  for(let y=0;y<h;y++){
    if(bytes[p++]!==2||bytes[p++]!==2||((bytes[p++]<<8)|bytes[p++])!==w)
      throw Error('Linha Radiance inválida');
    for(let channel=0;channel<4;channel++){
      const end=(channel+1)*w;
      for(let x=channel*w;x<end;){
        const len=bytes[p++], count=len>128?len-128:len;
        if(!count||x+count>end||p>=bytes.length)throw Error('Pacote Radiance inválido');
        if(len>128){scan.fill(bytes[p++],x,x+count);x+=count;}
        else for(let i=0;i<count;i++)scan[x++]=bytes[p++];
      }
    }
    for(let x=0;x<w;x++){
      const dst=((h-y-1)*w+x)*4, exp=scan[x+w*3];
      const scale=exp?2**(exp-136):0;
      for(let c=0;c<3;c++)pixels[dst+c]=scan[x+w*c]*scale;
      pixels[dst+3]=1;
    }
  }
  const texture=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.FloatType);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function ceu(scene,renderer,base,mobile){
  const pm=mobile?null:new THREE.PMREMGenerator(renderer);
  let gradient;
  if(pm){
    const first=ambienteInicial();
    gradient=pm.fromEquirectangular(first);
    scene.environment=gradient.texture;
    first.dispose();
  }
  const daylight=new THREE.Color('#a8cae2'), night=new THREE.Color('#1d2a43');
  const fog=new THREE.Color();

  function apply(value){
    fog.copy(night).lerp(daylight,value);
    scene.background=fog;
    scene.fog.color.copy(fog);
  }
  async function load(){
    apply(factor);
    if(!pm)return;
    const source=await radiance(base);
    const target=pm.fromEquirectangular(source);
    scene.environment=target.texture;
    gradient.dispose();
    source.dispose();
    pm.dispose();
  }
  apply(1);
  return {apply,load};
}
