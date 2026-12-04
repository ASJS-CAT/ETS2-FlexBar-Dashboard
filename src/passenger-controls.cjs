'use strict';
const {LAYOUT}=require('./layout.cjs');
const PASSENGER_TOUCH=Object.freeze({id:'passenger_controls',local:true,x:LAYOUT.controlsStart,w:LAYOUT.width-LAYOUT.controlsStart});
function passengerInfoAvailable(v,cfg){
  return v?.p?.connected===true&&v.p.values?.['job.bus.active']===1&&!v.p.paused&&
    (!v.connectionState||v.connectionState==='CONNECTED')&&
    !['offline','motion','alert','paused'].includes(v.page)&&!cfg.bindingMode&&!v.quick?.binding&&(v.section||0)===0;
}
function passengerView(v,session,now,cfg){
  const available=passengerInfoAvailable(v,cfg);
  if(!available&&v?.p?.values?.['job.bus.active']!==1)session.passengerControlsUntil=0;
  const held=session.touch?.down?.button;
  const holdingControl=held&&held.id!=='passenger_controls'&&held.x>=LAYOUT.controlsStart;
  return {...v,passengerInfoVisible:available&&!holdingControl&&now>=(session.passengerControlsUntil||0)};
}
module.exports={PASSENGER_TOUCH,passengerInfoAvailable,passengerView};
