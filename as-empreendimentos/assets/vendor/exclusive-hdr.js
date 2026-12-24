async function radiance(base,pacote){
  const response=await fetch(pacote||new URL('tex/ceu.hdr',base));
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

THREE.RGBELoader=class {setDataType(){return this;}load(url,ok,_p,fail){radiance(new URL("../../",location.href),typeof url==="string"&&url.startsWith("blob:")?url:null).then(t=>{t.mapping=THREE.EquirectangularReflectionMapping;ok(t);},fail);}};