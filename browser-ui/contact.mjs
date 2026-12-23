// Use VKF's connected samples. Never bridge two branches across a discontinuity.
import {difference as sub} from "./snap.mjs";
const dot=([x,y],[u,v])=>x*u+y*v;
const cross=([x,y],[u,v])=>x*v-y*u;
const mix=(a,b,t)=>a.map((v,i)=>v+t*((b[i]??0)-v));
export function curve(segments){
  const joins=new Map(),turns=[];
  function link(p,q){
    const key=p.join(',');
    if(!joins.has(key))joins.set(key,{p,near:[]});
    joins.get(key).near.push(q);
  }
  for(const [a,b] of segments){link(a,b);link(b,a);}
  for(const {p,near} of joins.values()){
    if(near.length!==2)continue;
    const [a,b]=near;
    turns.push({p,a,b,dir:sub(b,a)});
  }
  return {segments,turns};
}

export function surfaceAt(screen,triangles,project,depth=p=>p[2]){
  let hit;
  for(const [a,b,c] of triangles){
    const o=project(a),u=sub(project(b),o),v=sub(project(c),o),d=sub(screen,o);
    const det=cross(u,v);
    if(Math.abs(det)<1e-9)continue;
    const s=cross(d,v)/det,t=cross(u,d)/det;
    if(s<0||t<0||s+t>1)continue;
    const p=a.map((n,i)=>n+s*(b[i]-n)+t*(c[i]-n));
    if(!hit||depth(p)>depth(hit))hit=p;
  }
  return hit;
}

export function contact(moving,fixed,project,radius,required){
  let best;
  function offer(a,b,reverse,kind,feature){
    if(required&&kind!==required)return;
    const distance=Math.hypot(...sub(project(a).slice(0,2),project(b)));
    if(Number.isFinite(distance)&&distance<=radius&&(!best||distance<best.distance||(reverse&&kind==='surface'&&distance===best.distance))){
      best={distance,kind,feature,delta:reverse?sub(b,a):sub(a,b),position:a};
    }
  }
  function against(source,target,reverse){
    for(const p of source.points??[]){
      const screen=project(p);
      if(target.triangles){
        const hit=surfaceAt(screen,target.triangles,project,target.depth);
        if(hit){
          // A moving surface can cover many vertices. Prefer the least depth correction.
          const depthGap=Math.hypot(...sub(hit,p));
          if(!reverse||!best||depthGap<Math.hypot(...best.delta))offer(hit,p,reverse,'surface',p);
        }
      }
      for(const [a,b] of target.segments??[]){
        const v=sub(project(b),project(a));
        const t=Math.max(0,Math.min(1,dot(sub(screen,project(a)),v)/dot(v,v)));
        if(Number.isFinite(t))offer(mix(a,b,t),p,reverse,'vertex',p);
      }
    }
    for(const line of source.lines??[]){
      const [a,b]=line;
      const v=sub(b,a);
      for(const {p,a:l,b:r} of target.turns??[]){
        const t=dot(sub(p,a),v)/dot(v,v);
        if(!(t>=0&&t<=1))continue;
        // The neighbours must lie on the same side of the supporting line.
        const left=cross(v,sub(l,p)),right=cross(v,sub(r,p));
        if(left*right>=0&&(left||right))offer(p,mix(a,b,t),reverse,'line',line);
      }
    }
  }
  against(moving,fixed,false);
  against(fixed,moving,true);
  if(moving.turns?.length&&fixed.turns?.length){
    // Restrict tangent comparisons to neighbouring screen cells.
    const cells=new Map();
    const cell=p=>project(p).slice(0,2).map(v=>Math.floor(v/radius));
    for(const turn of fixed.turns){
      const key=cell(turn.p).join();
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(turn);
    }
    for(const {p,dir} of moving.turns){
      const [x,y]=cell(p);
      for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
        for(const other of cells.get(i+','+j)??[]){
          const size=Math.sqrt(dot(dir,dir)*dot(other.dir,other.dir));
          if(size&&Math.abs(cross(dir,other.dir))<=.035*size)offer(other.p,p,false,'curves');
        }
      }
    }
  }
  return best;
}
