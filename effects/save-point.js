import {cl,fr,h2,sm,vn} from './noise.js';

import {createLogoProjector,logoFacet} from './stash-logo.js';

const loopSeconds=18;
const weatherCycles=3;
const projectLogo=createLogoProjector(-.22);

const moonX=-.078,moonY=-.043,moonScale=.64;
const planetX=.050,planetY=.006,planetRadius=.235;
const frameOffsetX=.16;

function planetaryBackdrop(u,v,phase){
  const dx=u-planetX,dy=v-planetY;
  const distance=Math.hypot(dx,dy);
  const nx=dx/planetRadius,ny=dy/planetRadius;
  const rimLight=cl(.68*nx-.54*ny+.32);
  const limbDistance=Math.abs(distance-planetRadius);
  const atmosphere=Math.exp(-limbDistance*112)*(.22+.15*rimLight)
    +Math.exp(-limbDistance*28)*(.025+.071*rimLight);

  if(distance>=planetRadius){
    const star=h2(Math.floor(u*214),Math.floor(v*214));
    const glint=star>.992?((star-.992)/.008)*(.49+.18*Math.sin(phase+star*78)):0;
    return .017+.029*vn(u*6.1-v*.8,v*8.3+u*1.7)+glint+atmosphere;
  }

  // Like Jupiter, the planet gets its shape from bands that bend around a sphere.
  const nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
  const latitude=ny*.94+nx*.23+nz*.24;
  const drift=.27*Math.sin(phase);
  const weather=vn(nx*4.2+drift,latitude*10.4);
  const wisps=vn(nx*9.8-drift*.72,latitude*24+weather*1.4);
  const bands=.49+.23*Math.sin(latitude*34+weather*1.9)+.12*Math.sin(latitude*76+wisps*2.8);
  const light=sm(-.20,.73,.69*nx-.57*ny+.46*nz);
  const penumbra=Math.exp(-(((u-moonX+.054)/.058)**2+((v-moonY-.044)/.046)**2));
  return .05+(.20+.39*bands+.06*wisps)*light*(1-.31*penumbra)+atmosphere;
}

// The split crystal turns in the foreground while the planet's clouds drift.
export const savePoint={
  name:'save-point',label:'Save Point',cat:'stash',pal:16,loopSeconds,
  fn:(u,v,t,aspect=9/16)=>{
    const phase=fr(t/loopSeconds)*Math.PI*2;
    // Pull the camera back for wide image canvases so the planet still fits.
    const scale=Math.min(1,aspect/(9/16));
    const sceneU=(u-frameOffsetX)/scale,sceneV=v/scale;
    const x=(sceneU-moonX)/moonScale,y=(sceneV-moonY)/moonScale;
    const glow=Math.exp(-Math.hypot(x*.92,y*1.05)*10);
    if(Math.abs(x)<.138&&Math.abs(y)<.132){
      // The symmetric halves match after half a turn.
      const facet=logoFacet(x,y,projectLogo(phase*.5));
      if(facet>=0){
        const glint=.034*Math.sin(phase*weatherCycles-.8);
        const sheen=.11*Math.exp(-Math.abs(x*.72+y*.66-glint)*42);
        return cl((facet+sheen)+glow*.13);
      }
    }
    return cl(planetaryBackdrop(sceneU,sceneV,phase*weatherCycles)+glow*.097);
  }
};
