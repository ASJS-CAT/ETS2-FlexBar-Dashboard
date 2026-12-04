'use strict';
// 使用正式 renderer 和示例遥测生成文档配图，不读取游戏或设备。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const {Dashboard,settings,busStops}=require('../src/model.cjs');
const {passengerView}=require('../src/passenger-controls.cjs');
const {render}=require('../src/render.cjs');
const {FONT_FAMILY}=require('../src/fonts.cjs');
const {drive}=require('../test/fixtures.cjs');

function sample({theme='rally',led=false,showControls=false,elapsed=0,down=false}={}){
  const cfg=settings({theme,dashboardLanguage:'en',ledScope:led?'info':null,ledScrollMode:'loop_left'});
  const packet=drive(),d=new Dashboard();
  Object.assign(packet.values,{
    'truck.displayed.gear':6,'truck.engine.rpm':1280,'truck.effective.throttle':.42,
    'job.bus.active':1,'job.bus.stage.count':3,'job.bus.stage.current':0,
    'job.bus.source.stop':'Kiel','job.bus.destination.stop':'Hamburg',
    'job.bus.stops.complete':1,'job.bus.stop.0':'Hamburg','job.bus.stop.1':'Berlin','job.bus.stop.2':'Dresden',
    'job.bus.planned.distance.km':740,'bus_job.average_satisfaction':down?.991:.981,
    'truck.local.acceleration.linear.x':-.08*9.80665,'truck.local.acceleration.linear.y':0,
    'truck.local.acceleration.linear.z':-.12*9.80665
  });
  d.view(packet,0,0,cfg);
  packet.seq++;packet.values['bus_job.average_satisfaction']=.986;
  const now=600,base={...d.view(packet,now,now,cfg),panel:'bus_stops',panelElapsedMs:0,busStopsElapsedMs:elapsed};
  const view=passengerView(base,{passengerControlsUntil:showControls?now+cfg.cycleSeconds*1000:0},now,cfg);
  assert.equal(busStops(packet).names.length,3);
  assert.equal(view.passengerInfoVisible,!showControls);
  assert.equal(view.passengerSatisfaction.trend,down?'DOWN':'UP');
  assert.ok(Math.abs(view.gForce.longitudinal-.12)<1e-12);
  const canvas=render(view,cfg,now);
  assert.equal(canvas.width,2170);assert.equal(canvas.height,60);
  return canvas;
}

const images=[sample(),sample({theme:'el_mint',led:true,elapsed:5000,down:true}),sample({theme:'el_amber',showControls:true})];
const canvas=createCanvas(2250,830),ctx=canvas.getContext('2d');
ctx.fillStyle='#10181f';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingEnabled=false;
function text(s,x,y,size=24,color='#aabdc8',bold=false){ctx.font=`${bold?'bold ':''}${size}px ${FONT_FAMILY}`;ctx.fillStyle=color;ctx.fillText(s,x,y);}
text('ETS2 FlexBar Dashboard · 客运 / Coaches',40,60,38,'#edf4f7',true);
text('多站路线 · 满意度趋势 · 前后 / 左右 G  |  示例数据 / Sample data',40,102,25);
const captions=[
  'RALLY · 站点列表滚动显示，旁边保留实时导航剩余距离与线路总里程',
  'MINT · 点阵 LED，站名继续滚动；满意度下降时显示红色箭头',
  'AMBER · 轻点右侧切回快捷按钮，停止操作一个轮询周期后返回客运信息'
];
images.forEach((image,index)=>{const y=164+index*132;text(captions[index],40,y,24,'#dce6ec');ctx.drawImage(image,40,y+16);});
text('客运信息 / Passenger information',40,580,28,'#edf4f7',true);
ctx.drawImage(images[0],1450,0,720,60,40,605,1440,120);
text('绿色向上 / 红色向下',1540,635,26,'#edf4f7',true);
text('三箭头依次点亮，显示近期变化',1540,678,24);
text('G：正值向前 / 右，负值向后 / 左',1540,719,24);
text('上方：2170 × 60 完整盘面  ·  下方：右侧区域放大 2 倍',40,785,22);
const output=path.resolve(__dirname,'../docs/assets/passenger-dashboard.png');
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,canvas.toBuffer('image/png'));
console.log(output);
