import {cl,fr,h2,sm,vn} from './noise.js';
import {deliveryLoopSeconds,deliveryMoment,downBeam,sceneExposure} from './delivery-beam.js';

const porchX=.108;
const porchY=.263;

function windowLight(x,y){
  const frame=Math.max(Math.abs(x),Math.abs(y));
  if(frame>1)return -1;
  if(frame>.86)return .28;
  if(Math.abs(x)<.069||Math.abs(y)<.062)return .39;
  return .66+.12*sm(.91,-.9,y)-.08*sm(-.13,-.78,x);
}

function house(u,y){
  const roofDepth=(-.371+(u+.026)*.75-y)/.17375;
  const frontRoofX=u-.145*roofDepth;
  if(roofDepth>0&&roofDepth<1&&frontRoofX>-.026&&frontRoofX<.279){
    const course=fr((frontRoofX+.026)*41);
    const ridge=.123*sm(.016,.001,frontRoofX+.026);
    return .259+.044*sm(.05,.21,course)+ridge;
  }

  const side=u>.216&&u<.374;
  const sideY=y+(u-.216)*.42;
  if(side&&sideY>-.140&&sideY<.229){
    const sideWindow=windowLight((u-.300)/.040,(sideY-.019)/.074);
    if(sideWindow>=0)return sideWindow*.73;
    return .183+.045*sm(.25,-.15,sideY)+.032*sm(.89,1,fr(sideY*54));
  }

  const roofLine=-.371+Math.abs(u+.026)*.75;
  if(u>-.337&&u<.279&&y>=roofLine&&y<-.140){
    const rim=sm(.025,0,y-roofLine);
    const shingles=sm(.03,.16,fr((y+u*.012)*68));
    const attic=Math.max(Math.abs(u+.026)/.018,Math.abs(y+.226)/.034);
    if(attic<1)return attic>.74 ? .352 : .51;
    return .269+.037*shingles+.17*rim;
  }

  if(u<-.288||u>.216||y<-.140||y>.234)return -1;
  const facade=.249+.097*sm(.18,-.10,y);
  const siding=.032*sm(.91,1,fr((y+.13)*54));
  const light=Math.exp(-((u-.037)**2*100+(y-.066)**2*37));
  let value=facade+siding+.10*light;
  const frontWindow=windowLight((u+.155)/.071,(y-.023)/.080);
  if(frontWindow>=0)value=frontWindow;

  if(Math.abs(u-porchX)<.068&&y>-.014){
    value=.088;
    if(Math.abs(u-porchX)<.048&&y>.019&&y<.229){
      value=.137+.065*sm(.229,.030,y);
      const knob=(u-porchX-.028)**2+((y-.147)*.62)**2;
      if(knob<.0028**2)value=.65;
    }
  }
  const awning=y+.32*Math.abs(u-.101);
  if(u>-.002&&u<.225&&awning>-.062&&y<-.004)value=.319+.13*sm(-.061,-.042,awning);
  if(y>=-.003&&(Math.abs(u-.006)<.005||Math.abs(u-.198)<.005))value=.397;
  if((u-.023)**2+(y-.038)**2*.4<.006**2)value=.90;
  return value;
}

function yard(u,y){
  const landscape=.207+.015*Math.sin(u*19)+.013*vn(u*15,7);
  const star=h2(Math.floor(u*199),Math.floor(y*116));
  const cloud=vn(u*6,y*16);
  if(y<landscape){
    const x=u<0 ? u+.418 : u-.454;
    const trunk=Math.abs(x+.023*(y-.18))<.010&&y>-.13;
    const crown=Math.hypot(x,(y+.12)*.49)<.111+.020*(vn(x*34,y*21)-.5);
    if(trunk||crown)return .075+.055*cloud;
    const dusk=Math.exp(-u*u*4.1-(y-.13)**2*18);
    return .040+.167*dusk+.061*cloud+(star>.996 ? .25 : 0);
  }

  const depth=y-landscape;
  const gravel=vn(u*49/(.42+depth),y*48);
  const walkX=porchX+.25*Math.max(0,y-.23);
  const path=Math.abs(u-walkX)<.061+.28*Math.max(0,y-.26);
  const glow=Math.exp(-((u-porchX)**2*95+(y-.244)**2*91));
  return .153+.102*gravel+(path ? .099 : 0)+glow*.073;
}

function porch(u,y){
  if(y<.225||y>.293||u<-.022-(y-.225)*.29||u>.225+(y-.225)*.29)return -1;
  const shadow=fr((y-.228)*46);
  return .255+.064*sm(.04,.39,shadow);
}

function parcel(u,y){
  const x=u-porchX;
  if(x<-.036||x>.041||y<.169||y>.257)return -1;
  const frontTop=.191+.16*x;
  if(y<frontTop&&y<.182-.31*x)return -1;
  if(y>frontTop+.065)return -1;
  const top=y<frontTop;
  const side=x>.024;
  const tape=Math.abs(x+.007)<.006;
  const label=x>-.031&&x<-.012&&y>.217&&y<.233;
  return (top ? .70 : side ? .329 : .54)+(tape ? .13 : 0)+(label ? .177 : 0);
}

export const stashPorchDrop={
  name:'stash-porch-drop',label:'Stash Porch Drop',cat:'stash',pal:16,
  loopSeconds:deliveryLoopSeconds,restartOnSelect:true,
  fn:(u,v,t,aspect=9/16)=>{
    const y=v/aspect;
    const moment=deliveryMoment(t);
    const building=house(u,y);
    let value=building>=0 ? building : yard(u,y);
    const step=porch(u,y);
    if(step>=0)value=step;

    const box=parcel(u,y);
    if(box>=0&&moment.delivery>0)value+=(box-value)*moment.delivery;
    const spill=moment.afterglow*.29*Math.exp(-((u-porchX)**2*43+(y-.18)**2*13));
    const beam=downBeam(u,y,porchX,-.51,porchY,moment,.014);
    return cl(sceneExposure(value+spill+beam,moment));
  }
};
