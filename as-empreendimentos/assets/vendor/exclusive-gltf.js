// Local reader for the static glTF 2.0 meshes used by the archived tour.
(() => {
  const arrays={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const names={POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv',TEXCOORD_1:'uv2',COLOR_0:'color'};
  async function fetchBytes(url){
    const response=await fetch(url);
    if(!response.ok)throw new Error(response.status+' '+url);
    return response.arrayBuffer();
  }
  class StaticGLTFLoader {
    constructor(manager){this.manager=manager||THREE.DefaultLoadingManager;}
    setDRACOLoader(){return this;}
    load(url,done,progress,fail){this.loadAsync(url).then(done,fail);}
    async loadAsync(url){
      const source=new URL(this.manager.resolveURL(url),location.href);
      return this.read(await fetchBytes(source),new URL('.',source));
    }
    parse(bytes,base,done,fail){this.read(bytes,new URL(base,location.href)).then(done,fail);}
    async read(bytes,base){
      const view=new DataView(bytes);
      const binary=view.getUint32(0,true)===0x46546c67;
      const end=binary?20+view.getUint32(12,true):bytes.byteLength;
      const doc=JSON.parse(new TextDecoder().decode(bytes.slice(binary?20:0,end)));
      if(doc.extensionsRequired?.includes('KHR_draco_mesh_compression'))throw Error('Draco pending: '+base);
      const resolve=name=>this.manager.resolveURL(new URL(name,base).href);
      const buffers=await Promise.all(doc.buffers.map(item=>item.uri?fetchBytes(resolve(item.uri)):bytes.slice(end+8)));
      const data=(index)=>{
        const entry=doc.bufferViews[index];
        return [buffers[entry.buffer],entry.byteOffset||0,entry.byteLength,entry.byteStride];
      };
      function attr(index){
        const a=doc.accessors[index], [buffer,start,,stride]=data(a.bufferView);
        const Type=arrays[a.componentType], size=sizes[a.type], width=Type.BYTES_PER_ELEMENT;
        const offset=start+(a.byteOffset||0);
        let values;
        if(!stride||stride===size*width)values=new Type(buffer,offset,a.count*size);
        else{
          values=new Type(a.count*size);
          for(let i=0;i<a.count;i++)values.set(new Type(buffer,offset+i*stride,size),i*size);
        }
        return new THREE.BufferAttribute(values,size,!!a.normalized);
      }
      const images=await Promise.all((doc.images||[]).map(async image=>{
        if(image.uri)return new THREE.ImageLoader(this.manager).loadAsync(resolve(image.uri));
        const [buffer,offset,length]=data(image.bufferView);
        const url=URL.createObjectURL(new Blob([buffer.slice(offset,offset+length)],{type:image.mimeType}));
        try{return await new THREE.ImageLoader().loadAsync(url);}
        finally{URL.revokeObjectURL(url);}
      }));
      const wrapped={10497:THREE.RepeatWrapping,33071:THREE.ClampToEdgeWrapping,33648:THREE.MirroredRepeatWrapping};
      const cache=new Map();
      function texture(ref,srgb){
        if(!ref)return null;
        const key=ref.index+':'+!!srgb;
        if(!cache.has(key)){
          const info=doc.textures[ref.index], sampler=doc.samplers?.[info.sampler];
          const t=new THREE.Texture(images[info.source]);
          t.flipY=false;
          t.encoding=srgb?THREE.sRGBEncoding:THREE.LinearEncoding;
          t.wrapS=wrapped[sampler?.wrapS??10497];t.wrapT=wrapped[sampler?.wrapT??10497];
          t.needsUpdate=true;
          cache.set(key,t);
        }
        return cache.get(key);
      }
      const materials=(doc.materials||[]).map(info=>{
        const pbr=info.pbrMetallicRoughness||{}, rgba=pbr.baseColorFactor||[1,1,1,1];
        return new THREE.MeshStandardMaterial({
          name:info.name||'',color:new THREE.Color().fromArray(rgba),opacity:rgba[3],
          transparent:info.alphaMode==='BLEND', depthWrite:info.alphaMode!=='BLEND',
          alphaTest:info.alphaMode==='MASK'?(info.alphaCutoff??.5):0,
          side:info.doubleSided?THREE.DoubleSide:THREE.FrontSide,
          metalness:pbr.metallicFactor??1,roughness:pbr.roughnessFactor??1,
          map:texture(pbr.baseColorTexture,true),normalMap:texture(info.normalTexture),
          normalScale:new THREE.Vector2().setScalar(info.normalTexture?.scale??1),
          metalnessMap:texture(pbr.metallicRoughnessTexture),roughnessMap:texture(pbr.metallicRoughnessTexture),
          aoMap:texture(info.occlusionTexture),emissiveMap:texture(info.emissiveTexture,true),
          emissive:new THREE.Color().fromArray(info.emissiveFactor||[0,0,0])
        });
      });
      const nodes=doc.nodes.map(({name,mesh,translation,rotation,scale,matrix})=>{
        const primitives=doc.meshes?.[mesh]?.primitives||[];
        const objects=primitives.map(primitive=>{
          const geometry=new THREE.BufferGeometry();
          for(const [key,index] of Object.entries(primitive.attributes))
            if(names[key])geometry.setAttribute(names[key],attr(index));
          if(primitive.indices!==undefined)geometry.setIndex(attr(primitive.indices));
          if(!geometry.attributes.normal)geometry.computeVertexNormals();
          let material=materials[primitive.material]||new THREE.MeshStandardMaterial();
          if(geometry.attributes.color){material=material.clone();material.vertexColors=true;}
          return new THREE.Mesh(geometry,material);
        });
        const node=objects.length===1?objects[0]:new THREE.Group();
        if(objects.length>1)node.add(...objects);
        node.name=name||doc.meshes?.[mesh]?.name||'';
        if(matrix)new THREE.Matrix4().fromArray(matrix).decompose(node.position,node.quaternion,node.scale);
        if(translation)node.position.fromArray(translation);
        if(rotation)node.quaternion.fromArray(rotation);
        if(scale)node.scale.fromArray(scale);
        return node;
      });
      doc.nodes.forEach((node,i)=>{if(node.children)nodes[i].add(...node.children.map(index=>nodes[index]));});
      const scene=new THREE.Group();
      scene.add(...doc.scenes[doc.scene||0].nodes.map(index=>nodes[index]));
      return {scene};
    }
  }
  THREE.GLTFLoader=StaticGLTFLoader;
  THREE.DRACOLoader=class {setDecoderPath(){}};
})();
