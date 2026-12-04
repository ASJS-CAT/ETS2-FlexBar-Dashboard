'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {passengerInfoAvailable,passengerView}=require('../src/passenger-controls.cjs');
const {startRuntime,CID}=require('../src/runtime.cjs');
const {settings}=require('../src/model.cjs');
const {drive}=require('./fixtures.cjs');
const flush=()=>new Promise(r=>setImmediate(r));
function bus(seq=1){const p=drive();p.seq=seq;Object.assign(p.values,{
  'job.bus.active':1,'job.bus.stage.current':0,'job.bus.stage.count':3,
  'job.bus.source.stop':'Berlin','job.bus.destination.stop':'Hamburg',
  'bus_job.average_satisfaction':.8
});return p;}
function view(){return {p:bus(),page:'drive',section:0,connectionState:'CONNECTED',quick:{}};}

test('passenger right panel requires an active bus job and leaves protected views untouched',()=>{
  const cfg=settings();assert.equal(passengerInfoAvailable(view(),cfg),true);
  for(const flag of [undefined,0,false,'1']){
    const v=view();v.p.values['job.bus.active']=flag;
    assert.equal(passengerInfoAvailable(v,cfg),false,`inactive bus flag ${flag}`);
  }
  for(const page of ['offline','motion','alert','paused'])assert.equal(passengerInfoAvailable({...view(),page},cfg),false,page);
  for(const connectionState of ['STALE','PAUSED','DISCONNECTED'])assert.equal(passengerInfoAvailable({...view(),connectionState},cfg),false,connectionState);
  for(const section of [1,2])assert.equal(passengerInfoAvailable({...view(),section},cfg),false);
  assert.equal(passengerInfoAvailable({...view(),quick:{binding:true}},cfg),false);
  assert.equal(passengerInfoAvailable(view(),{...cfg,bindingMode:true}),false);
  const paused=view();paused.p.paused=true;assert.equal(passengerInfoAvailable(paused,cfg),false);
  const offline=view();offline.p.connected=false;assert.equal(passengerInfoAvailable(offline,cfg),false);
});

test('passenger view never replaces held controls and discards the timer when a bus job ends',()=>{
  const cfg=settings(),s={passengerControlsUntil:1000,touch:{down:{button:{id:'lights',x:1630}}}};
  assert.equal(passengerView(view(),s,2000,cfg).passengerInfoVisible,false);
  s.touch.down=null;assert.equal(passengerView(view(),s,2000,cfg).passengerInfoVisible,true);
  s.passengerControlsUntil=8000;
  const freight=view();delete freight.p.values['job.bus.active'];
  assert.equal(passengerView(freight,s,2000,cfg).passengerInfoVisible,false);
  assert.equal(s.passengerControlsUntil,0);
  assert.equal(passengerView(view(),s,2000,cfg).passengerInfoVisible,true);
});

async function harness(run){
  let now=0,seq=0;const handlers={},sent=[],socket=new EventEmitter();
  socket.bind=(_p,_h,cb)=>cb();socket.send=(b,_p,_h,cb)=>{sent.push(b.readUInt32LE(4));cb?.();};socket.close=()=>{};
  const plugin={on:(e,f)=>handlers[e]=f,getConfig:async()=>({quickControlsMode:'static',cycleSeconds:3}),directDraw:async()=>{}};
  const runtime=startRuntime(plugin,{error:e=>{throw Error(e);}},{clock:()=>now,socket,probeProcess:async()=>true});
  async function frame(at,active=true){
    now=at;const p=bus(++seq);if(!active)delete p.values['job.bus.active'];
    socket.emit('message',Buffer.from(JSON.stringify(p)),{address:'127.0.0.1',port:29763});
    runtime.tick();await flush();
  }
  function touch(at,state,x=1650,serialNumber='A'){now=at;handlers['device.touch']({serialNumber,state,x,y:20});}
  try{
    handlers['plugin.alive']({serialNumber:'A',keys:[{cid:CID,uid:1}]});await flush();
    await frame(100);await run({runtime,handlers,sent,frame,touch});
  }finally{runtime.stop();}
}

