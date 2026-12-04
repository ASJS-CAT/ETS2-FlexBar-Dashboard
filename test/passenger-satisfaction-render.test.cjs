'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {settings,Dashboard}=require('../src/model.cjs');
const {render}=require('../src/render.cjs');
const {displayTranslator}=require('../src/i18n.cjs');
const {PALETTES}=require('../src/themes.cjs');
const {drive}=require('./fixtures.cjs');
const pixels=(canvas,x,y,w,h)=>Buffer.from(canvas.getContext('2d').getImageData(x,y,w,h).data);
const scorePixels=canvas=>pixels(canvas,1464,20,152,29);
const trendPixels=canvas=>pixels(canvas,1644,20,152,29);
const longitudinalPixels=canvas=>pixels(canvas,1824,20,152,29);
const lateralPixels=canvas=>pixels(canvas,2004,20,152,29);
function view(cfg,value=.986,trend='UP',longitudinal=.12,lateral=-.04){
  const p=drive();Object.assign(p.values,{'job.bus.active':1,'job.bus.destination.stop':'Berlin'});
  return {...new Dashboard().view(p,0,0,cfg),page:'drive',panel:'route',section:0,panelElapsedMs:0,
    passengerInfoVisible:true,passengerSatisfaction:{value,trend},gForce:{current:.31,peak:.82,longitudinal,lateral}};
}
function countColor(bytes,hex){
  const rgb=hex.slice(1).match(/../g).map(n=>parseInt(n,16));let count=0;
  for(let i=0;i<bytes.length;i+=4)if(rgb.every((n,j)=>bytes[i+j]===n))count++;
  return count;
}

test('right passenger view keeps valid zero and full scale distinct from unavailable in every theme and font',()=>{
  for(const theme of ['rally','el_mint','el_amber'])for(const textStyle of ['standard','airport_led'])for(const dashboardLanguage of ['en','zh']){
    const cfg=settings({theme,textStyle,dashboardLanguage});
    const unknown=render(view(cfg,null,'UNKNOWN',null,null),cfg,0),zero=render(view(cfg,0,'STEADY',0,0),cfg,0),full=render(view(cfg,1,'STEADY',1,1),cfg,0);
    assert.notDeepEqual(scorePixels(zero),scorePixels(unknown));assert.notDeepEqual(scorePixels(zero),scorePixels(full));
    for(const crop of [longitudinalPixels,lateralPixels]){
      assert.notDeepEqual(crop(zero),crop(unknown));assert.notDeepEqual(crop(zero),crop(full));
    }
    for(const invalid of [-.1,1.1,NaN,Infinity,undefined]){
      const state=view(cfg,null,'UP');state.passengerSatisfaction.value=invalid;
      const result=render(state,cfg,0);
      assert.deepEqual(scorePixels(result),scorePixels(unknown),'invalid score is unavailable, not zero');
      assert.deepEqual(trendPixels(result),trendPixels(unknown),'invalid score cannot show a fabricated direction');
    }
    for(const [axis,crop,otherCrop] of [['longitudinal',longitudinalPixels,lateralPixels],['lateral',lateralPixels,longitudinalPixels]]){
      const valid=render(view(cfg),cfg,0);
      for(const invalid of [null,NaN,Infinity,-Infinity,undefined]){
        const state=view(cfg);state.gForce[axis]=invalid;
        const result=render(state,cfg,0);
        assert.deepEqual(crop(result),crop(unknown),'invalid axis is unavailable, not zero');
        assert.deepEqual(otherCrop(result),otherCrop(valid),'one missing axis does not discard the other');
        assert.deepEqual(scorePixels(result),scorePixels(valid));assert.deepEqual(trendPixels(result),trendPixels(valid));
      }
      const negative=view(cfg);negative.gForce[axis]=-1;
      assert.notDeepEqual(crop(render(negative,cfg,0)),crop(unknown),'negative acceleration is valid');
    }
  }
});

