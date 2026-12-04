'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {decode,settings,Dashboard,busStops}=require('../src/model.cjs');
const {TelemetryState}=require('../src/quick-controls.cjs');
const {render}=require('../src/render.cjs');
const {drive}=require('./fixtures.cjs');
const {createCanvas}=require('@napi-rs/canvas');
const {FONT_FAMILY}=require('../src/fonts.cjs');
const decoded=p=>decode(Buffer.from(JSON.stringify(p)));
const pixels=(canvas,x=875,y=20,w=170,h=35)=>Buffer.from(canvas.getContext('2d').getImageData(x,y,w,h).data);
function view(p,cfg){return {...new Dashboard().view(p,0,0,cfg),page:'drive',panel:'route',panelElapsedMs:0};}
function passenger(){
  const p=drive();Object.assign(p.values,{'job.bus.active':1,'job.bus.stage.count':3,'job.bus.stage.current':0,
    'job.bus.source.stop':'Kiel Bus Station','job.bus.destination.stop':'Hamburg Central Bus Station'});return p;
}

test('bus station names have a bounded UTF-8 contract independent of freight fields',()=>{
  const p=passenger();p.values['job.bus.destination.stop']='站'.repeat(85);
  assert.equal(decoded(p).values['job.bus.destination.stop'],p.values['job.bus.destination.stop']);
  p.values['job.bus.destination.stop']='站'.repeat(86);
  assert.equal(decoded(p).values['job.bus.destination.stop'],undefined);
  p.values['job.bus.destination.stop']='X'.repeat(256);
  assert.equal(decoded(p).values['job.bus.destination.stop'].length,256);
  p.values['job.destination.city']='X'.repeat(97);p.values['arbitrary.text']='not allowed';
  assert.equal(decoded(p).values['job.destination.city'],undefined);
  assert.equal(decoded(p).values['arbitrary.text'],undefined);
});

test('current bus stops use the existing route and job layouts in every theme and text style',()=>{
  for(const theme of ['rally','el_mint','el_amber'])for(const textStyle of ['standard','airport_led']){
    const cfg=settings({theme,textStyle,dashboardLanguage:'en'}),p=passenger(),freight=drive();
    freight.values['job.source.city']=p.values['job.bus.source.stop'];
    freight.values['job.destination.city']=p.values['job.bus.destination.stop'];
    // 残留货运城市及别名不参与客运站名轮换。
    p.values['job.destination.city.alternate']='Old freight destination';
    for(const panel of ['route','job_overview'])for(const now of [0,9000]){
      const actual=render({...view(decoded(p),cfg),panel},cfg,now);
      const expected=render({...view(freight,cfg),panel},cfg,now);
      assert.deepEqual(actual.toBuffer('image/png'),expected.toBuffer('image/png'),`${theme}/${textStyle}/${panel}`);
    }
  }
});

test('stage changes replace the destination; missing bus stop never displays a stale freight city',()=>{
  const cfg=settings({textStyle:'airport_led'}),p=passenger();
  for(const name of ['Hamburg Central Bus Station','Berlin Central Bus Station',undefined]){
    p.values['job.bus.stage.current']++;
    if(name)p.values['job.bus.destination.stop']=name;else delete p.values['job.bus.destination.stop'];
    const expected=drive();if(name)expected.values['job.destination.city']=name;else delete expected.values['job.destination.city'];
    assert.deepEqual(pixels(render(view(decoded(p),cfg),cfg,0)),pixels(render(view(expected,cfg),cfg,0)));
  }
  p.values['job.bus.active']=0;
  assert.deepEqual(pixels(render(view(decoded(p),cfg),cfg,0)),pixels(render(view(drive(),cfg),cfg,0)));
});

test('long bus stops retain the existing bounded scrolling for LED and non-Latin fallback',()=>{
  const cfg=settings({textStyle:'airport_led',ledScrollMode:'loop_left'});
  for(const name of ['HAMBURG INTERNATIONAL CENTRAL BUS STATION TERMINAL TWO','汉堡国际长途客运总站第二候车大厅']){
    const p=passenger();p.values['job.bus.destination.stop']=name;
    p.values['truck.navigation.distance']=1000;delete p.values['truck.navigation.time'];
    const v=view(decoded(p),cfg),a=render(v,cfg,0),b=render(v,cfg,2100);
    assert.notDeepEqual(pixels(a),pixels(b));
    assert.ok(pixels(a,0,0,875,60).equals(pixels(b,0,0,875,60)),'speed/gear/RPM remain unchanged');
    assert.ok(pixels(a,1045,0,1125,60).equals(pixels(b,1045,0,1125,60)),'station text stays inside its field');
  }
});

test('a passenger job remains available at a stop with no remaining navigation distance',()=>{
  const p=passenger();delete p.values['job.destination.city'];p.values['truck.navigation.distance']=0;
  assert.equal(new TelemetryState(decoded(p),0,0).job,true);
  p.values['job.bus.active']=0;
  assert.equal(new TelemetryState(decoded(p),0,0).job,false);
});

