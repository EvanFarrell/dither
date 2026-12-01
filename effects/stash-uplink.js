import {cl,fbm,fr,h2,rdg,sm,vn} from './noise.js';
import {createLogoProjector,logoFacet} from './stash-logo.js';

const loopSeconds=68;
const ambientCycles=4;
const beamOn=2;
const pickupStart=beamOn+2;
const pickupSpan=20;
const ascentSeconds=36;
const TAU=2*Math.PI;
const shipX=.176;
const projectShip=createLogoProjector(.20);
const beamCenter=y=>shipX+.016*y;
const beamWidth=y=>.009+.037*sm(-.24,.43,y);
const bandCount=32;
const debrisBand=y=>cl(Math.floor((y+.5)*bandCount),0,bandCount-1);
const debris=Array.from({length:168},(_,index)=>{
  const seed=h2(index,51);
  const particle=index>=39;
  return {
    seed,particle,index,
    launch:pickupStart+fr((index+.5)*.618034)*pickupSpan,
    ground:.443+.018*(h2(index,72)-.5),
    orbitStart:h2(index,83),
    spread:particle ? .41+.56*h2(index,9) : .15+.80*h2(index,9),
    size:particle ? .0015+.0018*seed : .0026+.0030*seed
  };
});
const lastArrival=ascentSeconds+Math.max(...debris.map(piece=>piece.launch));
let cachedFrame;

function liftFrame(t,aspect){
  if(cachedFrame?.t===t&&cachedFrame.aspect===aspect)return cachedFrame;
  const time=fr(t/loopSeconds)*loopSeconds;
  const phase=fr(time/loopSeconds*ambientCycles)*TAU;
  const power=sm(beamOn,pickupStart+1,time)*sm(lastArrival+2.4,lastArrival,time);
  const settled=sm(0,2.25,time);
  const bands=Array.from({length:bandCount},()=>[]);
  for(const {seed,particle,index,launch,ground,orbitStart,spread,size} of debris){
    const elapsed=(time-launch)/ascentSeconds;
    // The same fragment rests, rises once, and stays gone for this cycle.
    if(elapsed>=1||(particle&&elapsed<=0))continue;
    const progress=Math.max(0,elapsed);
    const y=ground-progress*(.68+.08*seed);
    const orbit=TAU*(progress*(.58+.38*seed)+orbitStart);
    const x=beamCenter(y)+Math.cos(orbit)*beamWidth(y)*spread;
    const radius=size*(1.1-progress*.45);
    const angle=orbit+index;
    const fade=(particle ? sm(0,.10,progress) : settled)*sm(1,.87,progress);
    if(fade<=0)continue;
    const rock={x,y,radius,fade,seed,particle,cos:Math.cos(angle),sin:Math.sin(angle)};
    const extent=radius*1.6/aspect;
    for(let band=debrisBand(y-extent);band<=debrisBand(y+extent);band++)bands[band].push(rock);
  }
  cachedFrame={t,aspect,phase,power,bands,ship:projectShip(.13+.035*Math.sin(phase))};
  return cachedFrame;
}

function mountainLedge(u,y){
  // An irregular shoulder close to the camera drops away into the valley.
  const edge=.11+.84*(u+.44)+1.32*Math.max(0,u+.21)**2
    -.080*rdg(u*8.6-3,6.4)-.026*rdg(u*31+9,7.1);
  if(y<edge)return -1;
  const depth=y-edge;
  const slabs=rdg(u*12+y*13,y*21-u*6);
  const cracks=vn(u*39-y*15,y*42);
  const mica=rdg(u*71,y*52+u*12);
  const edgeLight=.24*Math.exp(-depth*28)*(.48+.52*slabs);
  return .032+.30*sm(.22,.86,slabs)+.10*cracks+.095*mica+edgeLight;
}

function landscape(u,y,phase,power){
  const valley=sm(.05,.52,Math.abs(u-shipX));
  const floor=.415+vn(u*7,5.51)*.032;
  const far=.355-.124*valley-.055*rdg(u*12+4,8.5);
  const middle=.395-.122*valley-.083*rdg(u*8.3-4,2.6);
  const haze=Math.exp(-((y-.33)**2*24+(u-shipX)**2*4));
  if(y>=floor){
    const gravel=rdg(u*51+y*11,y*68);
    const pool=Math.exp(-((u-beamCenter(y))**2*350+(y-.443)**2*810));
    return .081+.23*gravel+.28*power*pool;
  }
  const rock=rdg(u*34+y*43,y*39-u*5);
  if(y>=middle)return .115+.16*rock+.13*Math.exp(-(y-middle)*35);
  if(y>=far)return .23+.11*rock+.10*haze;

  const cloud=fbm(u*4.3+.30*Math.sin(phase),y*17+.3*u);
  const stars=h2(Math.floor(u*171),Math.floor(y*96))>.997 ? .20 : 0;
  return .039+.29*haze+.16*sm(.38,.79,cloud)+stars*sm(.27,.03,y);
}