test('numeric LED readouts preserve precision, percent and G units inside their columns',()=>{
  const cfg=settings({textStyle:'airport_led',dashboardLanguage:'en'});
  const a=render(view(cfg,.986,'STEADY',.12,-.12),cfg,0),sameRounded=render(view(cfg,.9861,'STEADY',.121,-.121),cfg,0),changed=render(view(cfg,.987,'STEADY',.13,-.13),cfg,0);
  assert.deepEqual(scorePixels(a),scorePixels(sameRounded));assert.notDeepEqual(scorePixels(a),scorePixels(changed));
  for(const crop of [longitudinalPixels,lateralPixels]){
    assert.deepEqual(crop(a),crop(sameRounded));assert.notDeepEqual(crop(a),crop(changed));
  }
  const color=PALETTES.rally.white;
  assert.ok(countColor(pixels(a,1464+4*18,23,15,21),color)>0,'98.6% includes its fifth-cell percent glyph');
  for(const x of [1824,2004])assert.ok(countColor(pixels(a,x+6*18,23,15,21),color)>0,'signed two-decimal G readout includes its seventh-cell G glyph');
  const full=render(view(cfg,1,'STEADY',1.23,-1.23),cfg,0);
  assert.ok(countColor(pixels(full,1464+5*18,23,15,21),color)>0,'100.0% remains complete');
  assert.equal(countColor(pixels(full,1464+6*18,20,44,29),color),0,'no extra fabricated score digits');
  for(const x of [1464,1644,1824,2004]){
    assert.equal(countColor(pixels(full,x+152,20,14,29),color),0,'readouts stay inside their 152 px content area');
  }
});

test('signed axis readouts distinguish direction and do not show a sign for rounded zero',()=>{
  for(const textStyle of ['standard','airport_led']){
    const cfg=settings({textStyle,dashboardLanguage:'en'});
    const positive=render(view(cfg,.8,'STEADY',.12,.12),cfg,0),negative=render(view(cfg,.8,'STEADY',-.12,-.12),cfg,0);
    const zero=render(view(cfg,.8,'STEADY',0,0),cfg,0);
    for(const crop of [longitudinalPixels,lateralPixels])assert.notDeepEqual(crop(positive),crop(negative),'direction remains visible');
    for(const nearZero of [-0,-.001,.001]){
      const rounded=render(view(cfg,.8,'STEADY',nearZero,nearZero),cfg,0);
      assert.deepEqual(longitudinalPixels(rounded),longitudinalPixels(zero));
      assert.deepEqual(lateralPixels(rounded),lateralPixels(zero));
    }
    if(textStyle==='airport_led')for(const x of [1824,2004]){
      assert.ok(countColor(pixels(zero,x+5*18,23,15,21),PALETTES.rally.white)>0,'unsigned 0.00 G ends in its sixth cell');
      assert.equal(countColor(pixels(zero,x+6*18,23,15,21),PALETTES.rally.white),0,'zero has no extra sign column');
    }
  }
});

