import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSelectionController} from '../browser-ui/vf-selection-controller.mjs';
import {snapVertex,joinVertex} from '../browser-ui/vf-planar-edit.mjs';

test('selectable IDs share toggle, union, neighbours and components',()=>{
 const c=createSelectionController();
 const graph={a:['b'],b:['a','c'],c:['b','d'],d:['c'],e:[]};
 c.replace('s',Object.keys(graph).map(id=>({id,selectable:id!=='e',regions:()=>[],neighbours:()=>graph[id],hitTest:([x])=>id==='abcde'[x]})));
 assert.deepEqual(c.selectAt([0,0]),['a']);
 assert.deepEqual(c.selectAt([2,0],{shiftKey:true}),['a','c']);
 assert.deepEqual(c.selectAt([0,0],{ctrlKey:true}),['c']);
 assert.deepEqual(c.selectAt([0,0],{clicks:2}),['a','b']);
 assert.deepEqual(c.selectAt([0,0],{clicks:3}),['a','b','c','d']);
 c.clearSelection();
 assert.deepEqual(c.selectAll(),['a','b','c','d']);
 assert.deepEqual(c.selectId('e',{ctrlKey:true}),['a','b','c','d']);
 c.dispose();
});
test('screen distance, endpoint priority and shared topology',()=>{
 const g={points:{a:[0,0],b:[30,0],c:[15,30],p:[10,8]},edges:{ab:['a','b'],bc:['b','c'],ca:['c','a'],pc:['p','c']},faces:{f:['a','b','c']}};
 const snap=p=>snapVertex(g,p,{project:([x,y])=>[x*2,y*2],radius:6,exclude:['p']});
 assert.equal(snap([20,6.01]),null);
 assert.equal(snap([6,0]).vertex,'a');
 const s=snap([20,6]);assert.deepEqual(s.position,[10,0]);assert.equal(s.edge,'ab');
 joinVertex(g,'p',s,()=> 'pb');
 assert.deepEqual(g.faces.f,['a','p','b','c']);assert.deepEqual(g.edges.pb,['p','b']);
 joinVertex(g,'p',snap([3,0]),()=> 'never');
 assert.deepEqual(g.faces.f,['a','b','c']);assert.equal(g.points.p,undefined);
 assert.equal(Object.keys(g.edges).length,3);
});

test('inserting a vertex splits both orientations of a shared edge',()=>{
  const graph={
    points:{a:[0,0],b:[30,0],u:[15,30],v:[15,-30],p:[10,4]},
    edges:{ab:['a','b']},faces:{top:['a','b','u'],bottom:['a','v','b']}
  };
  const hit=snapVertex(graph,[10,4],{project:p=>p,radius:6,exclude:['p']});
  joinVertex(graph,'p',hit,()=> 'pb');
  assert.deepEqual(graph.points.p,[10,0]);
  assert.deepEqual(graph.faces,{top:['a','p','b','u'],bottom:['a','v','b','p']});
});

test('native selection binding handles Ctrl+A and Ctrl+click with disabled objects excluded',async()=>{
  const {bindSelectionInput}=await import('../browser-ui/vf-selection-controller.mjs');
  const controller=createSelectionController();
  const element=new EventTarget();
  controller.replace('drawing',['a','b','locked'].map(id=>({
    id,regions:()=>[],selectable:id!=='locked',hitTest:()=>id==='b'
  })));
  const close=bindSelectionInput(element,controller,{local:()=>[0,0]});
  const send=(type,props)=>element.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));
  assert.equal(send('keydown',{key:'a',ctrlKey:true}),false);
  assert.deepEqual(controller.selection(),['a','b']);
  const pointer={pointerId:1,button:0,ctrlKey:true};
  for(const name of ['pointerdown','pointerup','click'])send(name,pointer);
  assert.deepEqual(controller.selection(),['a']);
  close();controller.dispose();
});

test('all participants use the configurable snap ring without changing selection',()=>{
  const controller=createSelectionController({snapColor:'#ffc400'});
  const ids=['vertex','edge','face','other'];
  controller.replace('v',ids.map((id,i)=>({id,regions:()=>[{rings:[[[i*30,0],[i*30+6,0],[i*30,6]]]}]})));
  controller.selectId('vertex');
  controller.selectId('other',{shiftKey:true});
  const colors=[];
  const scene={selectionContour:(_scope,_id,_path,color)=>colors.push(color)};
  controller.render(scene,{snapIds:ids.slice(0,3)});
  assert.deepEqual(colors,['#00ffff','#ffc400','#ffc400','#ffc400']);
  colors.length=0;
  controller.render(scene);
  assert.deepEqual(colors,['#00ffff','#00ffff']);
  assert.deepEqual(controller.selection(),['vertex','other']);
});
test('a point snapped to a shared edge includes both incident faces in the same preview',async()=>{
  const {snapParticipants}=await import('../browser-ui/vf-planar-edit.mjs');
  const graph={edges:{ab:['a','b']},faces:{top:['a','b','c'],bottom:['a','d','b'],other:['a','u','v']}};
  assert.deepEqual(snapParticipants(graph,'moving',{edge:'ab'}),['moving','ab','top','bottom']);
  assert.deepEqual(snapParticipants(graph,'moving',{vertex:'b'}),['moving','b']);
  assert.deepEqual(snapParticipants(graph,'moving',null),[]);
});
