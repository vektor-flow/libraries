export const difference=(a,b)=>Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]??0)-(b[i]??0));

// Index the stationary vertices once per drag. Long edges query a range of
// occupied columns, so zooming in cannot allocate cells along an infinite ray.
export function snapIndex(base,keys,lines,copyEdges,project,r){
  const moving=new Set(keys);
  const fixed=Object.entries(base.points).map(([id,p])=>({id,p,q:project(p)})).sort((a,b)=>a.q[0]-b.q[0]);
  const projected=new Map(fixed.map(({id,q})=>[id,q]));
  const edges=Object.entries(base.edges).map(([edge,[a,b]])=>{
    const [x,y]=projected.get(a),[u,v]=projected.get(b);
    return {edge,a,b,left:Math.min(x,u)-r,right:Math.max(x,u)+r,top:Math.min(y,v)-r,bottom:Math.max(y,v)+r};
  }).sort((a,b)=>a.left-b.left);
  function near([x,y],[u,v],visit){
    const min=Math.min(x,u)-r,max=Math.max(x,u)+r;
    let lo=0,hi=fixed.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(fixed[mid].q[0]<min)lo=mid+1;else hi=mid;
    }
    for(let i=lo;i<fixed.length&&fixed[i].q[0]<=max;i++){
      const point=fixed[i];
      if(point.q[1]>=Math.min(y,v)-r&&point.q[1]<=Math.max(y,v)+r)visit(point);
    }
  }
  function edgeHit([a,b],q){
    const [x,y]=project(a),[u,v]=project(b),dx=u-x,dy=v-y;
    const t=((q[0]-x)*dx+(q[1]-y)*dy)/(dx*dx+dy*dy);
    if(!(t>0&&t<1))return;
    const distance=Math.hypot(q[0]-x-t*dx,q[1]-y-t*dy);
    // Nearby endpoints take priority over the segment interior.
    if(distance>r||Math.hypot(q[0]-x,q[1]-y)<=r||Math.hypot(q[0]-u,q[1]-v)<=r)return;
    return difference(b,a).map((d,i)=>(a[i]??0)+t*d);
  }
  return (positions,repeated,offer)=>{
    const allowed=id=>repeated||!moving.has(id);
    for(const key of keys){
      const p=positions[key],q=project(p);
      near(q,q,({id,p:target})=>{
        if(id!==key&&allowed(id))offer(p,target,{key,vertex:id});
      });
      for(const {edge,a,b,left,right,top,bottom} of edges){
        if(left>q[0])break;
        if(right<q[0]||top>q[1]||bottom<q[1])continue;
        if(a===key||b===key||!allowed(a)||!allowed(b))continue;
        const target=edgeHit([base.points[a],base.points[b]],q);
        if(target)offer(p,target,{key,edge});
      }
    }
    for(const edge of repeated?copyEdges:lines){
      const [a,b]=base.edges[edge],pair=[positions[a],positions[b]];
      near(project(pair[0]),project(pair[1]),({id,p,q})=>{
        if(id===a||id===b||!allowed(id))return;
        const source=edgeHit(pair,q);
        if(source)offer(source,p,{edge,vertex:id,reverse:true});
      });
    }
  };
}
