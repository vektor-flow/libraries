// Keep the closed unit interval intact, especially opaque alpha and pure RGB.
export function rangeGlsl(value,range,vector=false,one='equal('+value+',vec4(1.))'){
  if(range==='Mirror')return '(1.-abs(mod('+value+',2.)-1.))';
  if(range==='Cycle')return vector
    ? 'mix(fract('+value+'),vec4(1.),'+one+')'
    : '(('+value+')==1. ? 1. : fract('+value+'))';
  return 'clamp('+value+',0.,1.)';
}


// Generate the final shader directly. Signed deviations preserve constant
// colors and return the mean when all influences vanish together.
const header=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform float t,n,N;
uniform sampler2D cmap;
`;
export function signedFieldSource(expression,range,size=32){
  if(!Number.isSafeInteger(size)||size<1)throw RangeError('Invalid field capacity');
  const result=rangeGlsl('meanColor+c/max(total,1e-6)',range,true);
  function blend(name,delta){
    return `vec4 ${name}(vec2 q){
      vec4 c=vec4(0.); float total=0.;
      for(int i=0;i<${size};i++){
        if(i>=count)break;
        ${delta}
        float r=length(d);
        float w=evaluate(d.x,d.y,r,r==0.?0.:atan(d.y,d.x));
        c+=(sourceC[i]-meanColor)*w; total+=abs(w);
      }
      return ${result};
    }`;
  }
  return header+`
    uniform int count,kind;
    uniform vec4 meanColor,sourceC[${size}];
    uniform vec2 sourceP[${size}],segA[${size}],segB[${size}];
    float evaluate(float x,float y,float r,float phi){return float(${expression});}
    ${blend('points','vec2 d=q-sourceP[i];')}
    ${blend('edges','vec2 d=segB[i]-segA[i]; float h=clamp(dot(q-segA[i],d)/max(dot(d,d),1e-12),0.,1.); d=q-(segA[i]+h*d);')}
    void main(){outColor=kind==0?points(uv):edges(uv);}`;
}

export function coordinateFieldSource(channels,range){
  if(!channels?.length||channels.length>4)throw RangeError('Expected scalar, RGB or RGBA channels');
  const [red,green,blue,alpha='1.0']=channels;
  const output=channels.length>=3
    ? `vec4 c=vec4(${red},${green},${blue},${alpha});outColor=${rangeGlsl('c',range,true)};`
    : `outColor=texture(cmap,vec2(${rangeGlsl(red,range)},.5));`+
      (green===undefined?'':`outColor.a=${rangeGlsl(green,range)};`);
  return header+`void main(){
    float x=uv.x,y=uv.y,r=length(uv),phi=r==0.?0.:atan(y,x);
    ${output}
  }`;
}