function routePacket(names=['Hamburg','Berlin','Dresden']){
  const p=passenger();Object.assign(p.values,{'job.bus.stops.complete':1,'job.bus.stage.count':names.length,'job.bus.planned.distance.km':740});
  names.forEach((name,index)=>p.values['job.bus.stop.'+index]=name);return p;
}
const stopPixels=canvas=>pixels(canvas,884,20,262,35);
const stopView=(p,cfg,elapsed=0)=>({...view(decoded(p),cfg),panel:'bus_stops',busStopsElapsedMs:elapsed});

test('complete stop lists are indexed, bounded and never presented partially',()=>{
  const p=routePacket();delete p.values['job.bus.stop.0'];p.values['job.bus.stop.0']='Hamburg';
  assert.deepEqual(busStops(decoded(p)).names,['Hamburg','Berlin','Dresden']);
  delete p.values['job.bus.stop.1'];
  assert.equal(busStops(decoded(p)).complete,false);assert.deepEqual(busStops(decoded(p)).names,[]);
  p.values['job.bus.stop.1']=' ';
  assert.equal(busStops(decoded(p)).complete,false);
  const many=routePacket(Array.from({length:64},(_,i)=>'STOP '+i));
  assert.equal(busStops(decoded(many)).names.length,64);
  many.values['job.bus.stop.64']='outside';many.values['job.bus.stop.01']='bad index';
  assert.equal(decoded(many).values['job.bus.stop.64'],undefined);assert.equal(decoded(many).values['job.bus.stop.01'],undefined);
  const oversized=decoded(routePacket(Array(17).fill('X'.repeat(256))));
  assert.equal(oversized.values['job.bus.stops.complete'],0);
  assert.equal(Object.keys(oversized.values).filter(k=>/^job\.bus\.stop\./.test(k)).length,0);
  assert.equal(busStops(oversized).complete,false);
  assert.equal(busStops(decoded(routePacket(['站'.repeat(86)]))).complete,false);
});

test('bus stops append only to the automatic carousel and freight rotation is restored',()=>{
  const cfg=settings({cycleSeconds:5}),d=new Dashboard(),p=routePacket();
  const panels=[];for(let now=0;now<40000;now+=5000)panels.push(d.view(p,now,now,cfg).panel);
  assert.deepEqual(panels,['fuel','route','systems_engine','bus_stops','fuel','route','systems_brake','bus_stops']);
  d.select('job',40000,cfg);
  assert.deepEqual([40000,45000,50000].map(now=>d.view(p,now,now,cfg).panel),['job_overview','job_timing','job_distance']);
  d.auto();p.values['job.bus.active']=0;
  const freight=new Dashboard();for(let now=55000;now<85000;now+=5000){
    assert.equal(d.view(p,now,now,cfg).panel,freight.view(drive(),now,now,cfg).panel);
    assert.notEqual(d.lastRendered.panel,'bus_stops');
  }
});

test('the first two short stops share one viewport and lists that fit remain still',()=>{
  for(const textStyle of ['standard','airport_led'])for(const names of [
    ['HAMBURG','BERLIN','DRESDEN'],['汉堡','柏林','德累斯顿']]){
    const cfg=settings({textStyle,ledScrollMode:'restart'}),prefix=names.slice(0,2).join('/');
    const actual=render(stopView(routePacket(names),cfg),cfg,0);
    // Include the following delimiter: its antialiased left edge can touch the final glyph advance.
    const expected=render(stopView(routePacket([prefix+'/']),cfg),cfg,0);
    const c=createCanvas(1,1).getContext('2d');c.font=`bold 21px ${FONT_FAMILY}`;
    const width=textStyle==='airport_led'&&names[0]==='HAMBURG'?249:Math.floor(c.measureText(prefix).width);
    assert.deepEqual(pixels(actual,884,20,width,35),pixels(expected,884,20,width,35),'two full names are visible together');
    const short=routePacket(names.slice(0,2));
    assert.deepEqual(stopPixels(render(stopView(short,cfg,0),cfg,0)),stopPixels(render(stopView(short,cfg,60000),cfg,0)),'fitting list does not move');
  }
});

test('the complete route tail enters the viewport and loops without a head pause in either font',()=>{
  for(const textStyle of ['standard','airport_led'])for(const names of [
    ['HAMBURG CENTRAL STATION','BERLIN CENTRAL STATION','DRESDEN'],['汉堡中央长途汽车站','柏林中央长途汽车站','德累斯顿']]){
    const cfg=settings({textStyle,ledScrollMode:'restart'}),p=routePacket(names),changed=routePacket([...names.slice(0,2),'XXXXX']);
    const prefix=names.slice(0,2).join('/')+'/',route=names.join('/'),led=textStyle==='airport_led'&&names[0].startsWith('HAMBURG');
    const c=createCanvas(1,1).getContext('2d');c.font=`bold 21px ${FONT_FAMILY}`;
    const tailTime=led?prefix.length*6*120:Math.ceil(c.measureText(prefix).width)*45;
    assert.deepEqual(stopPixels(render(stopView(p,cfg),cfg,0)),stopPixels(render(stopView(changed,cfg),cfg,0)),'tail begins beyond the viewport');
    assert.notDeepEqual(stopPixels(render(stopView(p,cfg,tailTime),cfg,0)),stopPixels(render(stopView(changed,cfg,tailTime),cfg,0)),'last stop eventually becomes visible');
    const head=stopPixels(render(stopView(p,cfg),cfg,0));
    assert.notDeepEqual(head,stopPixels(render(stopView(p,cfg,led?120:45),cfg,0)),'station loop ignores global restart pause');
    const period=led?(route.length*6+12)*120:(Math.ceil(c.measureText(route).width)+32)*45;
    assert.deepEqual(head,stopPixels(render(stopView(p,cfg,period),cfg,0)),'complete route loops back to its beginning');
  }
});

