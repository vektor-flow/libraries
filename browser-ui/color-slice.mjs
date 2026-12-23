// Orthogonal axes in the plane R + G + B = 3L. Red points up.
const clamp=x=>Math.max(0,Math.min(1,x));
export const brightness=([r,g,b])=>(r+g+b)/3;
const project=([r,g,b])=>[(g-b)*Math.sqrt(3)/2,(g+b)/2-r];

function fit(light,delta,alpha){
  let scale=1;
  for(const d of delta)if(d)scale=Math.min(scale,(d>0?1-light:-light)/d);
  return [...delta.map(d=>clamp(light+d*scale)),alpha];
}

export function changeBrightness(color,light){
  const old=brightness(color);
  return fit(light,color.slice(0,3).map(v=>v-old),color[3]);
}

export function colorSlice(color,width,height){
  const light=brightness(color),sum=light*3;
  // A cube edge has two channels fixed at zero or one.
  const a=clamp(sum),b=clamp(sum-1),c=clamp(sum-2);
  const corners=[[a,b,c],[b,a,c],[c,a,b],[c,b,a],[b,c,a],[a,c,b]]
    .filter((p,i,all)=>p.some((v,k)=>v!==all[(i+5)%6][k]));
  const radius=Math.hypot(...project([a,b,c]));
  const scale=(Math.min(width,height)/2-11)/(radius||1);
  function point(rgb){
    const [x,y]=project(rgb);
    return [width/2+x*scale,height/2+y*scale];
  }
  function pick(x,y){
    x=(x-width/2)/scale/Math.sqrt(3);y=(y-height/2)/scale/3;
    return fit(light,[-2*y,y+x,y-x],color[3]);
  }
  const center=point(color),primitives=[];
  if(corners.length)primitives.push({kind:'face',points:corners.map(point),colors:corners});
  for(const [size,fill] of [[10,'#101722'],[8,'#ffffff'],[6,color.slice(0,3)]])
    primitives.push({kind:'vertex',center,radius:size,segments:40,color:fill});
  return {primitives,point,pick};
}
