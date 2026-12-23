import test from 'node:test';
import assert from 'node:assert/strict';
import {snapIndex} from '@vektor-flow/geometry/snap';
import {curve} from '@vektor-flow/geometry/contact';
import {faceFrame} from '@vektor-flow/geometry/coordinates';
import {addStop,moveStop,sampleMap} from '@vektor-flow/geometry/colormap';
import {brightness,changeBrightness} from '@vektor-flow/geometry/color-slice';
import {signedFieldSource,coordinateFieldSource} from '@vektor-flow/geometry/fields';
import {symbolicInput} from '@vektor-flow/geometry/symbolic';

test('snap to projected edge interiors, prefer endpoints and ignore the moving vertex',()=>{
  const base={points:{a:[0,0],b:[20,0,4],c:[10,0]},edges:{ab:['a','b']}};
  const scan=snapIndex(base,['c'],[],[],p=>p,2);
  function hits(c){
    const hits=[];
    scan({c},false,(_,target,hit)=>hits.push([target,hit]));
    return hits;
  }
  assert.deepEqual(hits([10,1]),[[[10,0,2],{key:'c',edge:'ab'}]]);
  assert.deepEqual(hits([1,1]),[[[0,0],{key:'c',vertex:'a'}]]);
  assert.deepEqual(hits([10,3]),[]);
});
test('disconnected curve segments do not create a turn',()=>{
  assert.equal(curve([[[0,0],[1,1]],[[2,2],[3,3]]]).turns.length,0);
});
test('local coordinates follow the translated face center',()=>{
  const frame=faceFrame({points:{a:[0,0],b:[8,0],c:[8,4]},faces:{f:['a','b','c']},frames:{f:{offset:[.25,0]}}},'f');
  assert.deepEqual(frame.center,[6,2]);
  assert.deepEqual(frame.local(frame.center),[.5,.5]);
});
test('stop interpolation and brightness preserve alpha',()=>{
  const stops=[{at:0,color:[0,0,0,0]},{at:1,color:[1,1,1,1]}];
  moveStop(stops,addStop(stops),.25);
  const c=sampleMap(stops,.25);
  assert.deepEqual(c,[.5,.5,.5,.5]);
  const changed=changeBrightness(c,.75);
  assert.equal(brightness(changed),.75);
  assert.equal(changed[3],.5);
});
test('field source respects capacity and rejects invalid dimensions',()=>{
  assert.match(signedFieldSource('r','Clamp',48),/sourceC\[48\]/);
  assert.throws(()=>signedFieldSource('r','Clamp',0),RangeError);
  assert.throws(()=>coordinateFieldSource([],'Clamp'),RangeError);
});
test('time does not change the dimension of a parametric curve',()=>{
  const compiler={compileScopedProgram:()=>({result:{variables:['u','t'],diagnostics:[]},value:{program:{ast:{kind:'variable',name:'u'}}}})};
  assert.equal(symbolicInput('u+t',compiler,{},2).kind,'scalar-curve');
});
