'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {PassengerSatisfaction}=require('../src/passenger-satisfaction.cjs');
const {Dashboard,settings}=require('../src/model.cjs');
const {RallySession}=require('../src/rally-session.cjs');
const {drive}=require('./fixtures.cjs');
function packet(value=.8,seq=1,stage=0){
  const p=drive();p.seq=seq;p.sessionId='bus-session';
  Object.assign(p.values,{'job.bus.active':1,'job.bus.stage.count':3,'job.bus.stage.current':stage,
    'job.bus.source.stop':'Origin','job.bus.destination.stop':'Hamburg','bus_job.average_satisfaction':value});return p;
}
test('passenger satisfaction distinguishes zero from missing, invalid and inactive data',()=>{
  const trend=new PassengerSatisfaction();
  assert.deepEqual(trend.update(packet(0),0),{value:0,trend:'STEADY'});
  assert.equal(trend.update(packet(1,2),50).value,1);
  for(const value of [undefined,null,NaN,Infinity,-.1,1.1,'0.8']){
    const p=packet();p.values['bus_job.average_satisfaction']=value;
    assert.deepEqual(trend.update(p,100),{value:null,trend:'UNKNOWN'});
  }
  const inactive=packet();inactive.values['job.bus.active']=0;
  assert.deepEqual(trend.update(inactive,150),{value:null,trend:'UNKNOWN'});
  assert.deepEqual(trend.update(null,200),{value:null,trend:'UNKNOWN'});
});
test('rises, falls and a stable period produce display trends rather than score events',()=>{
  const trend=new PassengerSatisfaction();trend.update(packet(.8),0);
  assert.equal(trend.update(packet(.82,2),50).trend,'UP');
  assert.equal(trend.update(packet(.79,3),100).trend,'DOWN');
  for(let n=1;n<=11;n++){
    const state=trend.update(packet(.79,n+3),100+n*500);
    assert.equal(state.trend,n<10?'DOWN':'STEADY');
    assert.deepEqual(Object.keys(state).sort(),['trend','value']);
  }
});
test('small changes accumulate but floating-point jitter and repeated frames do not trigger warnings',()=>{
  const trend=new PassengerSatisfaction();trend.update(packet(.8),0);
  assert.equal(trend.update(packet(.80000005,2),50).trend,'STEADY');
  assert.equal(trend.update(packet(.8006,3),100).trend,'STEADY');
  assert.equal(trend.update(packet(.8012,4),150).trend,'UP');
  assert.equal(trend.update(packet(.7,4),180).trend,'UP','same sequence is not a new observation');
});
test('station/session changes, read failures and time discontinuities rebase instead of reporting gains',()=>{
  for(const change of ['stage','session','missing','paused','gap','clock','seq']){
    const trend=new PassengerSatisfaction();trend.update(packet(.8),0);trend.update(packet(.82,2),50);
    const next=packet(.2,3);let now=100;
    if(change==='stage')next.values['job.bus.stage.current']=1;
    if(change==='session')next.sessionId='new-session';
    if(change==='missing')trend.update(packet(null,3),75);
    if(change==='paused'){const p=packet(.4,3);p.paused=true;assert.equal(trend.update(p,75).trend,'UNKNOWN');}
    if(change==='gap')now=2000;
    if(change==='clock')next.values['game.time']=1;
    if(change==='seq')next.seq=1;
    assert.deepEqual(trend.update(next,now),{value:.2,trend:'STEADY'},change);
  }
});
test('passenger satisfaction is available without adding another central carousel page',()=>{
  const cfg=settings({cycleSeconds:3,cyclePanels:['route']}),d=new Dashboard(),p=packet();
  assert.deepEqual([0,3000,6000,9000].map(now=>d.view(p,now,now,cfg).panel),['route','bus_stops','route','bus_stops']);
  assert.equal(d.lastRendered.passengerSatisfaction.value,.8);
  d.select('job',10000,cfg);assert.equal(d.view(p,10000,10000,cfg).panel,'job_overview');
  d.auto();p.values['job.bus.active']=0;
  assert.equal(d.view(p,12000,12000,cfg).panel,'route');
  assert.deepEqual(d.lastRendered.passengerSatisfaction,{value:null,trend:'UNKNOWN'});
});
test('real rally lifecycle hides stale data and resumes with a fresh trend baseline',()=>{
  const cfg=settings(),r=new RallySession();r.accept(packet(.8),0,cfg);r.accept(packet(.82,2),50,cfg);
  assert.equal(r.view(cfg).passengerSatisfaction.trend,'UP');
  r.advance(1700,cfg);assert.deepEqual(r.view(cfg).passengerSatisfaction,{value:null,trend:'UNKNOWN'});
  r.accept(packet(.3,3),1750,cfg);assert.equal(r.view(cfg).passengerSatisfaction.trend,'STEADY');
  const paused=packet(.5,4);paused.paused=true;r.accept(paused,1800,cfg);
  assert.deepEqual(r.view(cfg).passengerSatisfaction,{value:null,trend:'UNKNOWN'});
  r.accept(packet(.9,5),2000,cfg);assert.equal(r.view(cfg).passengerSatisfaction.trend,'STEADY');
});
test('freight and no-job modes never show bus pages, including stale bus values and settings',()=>{
  const cfg=settings({cycleSeconds:3,cyclePanels:['fuel','bus_stops','route','bus_satisfaction','systems']});
  assert.deepEqual(cfg.cyclePanels,['fuel','route','systems']);
  for(const flag of [undefined,0,false,'1']){
    const p=packet(.9);p.values['job.bus.active']=flag;p.values['job.bus.stops.complete']=1;
    p.values['job.bus.stop.0']='Stale station';
    const d=new Dashboard(),expected=new Dashboard();
    for(let now=0;now<60000;now+=3000){
      const actual=d.view(p,now,now,cfg),freight=expected.view(drive(),now,now,cfg);
      assert.equal(actual.panel,freight.panel);
      assert.deepEqual(actual.passengerSatisfaction,{value:null,trend:'UNKNOWN'});
    }
  }
  const d=new Dashboard(),p=packet();d.view(p,12000,12000,cfg);
  delete p.values['job.bus.active'];delete p.values['job.destination.city'];
  for(let now=15000;now<60000;now+=3000)assert.ok(!d.view(p,now,now,cfg).panel.startsWith('bus_'));
});
