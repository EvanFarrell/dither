import {cl,fr,sm} from './noise.js';

const loopSeconds=36;
const tau=2*Math.PI;
const eyeHeight=.74;
const wallHeight=23;
const vaultRise=9.6;
const hallHalfWidth=35;
const innerPierX=10.25;
const outerPierX=24.9;
const pierRadiusX=2.62;
const pierRadiusZ=3.32;
const innerStart=17.3;
const outerStart=25.5;
const pierPitch=25.4;
const farPlane=225;
const portNormalX=-.82;
const portNormalZ=-Math.sqrt(1-portNormalX*portNormalX);
const armHeight=1.12;
const chassisPivot=.44;
const stations=[
  [-1,innerPierX,innerStart,.52,true,[2.15,8.55]],
  [1,outerPierX,outerStart,.15,false,[3.4,12.5]],
  [-1,outerPierX,outerStart,.62,true,[armHeight]]
].map(([side,pierX,pierZ,offset,loads,ports])=>({
  side,
  portX:side*(pierX+pierRadiusX*portNormalX),
  z:pierZ+pierRadiusZ*portNormalZ-.16,
  offset,loads,ports,climbing:ports.length>1
}));
let cachedRobots;

function serviceRobots(t,cycle){
  if(cachedRobots?.t===t)return cachedRobots.robots;
  const robots=stations.map(({side,portX,z,offset,loads,ports,climbing})=>{
    const route=fr(cycle+offset)*ports.length;
    const stop=Math.floor(route);
    const step=fr(route);
    const portHeight=ports[stop];
    const previous=ports[(stop+ports.length-1)%ports.length];
    const heightDelta=portHeight-previous;
    const height=previous+heightDelta*sm(.065,.357,step)-armHeight;
    // Turn before starting the climb and level the chassis before opening the hatch.
    const turn=sm(.012,.064,step)*sm(.410,.358,step);
    const angle=Math.sign(heightDelta)*Math.PI/2*turn;
    const dock=sm(0,.33,step)*sm(1,.933,step);
    const distance=climbing ? .97 : 1.26+2.14*(1-dock);
    const door=sm(.412,.452,step)*sm(.931,.835,step);
    const first=step<.65;
    const handoff=first ? .548 : .736;
    const reach=first
      ? sm(.455,handoff,step)*sm(.639,handoff,step)
      : sm(.651,handoff,step)*sm(.824,handoff,step);
    // One stroke changes the slot state and the next reverses the exchange.
    const loading=first ? loads : !loads;
    const inSlot=loading===(step>=handoff);
    const cargoReach=inSlot ? 1 : reach;
    const arm=.50+reach*(distance-.50);
    const cargo=.50+cargoReach*(distance-.50);
    return {
      side,x:portX-side*distance,z,height,portX,ports,portHeight,door,arm,cargo,
      inSlot,climbing,distance,cos:Math.cos(angle),sin:Math.sin(angle)
    };
  });
  robots.sort((a,b)=>a.z-b.z);
  cachedRobots={t,robots};
  return robots;
}

function chassisSurface(dx,y,{arm,cargo,inSlot}){
  if(y<.035||y>armHeight+.15)return -1;
  if(!inSlot&&Math.abs(dx-cargo)<.144&&Math.abs(y-armHeight)<.093)return .985;
  if(dx>.03&&dx<arm&&Math.abs(y-armHeight)<.061)return .69;
  if(Math.abs(dx-.18)<.072&&y>.65&&y<armHeight)return .62;
  if(Math.abs(dx)<.66&&y<.235){
    const tread=sm(.17,.045,Math.abs(fr((dx+.7)*5)-.5));
    return .16+.21*tread;
  }
  const body=.57-.14*sm(.53,.77,y);
  if(Math.abs(dx)<body&&y>.214&&y<.78){
    const eye=Math.abs(dx-.23)<.125&&Math.abs(y-.613)<.063;
    return eye ? .997 : .57+.19*sm(.24,.75,y);
  }
  return -1;
}

