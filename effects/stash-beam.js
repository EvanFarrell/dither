import {fr,sm} from './noise.js';
import {deliveryStrikeAt} from './delivery-beam.js';
import {stashCityBeam} from './stash-city-beam.js';
import {stashPorchDrop} from './stash-porch-drop.js';
import {stashSlabDrop} from './stash-slab-drop.js';
import {stashDockDrop} from './stash-dock-drop.js';

const loopSeconds=13;
const cityStrikeAt=6;

// Ordered from the last cut back to the opening. The first cut matches
// the light of the city shot to the porch while both beams are visible.
const shots=[
  {start:9.14,source:deliveryStrikeAt-.39,scene:stashDockDrop},
  {start:7.52,source:deliveryStrikeAt-.31,scene:stashSlabDrop},
  {start:6.14,source:deliveryStrikeAt+.018,scene:stashPorchDrop},
  {start:0,source:deliveryStrikeAt-cityStrikeAt,scene:stashCityBeam}
];
let cached;

function beamFrame(t){
  if(cached?.t===t)return cached;
  const time=fr(t/loopSeconds)*loopSeconds;
  const shot=shots.find(({start})=>time>=start);
  // Stretch the buildup only. The fired beam and the cut keep their timing.
  const sourceTime=time<cityStrikeAt
    ? time*deliveryStrikeAt/cityStrikeAt
    : shot.source+time-shot.start;
  cached={t,scene:shot.scene,sourceTime,fade:sm(loopSeconds,loopSeconds-.72,time)};
  return cached;
}

export const stashBeam={
  name:'stash-beam',label:'Stash Beam',cat:'stash',pal:16,loopSeconds,restartOnSelect:true,exportStart:0,
  aliases:shots.map(({scene})=>scene.name),
  fn:(u,v,t,aspect)=>{
    const frame=beamFrame(t);
    const value=frame.scene.fn(u,v,frame.sourceTime,aspect);
    return .013+(value-.013)*frame.fade;
  }
};