test('first tap restores buttons without SDK input; subsequent controls work, then return after one idle cycle',async()=>harness(async({runtime,sent,frame,touch})=>{
  const s=runtime.sessions.get('A');assert.equal(s.presented.view.passengerInfoVisible,true);
  touch(200,'down');touch(250,'up');await frame(300);
  assert.equal(s.presented.view.passengerInfoVisible,false);
  assert.ok(sent.every(mask=>mask===0),'dismissing the information panel must not press hidden LIGHT');
  const lights=s.view.quick.controls.find(b=>b.id==='lights'),x=lights.x+lights.w/2;
  touch(600,'down',x);touch(650,'up',x);await frame(700);
  assert.equal(sent.at(-1),1<<lights.bit,'restored vehicle button still sends its original bit');
  for(const at of [1200,2200,3200,3649])await frame(at);
  assert.equal(s.view.passengerInfoVisible,false);
  await frame(3750);assert.equal(s.presented.view.passengerInfoVisible,true);
  touch(3900,'down',x);touch(3950,'up',x);await frame(4000);
  assert.equal(sent.at(-1),0,'returning information panel again consumes the tap locally');
}));

test('right-side touches extend inactivity and a held control cannot disappear under the finger',async()=>harness(async({runtime,frame,touch})=>{
  const s=runtime.sessions.get('A');touch(200,'down');touch(250,'up');await frame(300);
  await frame(1200);await frame(2200);await frame(2800);
  touch(2900,'down');await frame(3000);
  for(const at of [4000,5000,6000,6100])await frame(at);
  assert.equal(s.presented.view.passengerInfoVisible,false,'hold remains visible beyond original timeout');
  touch(6150,'up');await frame(6200);
  for(const at of [7200,8200,9100])await frame(at);
  assert.equal(s.view.passengerInfoVisible,false,'idle timer starts again at release');
  await frame(9250);assert.equal(s.presented.view.passengerInfoVisible,true);
}));

test('an information-panel gesture cannot become a vehicle command after the rendered context changes',async()=>harness(async({runtime,sent,frame,touch})=>{
  const s=runtime.sessions.get('A');touch(200,'down');
  // 模拟手指未抬起时页面已换成按钮；松手仍只能完成原本的本地动作。
  s.passengerControlsUntil=4000;await frame(300);
  assert.equal(s.presented.view.passengerInfoVisible,false);
  touch(350,'up');await frame(400);assert.ok(sent.every(mask=>mask===0));
  for(const at of [1400,2400,3400,3500])await frame(at);
  assert.equal(s.presented.view.passengerInfoVisible,true);
  touch(3600,'down');await frame(3650,false);touch(3700,'up');await frame(3800,false);
  assert.ok(sent.every(mask=>mask===0),'ending the bus job mid-gesture never activates freight controls');
  assert.equal(s.passengerControlsUntil,0);
}));

test('button visibility is per FlexBar and freight mode clears residual passenger state',async()=>harness(async({runtime,handlers,frame,touch})=>{
  handlers['plugin.alive']({serialNumber:'B',keys:[{cid:CID,uid:2}]});await flush();await frame(200);
  touch(300,'down');touch(350,'up');await frame(400);
  assert.equal(runtime.sessions.get('A').view.passengerInfoVisible,false);
  assert.equal(runtime.sessions.get('B').view.passengerInfoVisible,true);
  await frame(500,false);
  for(const s of runtime.sessions.values()){
    assert.equal(s.view.passengerInfoVisible,false);assert.equal(s.passengerControlsUntil,0);
    assert.ok(s.view.quick.controls.some(b=>b.id==='lights'));
  }
}));