function robotSurface(rayX,rayY,limit,robots){
  for(const robot of robots){
    const {side,x,z,height,arm,cargo,climbing,distance,cos,sin}=robot;
    if(z>=limit)continue;
    const across=(rayX*z-x)*side;
    if(across<-.86||across>Math.max(.86,arm,cargo+.15,climbing ? distance : 0))continue;
    const up=eyeHeight+rayY*z-height-chassisPivot;
    const dx=across*cos+up*sin;
    const y=chassisPivot+up*cos-across*sin;
    const body=chassisSurface(dx,y,robot);
    if(body>=0)return body;
    if(climbing&&across>.31&&across<distance&&Math.abs(up)<.061)return .53;
  }
  return -1;
}

function haze(value,depth){
  return .317+(value-.317)*Math.exp(-depth*.015);
}

function serviceHatch(value,nx,nz,height,depth,rayX,robots){
  const across=Math.abs(nx-portNormalX)/.123;
  if(nz>=0||across>=1)return value;
  const robot=robots.find(candidate=>
    Math.abs(candidate.portX-rayX*depth)<.35&&Math.abs(candidate.z+.16-depth)<.78);
  if(!robot)return value;

  for(const portHeight of robot.ports){
    const dy=Math.abs(height-portHeight);
    if(dy>=.25)continue;
    const openness=portHeight===robot.portHeight ? robot.door : 0;
    const edge=sm(.83,.98,Math.max(across,dy/.25));
    const gap=.19*openness;
    if(dy<gap&&across<.81){
      const cartridge=robot.inSlot&&dy<.084&&across<.54;
      return cartridge ? .91 : .092+.19*sm(.51,.79,across);
    }
    const shutterLip=.13*openness*sm(.033,0,Math.abs(dy-gap));
    return value-.073*edge-.022+shutterLip;
  }
  return value;
}

function pierSurface(nx,nz,height,depth,rayX,robots){
  const key=cl(-.64*nx-.33*nz);
  const reflected=cl(-.35*nx+.58*nz);
  const baseShadow=.14*Math.exp(-height*.57);
  const upperLight=.12*sm(9,29,height);
  const channelDepth=sm(.20,.04,Math.abs(nx+.56))*sm(-.23,-.69,nz);
  const channelLength=sm(.8,3.2,height)*sm(28.0,25.6,height);
  const channel=.145*channelDepth*channelLength;
  const lip=.11*sm(.13,.035,Math.abs(nx+.71))*sm(-.26,-.63,nz)*channelLength;
  const stone=.319+.29*key+.097*reflected+upperLight-baseShadow-channel+lip;
  return haze(serviceHatch(stone,nx,nz,height,depth,rayX,robots),depth);
}

// Each line of piers is ordered by depth. Its horizontal bounds let rays
// down the middle aisle skip the line altogether.
function tracePierLine(direction,limit,pierX,start){
  if(direction*limit<pierX-pierRadiusX)return Infinity;
  const entry=(pierX-pierRadiusX)/direction;
  const exit=(pierX+pierRadiusX)/direction;
  const initial=Math.max(0,Math.ceil((entry-start-pierRadiusZ)/pierPitch));
  const dx=direction/pierRadiusX;
  const dz=1/pierRadiusZ;
  const x=pierX/pierRadiusX;
  const invLength=1/(dx*dx+dz*dz);

  for(let index=initial; ;index++){
    const center=start+index*pierPitch;
    if(center-pierRadiusZ>=Math.min(limit,exit))return Infinity;
    const z=center/pierRadiusZ;
    const closest=(dx*x+dz*z)*invLength;
    const nx=closest*dx-x,nz=closest*dz-z;
    const chord=1-nx*nx-nz*nz;
    if(chord<=0)continue;
    const depth=closest-Math.sqrt(chord*invLength);
    return depth<limit ? depth : Infinity;
  }
}

function tracePiers(direction,limit){
  const inner=tracePierLine(direction,limit,innerPierX,innerStart);
  const outer=tracePierLine(direction,Math.min(limit,inner),outerPierX,outerStart);
  return Math.min(inner,outer);
}

function shadePier(rayX,rayY,depth,robots){
  const direction=Math.abs(rayX);
  const isOuter=depth*direction>(innerPierX+outerPierX)*.5;
  const pierX=isOuter ? outerPierX : innerPierX;
  const start=isOuter ? outerStart : innerStart;
  const center=start+Math.round((depth-start)/pierPitch)*pierPitch;
  const nx=(depth*direction-pierX)/pierRadiusX;
  const nz=(depth-center)/pierRadiusZ;
  return pierSurface(nx,nz,eyeHeight+rayY*depth,depth,rayX,robots);
}

