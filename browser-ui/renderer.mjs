import {sampleMap} from './colormap.mjs';
import {signedFieldSource,coordinateFieldSource} from './fields.mjs';

export function createFieldRenderer(canvas,{blend=false,buildScreenSpaceSimplexVertices}={}){
  let gl,buffer,vertex;
  const programs=new Map();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  function init(){
    gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:true});
    if(!gl)throw Error('VKF color fields require WebGL 2');
    vertex=shader(gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec4 positionLocal; out vec2 uv;
      void main(){gl_Position=vec4(positionLocal.xy,0.,1.);uv=positionLocal.zw;}`);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    if(blend){gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  }
  let uploaded;
  function upload(stops){
    if(stops===uploaded)return;
    uploaded=stops;
    const ramp=Array.from({length:256},(_,i)=>sampleMap(stops,i/255).map(v=>Math.round(v*255)));
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(ramp.flat()));
  }
  function programFor({channels,sources,edgeWeights,reversed},range){
    const size=sources||!channels?Math.max(1,sources?.length??0):0;
    const key=JSON.stringify([channels,size,range,edgeWeights,reversed]);
    if(programs.has(key))return programs.get(key);
    const source=size?signedFieldSource(channels?.[0]??'1.0',range,size,edgeWeights,reversed):coordinateFieldSource(channels,range);
    const program=gl.createProgram(),fragment=shader(gl.FRAGMENT_SHADER,source);
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    gl.deleteShader(fragment);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const u={};
    for(const name of ['kind','count','t','N','sourceP','segA','segB','sourceC','endC','meanColor'])
      u[name]=gl.getUniformLocation(program,name);
    gl.useProgram(program);
    if(programs.size>=32){
      const oldest=programs.keys().next().value;
      gl.deleteProgram(programs.get(oldest).program);programs.delete(oldest);
    }
    programs.set(key,{program,u});
    return {program,u};
  }
  function draw(fields,range,stops,w,h,project){
    if(!gl)init();
    upload(stops);
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
    for(const field of fields){
      const {vertices,screen,solid,sources,colors,lines,uv,time}=field;
      const projected=screen?vertices:vertices.map(project);
      let data;
      if(field.edge){
        // VKF expands the stroke. Carry normalized distance along it in red.
        const [from,to]=projected;
        const packed=buildScreenSpaceSimplexVertices({primitives:[{kind:'edge',from,to,width:field.width,
          fromColor:[0,0,0,1],toColor:[1,0,0,1]}]});
        data=new Float32Array(packed.length/6*4);
        for(let i=0;i<packed.length;i+=6)
          data.set([2*packed[i]/w-1,1-2*packed[i+1]/h,packed[i+2],0],i/6*4);
      }else{
        data=new Float32Array(vertices.length*4);
        for(const [i,[x,y]] of projected.entries())
          data.set([2*x/w-1,1-2*y/h,...(uv?.[i]??[0,0])],4*i);
      }
      const {program,u}=programFor(field,range);
      gl.useProgram(program);
      gl.uniform1i(u.kind,lines?1:0);
      gl.uniform1i(u.count,sources?.length??1);
      gl.uniform1f(u.t,time??0);gl.uniform1f(u.N,1);
      if(solid){
        gl.uniform4fv(u.sourceC,solid);
        gl.uniform4fv(u.meanColor,solid);
      }
      if(sources){
        gl.uniform4fv(u.sourceC,colors.flat());
        if(field.endColors)gl.uniform4fv(u.endC,field.endColors.flat());
        else gl.uniform4fv(u.meanColor,colors[0].map((_,k)=>colors.reduce((sum,c)=>sum+c[k],0)/colors.length));
        gl.uniform2fv(lines?u.segA:u.sourceP,sources.flat());
        if(lines)gl.uniform2fv(u.segB,[...sources.slice(1),sources[0]].flat());
      }
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES,0,data.length/4);
    }
  }
  return {draw,close(){gl?.getExtension('WEBGL_lose_context')?.loseContext();}};
}
