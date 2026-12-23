export function sampleMap(stops,t){
  const i=stops.findIndex(stop=>stop.at>=t);
  if(i<=0)return stops[i<0?stops.length-1:0].color;
  const a=stops[i-1],b=stops[i],f=(t-a.at)/(b.at-a.at);
  return a.color.map((v,k)=>v+f*(b.color[k]-v));
}

export function addStop(stops){
  let i=1;
  for(let k=2;k<stops.length;k++)
    if(stops[k].at-stops[k-1].at>stops[i].at-stops[i-1].at)i=k;
  const at=Math.round((stops[i-1].at+stops[i].at)*500)/1000;
  if(at<=stops[i-1].at||at>=stops[i].at)return;
  stops.splice(i,0,{at,color:sampleMap(stops,at)});
  return i;
}

export function moveStop(stops,i,value){
  if(i>0&&i<stops.length-1&&Number.isFinite(value))
    stops[i].at=Math.max(stops[i-1].at+.001,Math.min(stops[i+1].at-.001,Math.round(value*1000)/1000));
}
