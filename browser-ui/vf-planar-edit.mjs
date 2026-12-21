// Coordinates are in the document. Distances are in CSS pixels.
export function snapVertex({points,edges},screen,{project,radius,exclude=[]}) {
  const skip=new Set(exclude);
  let best=null,limit=radius*radius;
  const consider=(p,hit)=>{
    const d=(screen[0]-p[0])**2+(screen[1]-p[1])**2;
    if(d<=limit){limit=d;best=hit;}
  };
  for(const [vertex,position] of Object.entries(points)){
    if(!skip.has(vertex))consider(project(position),{vertex,position});
  }
  if(best)return best;
  for(const [edge,[a,b]] of Object.entries(edges)){
    if(skip.has(a)||skip.has(b))continue;
    const [x,y]=project(points[a]),[u,v]=project(points[b]);
    const dx=u-x,dy=v-y;
    const t=((screen[0]-x)*dx+(screen[1]-y)*dy)/(dx*dx+dy*dy);
    if(!(t>0&&t<1))continue;
    consider([x+t*dx,y+t*dy],{edge,position:points[a].map((n,i)=>n+t*(points[b][i]-n))});
  }
  return best;
}

// Commit only on release. The original edge and all incident face loops share
// the inserted point. A contraction removes loops and duplicate edges.
export function joinVertex({points,edges,faces},id,hit,newId){
  if(!hit)return id;
  const {edge,vertex,position}=hit;
  if(edge){
    const [a,b]=edges[edge];
    if(id===a||id===b)return id;
    points[id]=position;
    edges[edge]=[a,id];edges[newId()]=[id,b];
    for(const loop of Object.values(faces)){
      const i=boundaryIndex(loop,a,b);
      if(i>=0)loop.splice(i+1,0,id);
    }
  }else if(vertex&&vertex!==id){
    delete points[id];
    for(const loop of [...Object.values(edges),...Object.values(faces)])
      for(let i=0;i<loop.length;i++)if(loop[i]===id)loop[i]=vertex;
  }
  const seen=new Set();
  for(const [key,pair] of Object.entries(edges)){
    const signature=JSON.stringify([...pair].sort());
    if(pair[0]===pair[1]||seen.has(signature))delete edges[key];
    else seen.add(signature);
  }
  for(const [key,loop] of Object.entries(faces)){
    const vs=loop.filter((v,i)=>v!==loop[(i+1)%loop.length]);
    if(vs.length<3||new Set(vs).size!==vs.length)delete faces[key];
    else faces[key]=vs;
  }
  return vertex||id;
}

export function selectionNeighbours({points,edges,faces},id){
  if(points[id])return Object.values(edges).filter(pair=>pair.includes(id)).map(([a,b])=>a===id?b:a);
  const items=edges[id]?edges:faces;
  if(!items[id])return [];
  const members=new Set(items[id]);
  return Object.keys(items).filter(key=>key!==id&&items[key].filter(v=>members.has(v)).length>=(items===edges?1:2));
}

export function snapParticipants({edges,faces},moving,hit){
  if(!hit)return [];
  if(hit.vertex)return [moving,hit.vertex];
  const [a,b]=edges[hit.edge];
  const adjacent=Object.keys(faces).filter(key=>boundaryIndex(faces[key],a,b)>=0);
  return [moving,hit.edge,...adjacent];
}

function boundaryIndex(loop,a,b){
  return loop.findIndex((v,i)=>{
    const next=loop[(i+1)%loop.length];
    return v===a&&next===b||v===b&&next===a;
  });
}
