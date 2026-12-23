export function snapQuarterTurn(view){
  const state=view.snapshot(),angle=state.transform.rotation;
  const quarter=Math.PI/2,nearest=Math.round(angle/quarter)*quarter;
  if(Math.abs(nearest-angle)<Math.PI/45)
    return view.restore({...state,transform:{...state.transform,rotation:nearest}});
  return state;
}

// Store a displacement in face widths/heights so copies follow their vertices.
export function faceFrame(doc,id){
  const edge=doc.edges?.[id];
  const point=doc.points[id];
  const {offset=[0,0],angle=0,scale=[1,1]}=doc.frames?.[id]??{};
  if(edge){
    const [a,b]=edge.map(k=>doc.points[k]),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
    const base=Math.atan2(dy,dx),c=Math.cos(base+angle),s=Math.sin(base+angle);
    const sign=doc.space==='screen'?-1:1;
    return {center:a.slice(0,2).map((v,i)=>v+length*offset[i]),span:[length,length],offset,angle,scale,
      base,x:[c,s],y:[-s*sign,c*sign]};
  }
  const axes=[0,1].map(i=>point?[point[i]]:doc.faces[id].map(k=>doc.points[k][i]));
  const min=axes.map(ns=>Math.min(...ns)),span=axes.map((ns,i)=>Math.max(...ns)-min[i]||1);
  const center=min.map((v,i)=>v+span[i]*((point?0:.5)+offset[i]));
  const c=Math.cos(angle),s=Math.sin(angle);
  return {center,span,angle,offset,scale,x:[c,s],y:[-s,c],local([x,y]){
    x-=center[0];y-=center[1];
    return [.5+(x*c+y*s)/span[0]/scale[0],.5+(y*c-x*s)/span[1]/scale[1]];
  }};
}

// A plot on the drawing plane needs both projected basis vectors after orbit.
export function plotViewport(camera,w,h,pixelRatio){
  const corners=[[0,0],[w,0],[w,h],[0,h]].map(camera.screenToWorld);
  if(corners.some(p=>!p))return null;
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
  const [x,y]=camera.worldToScreen([0,0]);
  const [a,b]=camera.worldToScreen([1,0]),[c,d]=camera.worldToScreen([0,1]);
  return {xMin:Math.min(...xs),xMax:Math.max(...xs),yMin:Math.min(...ys),yMax:Math.max(...ys),
    t:0,pixelRatio,transform:[a-x,b-y,c-x,d-y,x,y].map(n=>n*pixelRatio)};
}

export function transformContacts(active,before,after){
  active.transformBetweenContactPairs(before,after);
  const state=active.snapshot();
  if(!state.camera)return;
  // VKF's 3D pair transform pans and zooms. Roll around the viewing axis.
  const angle=([[x,y],[u,v]])=>Math.atan2(v-y,u-x);
  const delta=angle(after)-angle(before);
  const {pos,target,up}=state.camera;
  const axis=pos.map((v,i)=>v-target[i]),length=Math.hypot(...axis);
  const next=up.map((v,i)=>{
    const j=(i+1)%3,k=(i+2)%3;
    return v*Math.cos(delta)+(up[j]*axis[k]-up[k]*axis[j])*Math.sin(delta)/length;
  });
  active.restore({...state,camera:{...state.camera,up:next}});
}
