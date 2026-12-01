import {fr,sm} from './noise.js';

export const deliveryLoopSeconds=12;
export const deliveryStrikeAt=5.5;
let cached;

export function deliveryMoment(t){
  if(cached?.t===t)return cached;
  const time=fr(t/deliveryLoopSeconds)*deliveryLoopSeconds;
  const age=time-deliveryStrikeAt;
  const flash=age>=0 ? sm(.164,.047,age) : 0;
  const afterglow=age>=0 ? Math.exp(-age*4.8) : 0;
  const delivery=sm(.045,.20,age);
  const exposure=sm(0,.54,time)*sm(deliveryLoopSeconds,11.32,time);
  cached={t,time,age,flash,afterglow,delivery,exposure,phase:time/deliveryLoopSeconds*2*Math.PI};
  return cached;
}

// The entire beam switches on in the same frame. Only its light and haze decay.
export function downBeam(u,y,axis,top,target,moment,width=.011){
  if(moment.afterglow<.003||y<top||y>target+.028)return 0;
  const x=Math.abs(u-axis);
  const beam=sm(width,.34*width,x)*moment.flash;
  const halo=Math.exp(-x*46)*moment.afterglow;
  const contact=Math.exp(-(x*x*288+(y-target)**2*1250))*moment.afterglow;
  const cutoff=sm(target+.028,target-.005,y);
  return (.96*beam+.31*halo)*cutoff+.48*contact;
}

export function sceneExposure(value,moment){
  return .013+moment.exposure*value;
}
