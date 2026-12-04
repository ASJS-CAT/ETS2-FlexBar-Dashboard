'use strict';
const UNKNOWN=Object.freeze({value:null,trend:'UNKNOWN'});
// 展示平均满意度的近期趋势，不是游戏单次加减分事件。
const MIN_CHANGE=0.001, TREND_MS=5000, MAX_GAP_MS=1500;
class PassengerSatisfaction {
  constructor(){this.reset();}
  reset(){this.key=null;this.anchor=null;this.seq=null;this.lastSampleAt=null;this.gameTime=null;this.direction='STEADY';this.until=0;}
  update(p,now){
    const v=p?.values,raw=v?.['bus_job.average_satisfaction'];
    // 仅接收归一化满意度；无值或异常范围不能夹成0%/100%。
    if(!p?.connected||v?.['job.bus.active']!==1||typeof raw!=='number'||!Number.isFinite(raw)||raw<0||raw>1){this.reset();return UNKNOWN;}
    if(p.paused){this.reset();return {value:raw,trend:'UNKNOWN'};}
    // 换站时上下客会改变平均值，重置比较基准，不能将乘客变化报为驾驶升降。
    const key=JSON.stringify([p.sessionId??p.processStarted??p.processId??null,v['job.bus.stage.count'],v['job.bus.stage.current'],v['job.bus.source.stop'],v['job.bus.destination.stop']]);
    const duplicate=Number.isFinite(p.seq)&&p.seq===this.seq;
    const gameTime=v['game.time'],rewound=Number.isFinite(gameTime)&&Number.isFinite(this.gameTime)&&gameTime<this.gameTime||Number.isFinite(p.seq)&&Number.isFinite(this.seq)&&p.seq<this.seq;
    if(this.key!==key||this.anchor===null||this.lastSampleAt===null||rewound||now<this.lastSampleAt||now-this.lastSampleAt>=MAX_GAP_MS){
      this.reset();this.key=key;this.anchor=raw;this.lastSampleAt=now;this.seq=p.seq;
    }else if(!duplicate){
      const delta=raw-this.anchor;
      if(Math.abs(delta)>=MIN_CHANGE){this.direction=delta>0?'UP':'DOWN';this.until=now+TREND_MS;this.anchor=raw;}
      this.lastSampleAt=now;this.seq=p.seq;
    }
    this.gameTime=Number.isFinite(gameTime)?gameTime:null;
    return {value:raw,trend:now<this.until?this.direction:'STEADY'};
  }
}
module.exports={PassengerSatisfaction,UNKNOWN};
