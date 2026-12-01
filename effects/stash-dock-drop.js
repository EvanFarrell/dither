import {cl,fr,h2,sm,vn} from './noise.js';
import {deliveryLoopSeconds,deliveryMoment,downBeam,sceneExposure} from './delivery-beam.js';

const dockX=.026;
const landingY=.330;

function warehouse(x,y){
  const across=Math.abs(x);
  const horizon=.097;
  if(y<horizon){
    const upright=Math.abs(fr((x+.115)*4.3)-.5);
    const post=sm(.067,.028,upright);
    const crossbar=sm(.023,.008,Math.abs(y+.250+.076*across));
    const shadow=sm(.01,-.40,y);
    const bay=Math.abs(x)<.228&&y>-.213;
    const shutter=sm(.09,.012,fr((y+.212)*32));
    const shutterEdge=sm(.193,.222,across);
    const rail=Math.exp(-Math.abs(y+.222+across*.029)*110);
    const facing=.156+.104*post;
    const metal=bay ? .212+.078*shutter+.116*shutterEdge : facing;
    const lightBar=sm(.085,.050,across)*sm(.018,.003,Math.abs(y+.307));
    const spill=Math.exp(-(x*x*18+(y+.130)**2*16));
    return metal+.093*crossbar-.045*shadow+.21*rail+.58*lightBar+.092*spill;
  }

  const depth=y-horizon;
  const acrossFloor=x/(.20+1.64*depth);
  const tile=fr(.72/(.080+depth));
  const groove=.057*sm(.029,.002,Math.min(tile,1-tile));
  const lane=sm(.027,.010,Math.abs(Math.abs(acrossFloor)-.615));
  const nearLight=Math.exp(-(x*x*15+(y-.30)**2*12));
  const concrete=vn(acrossFloor*24,y*62);
  return .126+.079*concrete+.135*nearLight+.178*lane-groove;
}

function receivingBay(x,y){
  const across=Math.abs(x);
  if(y<.242||y>.415)return -1;
  const edge=.152+(y-.242)*.58;
  if(across>edge)return -1;

  const stripe=(across>edge-.022||y<.256||y>.400);
  if(stripe){
    const band=fr((x+y*.70)*45);
    return band>.43 ? .48 : .162;
  }
  if(y>.344&&y<.371&&across<.183){
    const socket=(across<.023||Math.abs(across-.112)<.027)&&y>.350&&y<.365;
    return socket ? .117 : .319+.059*sm(.371,.346,y);
  }
  if(y>.280&&y<.344&&across<.124+(y-.280)*.92){
    const gap=sm(.061,.003,fr(x*30+.52));
    const nearLip=sm(.328,.344,y);
    return .365-.114*gap+.10*nearLip;
  }
  return -1;
}

const boxes=[
  {x:-.088,base:.319,half:.048,height:.105,depth:.025,tone:.49},
  {x:.056,base:.330,half:.060,height:.112,depth:.029,tone:.46},
  {x:.070,base:.214,half:.039,height:.062,depth:.020,tone:.55},
  {x:-.030,base:.344,half:.040,height:.067,depth:.022,tone:.54}
];

function cargoBox(u,y,box){
  const x=u-box.x;
  if(x<-box.half||x>box.half+box.depth)return -1;
  const top=box.base-box.height;
  const v=y-.085*x;
  const rear=(top-v)/(box.depth*1.13);
  if(rear>=0&&rear<1&&Math.abs(x-box.depth*rear)<=box.half){
    const tape=Math.abs(x-box.depth*rear)<.009;
    return box.tone+.145+(tape ? .121 : 0);
  }
  if(x>box.half){
    const sideY=v+(x-box.half)*1.13;
    return sideY>=top&&sideY<box.base ? box.tone-.185 : -1;
  }
  if(v<top||v>box.base)return -1;

  const tape=Math.abs(x)<.007;
  const label=x>box.half*.24&&x<box.half*.73&&v>top+box.height*.32&&v<top+box.height*.53;
  const bottom=sm(.021,0,box.base-v);
  return box.tone+(tape ? .082 : 0)+(label ? .227 : 0)-bottom*.093;
}

function cargoStack(x,y){
  for(let index=boxes.length-1;index>=0;index--){
    const carton=cargoBox(x,y,boxes[index]);
    if(carton>=0)return carton;
  }
  return -1;
}

export const stashDockDrop={
  name:'stash-dock-drop',label:'Stash Dock Drop',cat:'stash',pal:16,
  loopSeconds:deliveryLoopSeconds,restartOnSelect:true,
  fn:(u,v,t,aspect=9/16)=>{
    const x=u-dockX,y=v/aspect;
    const moment=deliveryMoment(t);
    let value=warehouse(x,y);
    const pallet=receivingBay(x,y);
    if(pallet>=0)value=pallet;
    if(moment.delivery>0){
      const shadow=Math.exp(-(x*x*71+(y-.337)**2*2350));
      value-=.16*moment.delivery*shadow;
      const crate=cargoStack(x,y);
      if(crate>=0)value+=(crate-value)*moment.delivery;
    }

    const flash=downBeam(u,y,dockX,-.51,landingY,moment,.019);
    const bounce=moment.afterglow*.30*Math.exp(-(x*x*45+(y-.33)**2*19));
    const dust=h2(Math.floor(x*220),Math.floor(y*136));
    const motes=dust>.993&&y>.23
      ? .23*moment.afterglow*Math.exp(-Math.abs(x)*11)
      : 0;
    return cl(sceneExposure(value+flash+bounce+motes,moment));
  }
};