test('trend uses font-independent green up chevrons, red down chevrons, a muted steady line or unavailable',()=>{
  for(const theme of ['rally','el_mint','el_amber'])for(const textStyle of ['standard','airport_led']){
    const cfg=settings({theme,textStyle,dashboardLanguage:'en'}),frames={};
    for(const trend of ['UP','DOWN','STEADY','UNKNOWN'])frames[trend]=render(view(cfg,.842,trend),cfg,0);
    assert.ok(countColor(trendPixels(frames.UP),PALETTES.rally.green)>0,'up remains green on amber theme');
    assert.ok(countColor(trendPixels(frames.DOWN),PALETTES.rally.red)>0,'down is red, never amber');
    assert.ok(countColor(trendPixels(frames.STEADY),PALETTES[theme].muted)>0);
    for(const [trend,color,flip] of [['UP',PALETTES.rally.green,1],['DOWN',PALETTES.rally.red,-1]]){
      const lit=render(view(cfg,.842,trend),cfg,600);
      for(const cy of [25,34,43]){
        assert.ok(countColor(pixels(lit,1660,cy-2*flip,26,1),color)<countColor(pixels(lit,1660,cy+2*flip,26,1),color),'each chevron has a pointed tip in the indicated direction');
        assert.equal(countColor(pixels(lit,1672,cy+3*flip,2,1),color),0,'each chevron leaves an open center instead of a vertical stem');
      }
    }
    for(const trend of ['DOWN','STEADY','UNKNOWN']){
      assert.notDeepEqual(trendPixels(frames.UP),trendPixels(frames[trend]));
      assert.deepEqual(scorePixels(frames.UP),scorePixels(frames[trend]));
      assert.deepEqual(longitudinalPixels(frames.UP),longitudinalPixels(frames[trend]));assert.deepEqual(lateralPixels(frames.UP),lateralPixels(frames[trend]));
    }
    const otherCfg={...cfg,textStyle:textStyle==='standard'?'airport_led':'standard'};
    assert.deepEqual(trendPixels(frames.UP),trendPixels(render(view(otherCfg,.842,'UP'),otherCfg,0)),'arrow is geometric, not a text glyph');
  }
});

test('three chevrons light cumulatively in trend direction every 300 ms and loop after 900 ms',()=>{
  for(const theme of ['rally','el_mint','el_amber'])for(const trend of ['UP','DOWN']){
    const cfg=settings({theme,textStyle:'airport_led',dashboardLanguage:'en'}),v=view(cfg,.842,trend);
    const frames=[0,300,600,900].map(now=>render(v,cfg,now));
    const color=trend==='UP'?PALETTES.rally.green:PALETTES.rally.red;
    const bands=trend==='UP'?[22,31,40]:[20,29,38];
    const expected=trend==='UP'?[[false,false,true],[false,true,true],[true,true,true]]:[[true,false,false],[true,true,false],[true,true,true]];
    for(let phase=0;phase<3;phase++){
      for(let row=0;row<3;row++){
        const band=pixels(frames[phase],1660,bands[row],26,9);
        assert.equal(countColor(band,color)>0,expected[phase][row],`${trend} phase ${phase}: row ${row} lights in order`);
        assert.notDeepEqual(band,pixels(frames[phase],1700,bands[row],26,9),'unlit chevrons remain faintly visible');
      }
      assert.deepEqual(scorePixels(frames[phase]),scorePixels(frames[0]));
      assert.deepEqual(longitudinalPixels(frames[phase]),longitudinalPixels(frames[0]));
      assert.deepEqual(lateralPixels(frames[phase]),lateralPixels(frames[0]));
      const standard={...cfg,textStyle:'standard'};
      assert.deepEqual(trendPixels(frames[phase]),trendPixels(render(view(standard,.842,trend),standard,phase*300)),'animation geometry is identical across fonts');
    }
    assert.notDeepEqual(trendPixels(frames[0]),trendPixels(frames[1]));
    assert.notDeepEqual(trendPixels(frames[1]),trendPixels(frames[2]));
    assert.deepEqual(trendPixels(frames[0]),trendPixels(frames[3]),'cycle returns to its first lit chevron');
    for(const state of ['STEADY','UNKNOWN']){
      const stable=view(cfg,.842,state);
      assert.deepEqual(trendPixels(render(stable,cfg,0)),trendPixels(render(stable,cfg,600)),'steady and unavailable states do not animate');
    }
  }
});

