// Coordinates are centimetres in the unit's local plan. All tests are 2D.
const size=5, x0=0, y0=0, w=149, h=750, radius=13;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const point=i=>[x0+(i%w+.5)*size,y0+(Math.floor(i/w)+.5)*size];
const cell=([x,y])=>{
  const i=Math.floor((x-x0)/size),j=Math.floor((y-y0)/size);
  return i>=0&&j>=0&&i<w&&j<h?j*w+i:-1;
};
export function doorSegment(d,k){
  const e=k*k*(3-2*k), a=d.angle*e;
  const [x,y]=d.p.map((v,i)=>v+d.shift[i]*e);
  const dx=d.axis===0?d.length:0, dy=d.axis===1?d.length:0;
  return [[x,y],[x+Math.cos(a)*dx+Math.sin(a)*dy,y-Math.sin(a)*dx+Math.cos(a)*dy]];
}
export function distanceToDoor(p,d,k){
  const [[x,y],[X,Y]]=doorSegment(d,k);
  const dx=X-x,dy=Y-y;
  const u=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(p[0]-x-u*dx,p[1]-y-u*dy);
}

export function navigation(home,doors){
  const solid=new Uint8Array(w*h);
  for(const [a,b,c,d] of home.blocks){
    const i0=Math.max(0,Math.floor((a-radius-x0)/size)),i1=Math.min(w-1,Math.floor((c+radius-x0)/size));
    const j0=Math.max(0,Math.floor((b-radius-y0)/size)),j1=Math.min(h-1,Math.floor((d+radius-y0)/size));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const [x,y]=point(j*w+i);
      if(Math.hypot(Math.max(a-x,x-c,0),Math.max(b-y,y-d,0))<=radius+1.4)solid[j*w+i]=1;
    }
  }
  function staticFree(pt){
    const i=cell(pt);
    return i>=0&&!solid[i]&&pt[0]>=radius&&pt[0]<=743-radius&&pt[1]>=radius&&pt[1]<=3735;
  }
  const clear=(pt,opened)=>staticFree(pt)&&doors.every(d=>
    distanceToDoor(pt,d,opened?1:d.k)>radius+d.thickness);
  // A swept step keeps even long input frames from jumping a wall.
  function line(a,b,check){
    const [x,y]=a, dx=b[0]-x,dy=b[1]-y;
    const gapX=dx?size/Math.abs(dx):Infinity,gapY=dy?size/Math.abs(dy):Infinity;
    const boundary=(v,d)=>d>0?(Math.floor(v/size)+1)*size:(Math.ceil(v/size)-1)*size;
    let tx=dx?(boundary(x-x0,dx)+x0-x)/dx:Infinity;
    let ty=dy?(boundary(y-y0,dy)+y0-y)/dy:Infinity;
    const step=1/Math.max(1,Math.ceil(dist(a,b)/2.5));
    const sample=t=>check([x+dx*t,y+dy*t]);
    const epsilon=1e-9;
    for(let t=0;t<1;){
      const next=Math.min(1,t+step,tx,ty);
      // At a shared corner, sample inside the cells the segment actually enters.
      // Evaluating the computed corner itself can select the side cell by rounding.
      const crossesX=tx-next<epsilon,crossesY=ty-next<epsilon;
      if(next-t>epsilon&&!sample((t+next)/2))return false;
      if((!crossesX&&!crossesY||next===1)&&!sample(next))return false;
      if(crossesX)tx+=gapX;
      if(crossesY)ty+=gapY;
      t=next;
    }
    return true;
  }
  function walk(a,b){
    const check=p=>clear(p,false);
    if(line(a,b,check))return b;
    const x=[b[0],a[1]],y=[a[0],b[1]];
    if(line(a,x,check))return x;
    return line(a,y,check)?y:a;
  }
  function floor([x,y]){
    let z=y>=2800?-44:y>=2500?-41:-30;
    for(const [a,b,c,d,Z] of home.levels){
      if(x>=a&&x<=c&&y>=b&&y<=d)z=Math.max(z,Z);
    }
    for(const [a,b,c,d,from,to] of home.ramps??[]){
      if(x>=a&&x<=c&&y>=b&&y<=d)z=Math.max(z,from+(to-from)*(y-b)/(d-b));
    }
    return z;
  }
  const planned=p=>staticFree(p)&&doors.every(d=>distanceToDoor(p,d,d.code==='P5'?0:1)>radius+d.thickness);
  function close(pt){
    if(planned(pt))return pt;
    for(let r=5;r<=95;r+=5)for(let t=0;t<16;t++){
      const q=[pt[0]+r*Math.cos(t*Math.PI/8),pt[1]+r*Math.sin(t*Math.PI/8)];
      if(planned(q))return q;
    }
    return null;
  }
  function path(from,target){
    const finish=close(target);
    if(!finish)return null;
    const begin=close(from);
    if(!begin)return null;
    if(line(begin,finish,planned))return [begin,finish];
    const source=cell(begin),end=cell(finish);
    const parent=new Int32Array(w*h);parent.fill(-1);
    const costs=new Float32Array(w*h);costs.fill(Infinity);
    costs[source]=0;
    const stack=[];
    function push(i,f){
      let j=stack.length;
      while(j&&stack[(j-1)>>1].f>f){stack[j]=stack[(j-1)>>1];j=(j-1)>>1;}
      stack[j]={i,f};
    }
    function pop(){
      const first=stack[0],last=stack.pop();
      if(stack.length){
        let j=0,k=1;
        while(k<stack.length){
          if(k+1<stack.length&&stack[k+1].f<stack[k].f)k++;
          if(stack[k].f>=last.f)break;
          stack[j]=stack[k];j=k;k=j*2+1;
        }
        stack[j]=last;
      }
      return first.i;
    }
    push(source,0);
    while(stack.length){
      const i=pop();
      if(i===end)break;
      const [x,y]=point(i), score=costs[i]+size;
      for(const p of [[x+size,y],[x-size,y],[x,y+size],[x,y-size]]){
        const j=cell(p);
        if(j<0||score>=costs[j]||!planned(p))continue;
        parent[j]=i;costs[j]=score;
        push(j,score+Math.abs(p[0]-finish[0])+Math.abs(p[1]-finish[1]));
      }
    }
    if(parent[end]<0)return null;
    const raw=[finish];
    for(let i=end;i!==source;i=parent[i])raw.push(point(i));
    raw.push(begin);raw.reverse();
    const smooth=[begin];
    for(let lo=0;lo<raw.length-1;){
      let hi=raw.length-1;
      while(hi>lo+1&&!line(raw[lo],raw[hi],planned))hi--;
      smooth.push(raw[hi]);lo=hi;
    }
    return smooth;
  }
  return {floor,walk,path,staticFree,clear,segment:(a,b,plan)=>line(a,b,plan?planned:p=>clear(p,false))};
}