function hull(x,y,facet,spill){
  const deck=(y+.055+1.1*x*x)*115;
  const window=x*222;
  const vents=h2(Math.floor(window),Math.floor(deck))>.62;
  const light=vents&&fr(window)<.48&&fr(deck)<.18;
  const stripe=fr(deck)<.095 ? .067 : 0;
  const belt=sm(-.035,.042,y);
  const plating=rdg(x*181+y*38,y*230);
  return .035+.65*facet+.072*plating+belt*(stripe+(light ? .32 : 0))+.43*spill;
}

function beamLight(across,y,phase,power){
  if(power<=0)return 0;
  const falloff=sm(.48,1.26,Math.abs(across));
  if(falloff>=1)return 0;
  const shaft=(1-falloff)*sm(.484,.426,y)*sm(-.32,-.20,y);
  const core=Math.exp(-across*across*10);
  const vapor=fbm(across*2.7,9*y+.34*Math.sin(phase));
  const ribbon=.47*Math.sin(y*15+phase);
  const filaments=Math.exp(-Math.abs(across-ribbon)*23)+Math.exp(-Math.abs(across+ribbon)*32);
  const wave=fr(y*9+.16*across*across+phase/TAU);
  const ring=sm(.65,.88,wave)*sm(1,.88,wave);
  const port=Math.exp(-((y+.16)**2*96));
  return power*shaft*(.092+.17*core+.10*vapor+.074*filaments+.097*ring+.34*core*port);
}

function lift(value,u,y,aspect,frame){
  const across=(u-beamCenter(y))/beamWidth(y);
  let intensity=value+beamLight(across,y,frame.phase,frame.power);
  if(Math.abs(across)>1.3)return intensity;
  for(const {x,y:rockY,radius,seed,cos,sin,fade,particle} of frame.bands[debrisBand(y)]){
    const dx=(u-x)/radius,dy=(y-rockY)*aspect/radius;
    if(Math.abs(dx)>1.6||Math.abs(dy)>1.6)continue;
    if(particle){
      const distance=Math.hypot(dx,dy);
      intensity+=fade*(.68+.41*seed)*sm(1.35,.14,distance);
      continue;
    }
    const rx=dx*cos-dy*sin,ry=dx*sin+dy*cos;
    // Uneven silhouettes and a narrow backlit rim make the fragments read as rocks.
    const edge=Math.max(Math.abs(rx)*.95,Math.abs(ry+.21*rx)*1.19,Math.abs(rx-.78*ry)*(.77+.16*seed));
    if(edge<1){
      const rim=sm(.73,1,edge)*sm(.74,-.53,dy);
      const shadow=.085+.16*vn(rx*2+seed*18,ry*2)+rim*.66;
      intensity+=(shadow-intensity)*fade;
    }else{
      intensity+=.13*fade*sm(1.24,1,edge);
    }
  }
  return intensity;
}

export const stashUplink={
  name:'stash-uplink',label:'Stash Uplink',cat:'stash',pal:16,loopSeconds,restartOnSelect:true,exportStart:0,
  fn:(u,v,t,aspect=9/16)=>{
    const y=v/aspect;
    const ledge=mountainLedge(u,y);
    if(ledge>=0)return cl(ledge);

    const frame=liftFrame(t,aspect);
    const scale=Math.min(1.32,aspect/(9/16));
    const xShip=(u-shipX)/(2.03*(.70+.30*scale));
    const yShip=(v+aspect*.137)/(1.61*scale);
    if(Math.abs(xShip)<.15&&Math.abs(yShip)<.143){
      const facet=logoFacet(xShip,yShip,frame.ship);
      if(facet>=0){
        const spill=frame.power*Math.exp(-Math.abs(u-beamCenter(y))*65)*sm(-.42,-.11,y);
        return cl(hull(xShip,yShip,facet,spill));
      }
    }
    return cl(lift(landscape(u,y,frame.phase,frame.power),u,y,aspect,frame));
  }
};
