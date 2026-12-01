import {cl,fr,h2,sm,vn} from './noise.js';
import {createLogoProjector,logoFacet} from './stash-logo.js';
import {deliveryLoopSeconds,deliveryMoment,downBeam,sceneExposure} from './delivery-beam.js';

const projectShip=createLogoProjector(.31);
const shipX=.058;
const streetY=.407;
let cachedCharge;

function chargeFrame(moment){
  if(cachedCharge?.time===moment.time)return cachedCharge;
  const power=moment.age<0 ? sm(-4.78,-.035,moment.age) : 0;
  const sparks=[];
  if(power>0){
    for(let index=0;index<13;index++){
      const seed=h2(index,71);
      const flight=fr(moment.time*(.29+.11*seed)+h2(index,24));
      const down=index<9;
      const distance=down ? .08+.067*seed : .036+.051*seed;
      const angle=h2(index,96)*2*Math.PI+flight*4.2;
      sparks.push({
        x:Math.sin(angle)*.014*(1-.62*flight),
        y:(down ? -1 : 1)*distance*(1-flight)**1.18,
        light:sm(0,.19,flight)*sm(1,.81,flight)*sm(.06,.68,power)
      });
    }
  }
  cachedCharge={time:moment.time,power,sparks};
  return cachedCharge;
}

function chargeLight(x,y,charge){
  const {power,sparks}=charge;
  if(power<=0||Math.abs(x)>.023||y<-.150||y>.099)return 0;
  const edge=sm(.023,.016,Math.abs(x));
  const throat=sm(-.150,-.109,y)*sm(.099,.054,y);
  const core=Math.exp(-(x*x*8600+y*y*790))*power**1.62;
  const halo=Math.exp(-Math.abs(x)*102)*power;
  let light=(1.10*core+.34*halo)*throat;
  for(const spark of sparks){
    const dx=x-spark.x,dy=y-spark.y;
    if(Math.abs(dx)>.0048||Math.abs(dy)>.015)continue;
    light+=.80*spark.light*sm(.0048,.0013,Math.abs(dx))*sm(.015,.003,Math.abs(dy));
  }
  return edge*light;
}

function distantSkyline(u,y){
  const lane=(u+.48)*33;
  const tower=Math.floor(lane);
  const depth=h2(tower,62);
  const top=.205-.157*depth;
  if(y<top||fr(lane)>.84||Math.abs(u-shipX)<.038)return -1;
  const lit=h2(tower,Math.floor(y*46))>.62&&fr(y*46)<.23;
  return .192+depth*.083+(lit ? .15 : 0);
}

function cityBlock(u,y){
  const axis=u-shipX;
  const lane=(axis+.660)*12.7;
  const building=Math.floor(lane);
  const x=fr(lane);
  const seed=h2(building,46);
  const variation=.42+.58*sm(.085,.46,Math.abs(axis));
  const top=.315-(.083+.258*seed)*variation;
  if(Math.abs(axis)<.061||x>.83||y<top)return -1;
  const facade=x<.58;
  const level=(y-top)*(34+7*seed);
  const column=x*(facade ? 7 : 11);
  const isLit=h2(Math.floor(level)+building*17,Math.floor(column)+61)>.39;
  const window=isLit&&fr(level)>.29&&fr(level)<.59&&fr(column)>.21&&fr(column)<.67;
  const rim=.10*sm(.015,0,y-top);
  const roofBox=x>.20&&x<.57&&y<top+.021;
  return (facade ? .16 : .085)+.055*seed+rim+(window ? .43 : 0)-(roofBox ? .12 : 0);
}

function city(u,y,phase){
  const glow=Math.exp(-((u-shipX)**2*10+(y-.25)**2*26));
  const clouds=vn(u*6+.24*Math.sin(phase),y*21+u*.7);
  const star=h2(Math.floor(u*198),Math.floor(y*112));
  let value=.034+.27*glow+.08*clouds+(star>.997&&y<.12 ? .20 : 0);

  const distant=distantSkyline(u,y);
  if(distant>=0)value=distant;
  const block=cityBlock(u,y);
  if(block>=0)return block;

  if(y>.285){
    const depth=y-.275;
    const roads=Math.exp(-Math.abs(u-shipX)*(.7+depth*16)*19);
    const lights=sm(.86,1,fr(depth*48+.19*Math.sin(phase)));
    value=.092+.125*glow+.16*roads+.145*roads*lights;
  }
  return value;
}

function capsule(x,y){
  const top=streetY-.057;
  const outline=Math.max(Math.abs(x)/.024,Math.abs(y-(top+.038))/.038);
  if(outline>=1)return -1;
  const upper=y<top+.021+Math.abs(x)*.32;
  const window=Math.abs(x)<.013&&y>top+.030&&y<top+.049;
  return window ? .867 : upper ? .652 : .278+.16*sm(.022,.002,Math.abs(x));
}

export const stashCityBeam={
  name:'stash-city-beam',label:'Stash City Beam',cat:'stash',pal:16,
  loopSeconds:deliveryLoopSeconds,restartOnSelect:true,
  fn:(u,v,t,aspect=9/16)=>{
    const y=v/aspect;
    const moment=deliveryMoment(t);
    const hover=.012*Math.sin(moment.phase)+.006*Math.sin(moment.phase*2);
    const shipY=-.178+hover;
    const sourceY=shipY+.03;
    const charge=chargeFrame(moment);
    const x=u-shipX;
    const yCharge=y-sourceY;
    const xShip=x/(2.37*Math.min(1.08,.81+aspect*.34));
    const yShip=(y-shipY)/2.39;
    let gathering=0;
    if(Math.abs(xShip)<.136&&Math.abs(yShip)<.134){
      const pose=projectShip(.078+.050*Math.sin(moment.phase));
      const hull=logoFacet(xShip,yShip,pose);
      if(hull>=0){
        const rib=sm(.89,1,fr((yShip+.7*xShip*xShip)*114));
        const windows=h2(Math.floor(xShip*207),Math.floor(yShip*128))>.80;
        const deck=windows ? .145*rib : .021*rib;
        const spill=moment.afterglow*.43*Math.exp(-Math.abs(u-shipX)*27);
        const reflected=charge.power*.36*Math.exp(-Math.max(0,Math.abs(x)-.010)*82-Math.abs(yCharge)*15);
        return cl(sceneExposure(.084+.77*hull+deck+spill+reflected,moment));
      }
      if(charge.power>0&&Math.abs(x)<.023&&yCharge>-.150&&yCharge<.099
          &&logoFacet(-.015,yShip,pose)>=0&&logoFacet(.015,yShip,pose)>=0){
        gathering=chargeLight(x,yCharge,charge);
      }
    }

    const strike=downBeam(u,y,shipX,sourceY,streetY,moment,.016);
    const flashLight=moment.afterglow*.30*Math.exp(-Math.abs(u-shipX)*9)*sm(.055,.35,y);
    let value=city(u,y,moment.phase);
    if(moment.delivery>0){
      const cargo=capsule(u-shipX,y);
      if(cargo>=0)value+=(cargo-value)*moment.delivery;
    }
    const radius=Math.hypot(u-shipX,(y-streetY)*3.8);
    const ring=moment.afterglow*.27*Math.exp(-Math.abs(radius-.22*moment.age)*100);
    return cl(sceneExposure(value+gathering+strike+flashLight+ring,moment));
  }
};
