import {cl,fbm,fr,h2,rdg,sm,vn} from './noise.js';
import {createLogoProjector,logoFacet} from './stash-logo.js';

const loopSeconds=18;
const projectShip=createLogoProjector(.46);
const shipX=.035;

function sky(u,y,phase){
  const horizonGlow=Math.exp(-((u+.19)**2*9+y*y*85));
  const highGlow=Math.exp(-((u+.08)**2*8+(y+.19)**2*23));
  const drift=.55*Math.sin(phase);
  const clouds=fbm(u*3.8+drift,y*39+8);
  const veils=sm(.37,.75,clouds)*Math.exp(-((y+.121)**2*62));
  const star=h2(Math.floor(u*188),Math.floor(y*188));
  const starlight=star>.996 ? (star-.996)*115*sm(-.040,-.24,y) : 0;
  return .041+.42*horizonGlow+.11*highGlow+.26*veils+starlight;
}

function mountains(u,y){
  // The valley opens at the center, with successive ridges fading into haze.
  const sides=sm(.045,.48,Math.abs(u+.025));
  const leftPeak=sm(.23,0,Math.abs(u+.37));
  const rightPeak=sm(.18,0,Math.abs(u-.43));
  const far=.017+sides*.080+rdg(u*14+4,5.7)*(.016+sides*.045);
  const middle=.008+leftPeak*.125+rightPeak*.104+rdg(u*17-7,3.2)*(.015+sides*.033);
  const near=-.025+sides*.084+rdg(u*12,7.3)*sides*.038;
  const rock=rdg(u*31+y*65,y*49-u*9);
  const ravines=sm(.35,.78,rock);
  if(y>-near)return .055+.165*ravines+.17*Math.exp(-(y+near)*83)*rock;
  if(y>-middle)return .17+.19*ravines+.13*Math.exp(-(y+middle)*73);
  if(y>-far)return .31+.14*rock+.12*Math.exp(-(y+far)*70);
  return -1;
}

function flats(u,y,phase){
  // Perspective squeezes sediment and reflections into thin lines at the horizon.
  const distance=Math.max(.005,y);
  const across=(u-.015)/(.12+distance*2.9);
  const depth=.72/(.072+distance);
  const ripples=fbm(across*5.6,depth*12+.32*Math.sin(phase));
  const waterWidth=.07+distance*1.69;
  const shore=waterWidth*(.79+.37*vn(depth*2,6.4));
  const bank=sm(shore-.018,shore+.027,Math.abs(u+.014+distance*.31));
  const reflection=Math.exp(-Math.abs(u-shipX)*10/(.33+distance*2));
  const water=.11+.18*ripples+.41*reflection*(.34+.66*ripples);
  const salt=rdg(across*7,depth*3.5);
  const stone=.074+.26*salt*sm(.38,0,distance);
  const haze=.13*Math.exp(-distance*35);
  const wetShore=.088*Math.exp(-Math.abs(shore-Math.abs(u+.014+distance*.31))*47);
  return water*(1-bank)+stone*bank+haze+wetShore;
}

function hull(x,y,facet,phase){
  // Lit decks trace the curved belly of the mark and give the silhouette scale.
  const sweep=y+.30*x+.87*x*x;
  const deck=fr(sweep*135);
  const window=fr(x*175);
  const lit=h2(Math.floor(x*175),Math.floor(sweep*135))>.66;
  const belt=Math.exp(-((y-.061)**2*760));
  const windows=lit && deck<.16 && window<.45 ? .41*belt : 0;
  const seams=deck<.10 ? .061*belt : 0;
  const underside=sm(.02,.105,y);
  const runningLight=.12*Math.exp(-Math.abs(y-.080+x*.13-.004*Math.sin(phase))*240);
  return .10+.76*facet-.083*underside+seams+windows+runningLight;
}

export const stashHorizon={
  name:'stash-horizon',label:'Stash Horizon',cat:'stash',pal:16,loopSeconds,
  fn:(u,v,t,aspect=9/16)=>{
    const phase=fr(t/loopSeconds)*Math.PI*2;
    const scale=Math.min(1.32,aspect/(9/16));
    const y=(v-aspect*.254)/scale;
    if(y>=0)return cl(flats(u,y,phase));

    const ridge=mountains(u,y);
    if(ridge>=0)return ridge;

    const xShip=(u-shipX)/(2.13*(.70+.30*scale));
    const yShip=(y+.245)/1.65;
    if(Math.abs(xShip)<.135 && Math.abs(yShip)<.137){
      const yaw=.18+.18*Math.sin(phase);
      const facet=logoFacet(xShip,yShip,projectShip(yaw));
      if(facet>=0)return cl(hull(xShip,yShip,facet,phase));
    }
    return cl(sky(u,y,phase));
  }
};