function pierShadow(x,z,pierX,start){
  const section=(z-start)/pierPitch;
  const rowDistance=(section-Math.round(section))*pierPitch;
  const distance=Math.hypot((x-pierX)/pierRadiusX,rowDistance/pierRadiusZ);
  return .13*Math.exp(-Math.max(0,distance-1)*2.35);
}

function floor(x,z,phase,robots){
  const across=Math.abs(x);
  const spill=Math.exp(-x*x*.019);
  const section=fr((z-innerStart)/pierPitch+.5);
  const seam=.039*Math.exp(-Math.min(section,1-section)*45)*sm(95,10,z);
  const shadow=pierShadow(across,z,innerPierX,innerStart)+pierShadow(across,z,outerPierX,outerStart);
  let robotShadow=0;
  for(const robot of robots){
    if(robot.climbing||Math.abs(z-robot.z)>.85||Math.abs(x-robot.x)>1.0)continue;
    robotShadow+=.18*sm(1,0,Math.hypot(x-robot.x,(z-robot.z)*1.2));
  }
  const sideAisle=.065*Math.exp(-((across-17.5)**2*.11));
  const nearGlow=.045*sm(12,2,z)*(.61+.39*Math.cos(phase));
  return haze(.144+spill*(.125+nearGlow)+sideAisle-seam-shadow-robotShadow,z);
}

function roof(x,z){
  const across=Math.abs(x);
  const section=fr((z-innerStart+5.8)/pierPitch);
  const joint=sm(.108,.033,Math.min(section,1-section));
  const skylight=sm(5.2,4.78,across);
  const vaultWash=.23*Math.exp(-x*x*.0072);
  const crossbeam=sm(.060,.113,section)*sm(.94,.887,section);
  return haze(.173+vaultWash-.098*joint+skylight*(.094+.34*crossbeam),z*.66);
}

function hallWall(height,z){
  const wash=Math.exp(-(((height-15)/8)**2));
  return haze(.132+.16*wash,z);
}

function skylightHaze(rayX,rayY,limit){
  const near=34;
  if(limit<=near)return 0;
  const thickness=Math.min(12,limit-near);
  const center=near+thickness*.5;
  const height=eyeHeight+rayY*center;
  const across=rayX*center;
  const width=7.8-height*.083;
  return thickness/12*.096*sm(width,width*.36,Math.abs(across))*sm(.3,9,height);
}

export const deepStorage={
  name:'deep-storage',label:'Deep Storage',cat:'stash',pal:16,loopSeconds,
  fn:(u,v,t)=>{
    const cycle=fr(t/loopSeconds);
    const phase=cycle*tau;
    const rayX=u*2.44+.052;
    const rayY=.186-v*2.23;
    const across=rayX/hallHalfWidth;
    const gap=wallHeight+vaultRise-eyeHeight;
    // Solve against the parabolic barrel vault rather than a flat lid.
    const roofDepth=2*gap/(rayY+Math.sqrt(rayY*rayY+4*vaultRise*across*across*gap));
    const floorDepth=rayY<0 ? -eyeHeight/rayY : Infinity;
    const wallDepth=hallHalfWidth/Math.abs(rayX);
    const limit=Math.min(farPlane,roofDepth,floorDepth,wallDepth);
    const direction=Math.abs(rayX);
    const pier=tracePiers(direction,limit);
    const robots=serviceRobots(t,cycle);
    const robot=robotSurface(rayX,rayY,Math.min(pier,limit),robots);
    if(robot>=0)return robot;
    if(pier<limit)return cl(shadePier(rayX,rayY,pier,robots));
    const lightShaft=skylightHaze(rayX,rayY,limit);
    if(limit===wallDepth)return hallWall(eyeHeight+rayY*wallDepth,wallDepth)+lightShaft;
    if(limit===floorDepth)return cl(floor(rayX*floorDepth,floorDepth,phase,robots)+lightShaft);
    if(limit===roofDepth)return roof(rayX*roofDepth,roofDepth)+lightShaft;

    const light=Math.exp(-(((u+.024)*16)**2+(v-.084)**2*390));
    return .321+.245*light+lightShaft;
  }
};