test('passenger information stays in the right controls region and original buttons restore exactly',()=>{
  for(const theme of ['rally','el_mint','el_amber'])for(const textStyle of ['standard','airport_led']){
    const cfg=settings({theme,textStyle}),v=view(cfg),shown=render(v,cfg,0);
    const restored=render({...v,passengerInfoVisible:false},cfg,0),legacy={...v};delete legacy.passengerInfoVisible;
    assert.deepEqual(restored.toBuffer('image/png'),render(legacy,cfg,0).toBuffer('image/png'));
    assert.deepEqual(pixels(shown,0,0,1450,60),pixels(restored,0,0,1450,60),'central carousel and speed/gear are untouched');
    assert.notDeepEqual(pixels(shown,1450,0,720,60),pixels(restored,1450,0,720,60));
    for(const x of [1630,1810,1990])assert.equal(countColor(pixels(shown,x,10,1,38),PALETTES[theme].line),38,'four fields use evenly spaced separators');
    assert.equal(shown.width,2170);assert.equal(shown.height,60);
  }
});

test('explicit stale passenger flag cannot cover offline, motion, alerts, binding, paused or freight views',()=>{
  const cfg=settings();
  const cases=[
    v=>{v.page='offline';},v=>{v.page='motion';},v=>{v.page='alert';v.alerts=[{text:'LOW AIR',critical:true}];},
    v=>{v.page='paused';},v=>{v.p.paused=true;},v=>{v.quick={...v.quick,binding:true};},
    v=>{v.connectionState='STALE';},v=>{v.p.connected=false;},v=>{v.section=1;},v=>{v.p.values['job.bus.active']=0;}
  ];
  for(const mutate of cases){const v=view(cfg);mutate(v);
    assert.deepEqual(render(v,cfg,0).toBuffer('image/png'),render({...v,passengerInfoVisible:false},cfg,0).toBuffer('image/png'));
  }
  const v=view(cfg),bindingCfg={...cfg,bindingMode:true};
  assert.deepEqual(render(v,bindingCfg,0).toBuffer('image/png'),render({...v,passengerInfoVisible:false},bindingCfg,0).toBuffer('image/png'));
});

test('axis G display consumes independent model values without using current, peak or inventing a satisfaction trend',()=>{
  const cfg=settings({textStyle:'airport_led'}),v=view(cfg,.93,'UP',.37,-.24),before=render(v,cfg,0);
  Object.assign(v.p.values,{'truck.local.acceleration.x':99,'truck.local.acceleration.y':88,'truck.local.acceleration.z':77});
  Object.assign(v.gForce,{current:9,peak:10});
  const after=render(v,cfg,0);
  assert.deepEqual(longitudinalPixels(before),longitudinalPixels(after));assert.deepEqual(lateralPixels(before),lateralPixels(after));assert.deepEqual(trendPixels(before),trendPixels(after));
  v.gForce.longitudinal=-.37;
  const changedLongitudinal=render(v,cfg,0);
  assert.notDeepEqual(longitudinalPixels(after),longitudinalPixels(changedLongitudinal));
  assert.deepEqual(lateralPixels(after),lateralPixels(changedLongitudinal));assert.deepEqual(trendPixels(after),trendPixels(changedLongitudinal));
  v.gForce.lateral=.24;
  const changedLateral=render(v,cfg,0);
  assert.notDeepEqual(lateralPixels(changedLongitudinal),lateralPixels(changedLateral));
  assert.deepEqual(longitudinalPixels(changedLongitudinal),longitudinalPixels(changedLateral));assert.deepEqual(trendPixels(changedLongitudinal),trendPixels(changedLateral));
});

test('passenger labels include the touch hint without replacing existing axle DOWN translation',()=>{
  const zh=displayTranslator('zh');assert.equal(zh('SATISFACTION'),'满意度');assert.equal(zh('TREND'),'趋势');
  assert.equal(zh('LONGITUDINAL G'),'前后 G');assert.equal(zh('LATERAL G'),'左右 G');
  assert.equal(zh('TAP FOR CONTROLS / G: +FORWARD/RIGHT, -REAR/LEFT'),'轻点显示按钮 / G：正值向前/右，负值向后/左');
  assert.equal(zh('TAP FOR CONTROLS'),'轻点显示按钮');assert.equal(zh('DOWN'),'已落下');
});