test('successive carousel visits continue the route strip instead of restarting it',()=>{
  const names=['HAMBURG','BERLIN','DRESDEN'];
  for(const textStyle of ['standard','airport_led']){
    const cfg=settings({cycleSeconds:3,cyclePanels:['fuel'],textStyle,ledScrollMode:'restart'}),p=routePacket(names),d=new Dashboard();
    const first=d.view(decoded(p),3000,3000,cfg);
    for(let visit=1;visit<5;visit++){
      const now=3000+visit*6000,v=d.view(decoded(p),now,now,cfg);
      assert.equal(v.panel,'bus_stops');assert.equal(v.panelElapsedMs,0);assert.equal(v.busStopsElapsedMs,visit*3000);
      const current=stopPixels(render(v,cfg,now));
      assert.deepEqual(current,stopPixels(render(stopView(p,cfg,visit*3000),cfg,0)));
      assert.notDeepEqual(current,stopPixels(render(first,cfg,3000)));
    }
  }
});

test('incomplete route lists display only the current stop, including unavailable without freight fallback',()=>{
  const cfg=settings({textStyle:'airport_led',dashboardLanguage:'zh'}),p=routePacket();p.values['job.bus.stops.complete']=0;
  const current=routePacket([p.values['job.bus.destination.stop']]);
  assert.deepEqual(stopPixels(render(stopView(p,cfg),cfg,0)),stopPixels(render(stopView(current,cfg),cfg,0)));
  const incomplete=render(stopView(p,cfg),cfg,0),complete=render(stopView(current,cfg),cfg,0);
  assert.notDeepEqual(pixels(incomplete,884,3,262,17),pixels(complete,884,3,262,17),'current/all stop labels differ');
  delete p.values['job.bus.destination.stop'];
  const missing=render(stopView(p,cfg),cfg,0);p.values['job.destination.city']='SHOULD NEVER APPEAR';
  assert.deepEqual(stopPixels(render(stopView(p,cfg),cfg,0)),stopPixels(missing));
});

test('joined station strips stay inside their own column in every theme and text style',()=>{
  for(const theme of ['rally','el_mint','el_amber'])for(const textStyle of ['standard','airport_led'])for(const name of [
    'HAMBURG INTERNATIONAL CENTRAL BUS STATION TERMINAL TWO','汉堡国际长途客运总站第二候车大厅东侧停车场']){
    const cfg=settings({theme,textStyle,ledScrollMode:'restart'}),p=routePacket([name,'BERLIN','DRESDEN']);
    const a=render(stopView(p,cfg,0),cfg,0),b=render(stopView(p,cfg,2100),cfg,0);
    assert.notDeepEqual(stopPixels(a),stopPixels(b),`${theme}/${textStyle}/${name}`);
    assert.deepEqual(pixels(a,0,0,875,60),pixels(b,0,0,875,60));
    assert.deepEqual(pixels(a,1155,0,1015,60),pixels(b,1155,0,1015,60),'distance/total/buttons untouched');
  }
});

test('route totals use only the bus job total while navigation remaining stays independent',()=>{
  const cfg=settings({textStyle:'airport_led'}),p=routePacket();
  p.values['job.planned.distance.km']=9999;
  const initial=render(stopView(p,cfg),cfg,0);
  p.values['job.planned.distance.km']=1;
  assert.deepEqual(initial.toBuffer('image/png'),render(stopView(p,cfg),cfg,0).toBuffer('image/png'));
  p.values['truck.navigation.distance']=1000;
  const moved=render(stopView(p,cfg),cfg,0);
  assert.notDeepEqual(pixels(initial,1155,20,145,35),pixels(moved,1155,20,145,35));
  assert.deepEqual(pixels(initial,1300,20,150,35),pixels(moved,1300,20,150,35));
  delete p.values['job.bus.planned.distance.km'];
  assert.equal(busStops(decoded(p)).plannedKm,null);
  const absent=render(stopView(p,cfg),cfg,0);
  assert.notDeepEqual(pixels(absent,1300,20,150,35),pixels(moved,1300,20,150,35));
  for(const invalid of [-1,1.5,0x100000000]){p.values['job.bus.planned.distance.km']=invalid;assert.equal(busStops(decoded(p)).plannedKm,null);}
});
