import {cl,fr,h2,sm,vn} from './noise.js';
import {createLogoProjector,logoFacet} from './stash-logo.js';
import {landOutlines} from './stash-north-america-land.js';

const loopSeconds=18;
const tau=2*Math.PI;
const degree=Math.PI/180;
const planetX=.047;
const planetY=.195;
const planetRadius=.409;
const cameraDistance=2.92;
const tangentDistance=Math.sqrt(cameraDistance*cameraDistance-1);
const longitudeCenter=-109*degree;
const latitudeCenter=23*degree;
const sinLatitude=Math.sin(latitudeCenter);
const cosLatitude=Math.cos(latitudeCenter);
const projectShip=createLogoProjector(.34);
const shipPose=projectShip(.13);

// Rasterize coastline crossings once in geographic coordinates. Rendering the
// moving clouds and ships never has to traverse the outline polygons.
const mapStep=.5;
const mapWidth=720;
const mapHeight=360;

function buildLandMask(){
  const mask=new Uint8Array(mapWidth*mapHeight);
  for(let row=0;row<mapHeight;row++){
    const y=-90+(row+.5)*mapStep;
    const crossings=[];
    for(const ring of landOutlines){
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const [x1,y1]=ring[i], [x2,y2]=ring[j];
        if((y1>y)!==(y2>y))crossings.push(x1+(x2-x1)*(y-y1)/(y2-y1));
      }
    }
    crossings.sort((a,b)=>a-b);
    for(let k=0;k<crossings.length;k+=2){
      const left=cl(Math.ceil((crossings[k]+180)/mapStep-.5),0,mapWidth);
      const right=cl(Math.ceil((crossings[k+1]+180)/mapStep-.5),0,mapWidth);
      mask.fill(1,row*mapWidth+left,row*mapWidth+right);
    }
  }
  return mask;
}

const landMask=buildLandMask();
const lakes=[
  [-87.5,47.5,4.25,1.08],[-86.8,44.0,1.18,2.60],
  [-82.7,44.9,1.55,1.59],[-81.5,42.2,2.01,.71],[-77.9,43.7,1.66,.54]
];
const ships=[
  {longitude:-120.5,latitude:44.0,altitude:.178,size:.330},
  {longitude:-99.2,latitude:31.0,altitude:.077,size:.239}
].map(ship=>{
  const direction=geoDirection(ship.longitude,ship.latitude);
  return {...ship,direction,ground:project(direction,0)};
});
let cachedFrame;

function geoDirection(longitude,latitude){
  const delta=longitude*degree-longitudeCenter;
  const cosLat=Math.cos(latitude*degree);
  const sinLat=Math.sin(latitude*degree);
  const facing=cosLat*Math.cos(delta);
  return [
    cosLat*Math.sin(delta),
    cosLatitude*sinLat-sinLatitude*facing,
    sinLatitude*sinLat+cosLatitude*facing
  ];
}

function project(direction,altitude){
  const radius=1+altitude;
  const [east,north,forward]=direction;
  const depth=cameraDistance-radius*forward;
  const perspective=planetRadius*tangentDistance*radius/depth;
  return {
    x:planetX+perspective*east,
    y:planetY-perspective*north,
    magnification:(cameraDistance-1)/depth
  };
}

const routeSteps=60;
const routes=[
  // Ship, hub coordinates, arc height, and departure phase.
  [0,-118.232,34.049,.07,.07],  // Los Angeles
  [0,-157.86,21.31,.15,.34],    // Honolulu
  [0,-87.635,41.848,.21,.56],   // Chicago
  [0,139.749,35.687,.10,.79],   // Tokyo
  [1,-99.133,19.444,.06,.19],   // Mexico City
  [1,-80.226,25.79,.12,.45],    // Miami
  [1,-73.996,40.722,.17,.68],   // New York
  [1,-.119,51.502,.09,.92]      // London
].map(([origin,longitude,latitude,height,offset])=>{
  const from=ships[origin].direction;
  const to=geoDirection(longitude,latitude);
  const angle=Math.acos(cl(from[0]*to[0]+from[1]*to[1]+from[2]*to[2],-1,1));
  const sinAngle=Math.sin(angle);
  const path=Array.from({length:routeSteps+1},(_,step)=>{
    const progress=step/routeSteps;
    const start=Math.sin((1-progress)*angle)/sinAngle;
    const end=Math.sin(progress*angle)/sinAngle;
    return {
      direction:from.map((axis,index)=>axis*start+to[index]*end),
      lift:height*Math.sin(Math.PI*progress)
    };
  });
  return {origin,offset,path};
});

// Fade routes at the limb when the view ray intersects Earth before the arc.
function routeVisibility([east,north,forward],altitude){
  const radius=1+altitude;
  const depth=cameraDistance-forward*radius;
  const rayLengthSquared=(east*radius)**2+(north*radius)**2+depth*depth;
  const closest=cameraDistance*depth/rayLengthSquared;
  if(closest>=1)return 1;
  return sm(1,1.025,cameraDistance**2-closest*cameraDistance*depth);
}

const routeGridSize=24;
const routeTile=value=>cl(Math.floor((value+.75)*16),0,routeGridSize-1);

function addRouteSegment(grid,start,end,index,packet){
  if(!start.visibility&&!end.visibility)return;
  const dx=end.x-start.x;
  const dy=end.y-start.y;
  const inverseLength=1/(dx*dx+dy*dy);
  const segment={start,end,dx,dy,inverseLength,index,packet};
  const left=routeTile(Math.min(start.x,end.x)-.012);
  const right=routeTile(Math.max(start.x,end.x)+.012);
  const top=routeTile(Math.min(start.y,end.y)-.012);
  const bottom=routeTile(Math.max(start.y,end.y)+.012);
  for(let row=top;row<=bottom;row++){
    for(let column=left;column<=right;column++){
      const tile=row*routeGridSize+column;
      (grid[tile]??=[]).push(segment);
    }
  }
}

function routeFrame(fleet,phase){
  const grid=[];
  const hubs=[];
  for(const route of routes){
    const ship=fleet[route.origin];
    const packet=fr(phase/tau*2-route.offset)*1.24-.10;
    let previous={...ship.point,visibility:1};
    for(let step=1;step<=routeSteps;step++){
      const {direction,lift}=route.path[step];
      const altitude=ship.altitude*(1-step/routeSteps)+lift;
      const point={...project(direction,altitude),visibility:routeVisibility(direction,altitude)};
      addRouteSegment(grid,previous,point,step-1,packet);
      previous=point;
    }
    if(previous.visibility>0)hubs.push({...previous,arrival:sm(.89,1,packet)*sm(1.14,1.04,packet)});
  }
  return {grid,hubs};
}

function routeLight(x,y,{grid,hubs}){
  let light=0;
  const segments=grid[routeTile(y)*routeGridSize+routeTile(x)];
  if(segments){
    for(const {start,end,dx,dy,inverseLength,index,packet} of segments){
      const offsetX=x-start.x;
      const offsetY=y-start.y;
      const along=cl((offsetX*dx+offsetY*dy)*inverseLength);
      const distanceSquared=(offsetX-dx*along)**2+(offsetY-dy*along)**2;
      if(distanceSquared>.012**2)continue;
      const behind=packet-(index+along)/routeSteps;
      const pulse=sm(-.023,.004,behind)*sm(.18,.012,behind);
      const visibility=start.visibility+(end.visibility-start.visibility)*along;
      const core=sm((.0033+pulse*.0017)**2,.0007**2,distanceSquared);
      const glow=sm(.012**2,0,distanceSquared);
      light=Math.max(light,visibility*(core*(.217+.51*pulse)+glow*(.041+.1*pulse)));
    }
  }
  for(const hub of hubs){
    const distanceSquared=(x-hub.x)**2+(y-hub.y)**2;
    if(distanceSquared>.013**2)continue;
    const core=sm(.0047**2,.0019**2,distanceSquared);
    const glow=sm(.013**2,0,distanceSquared);
    light=Math.max(light,hub.visibility*(core*(.52+.24*hub.arrival)+glow*(.09+.16*hub.arrival)));
  }
  return light;
}

function orbitFrame(t){
  if(cachedFrame?.t===t)return cachedFrame;
  const phase=fr(t/loopSeconds)*tau;
  const fleet=ships.map((ship,index)=>{
    const motion=phase+index*2.1;
    const altitude=ship.altitude+.014*Math.sin(motion);
    const point=project(ship.direction,altitude);
    return {...ship,altitude,point,scale:ship.size*point.magnification};
  });
  cachedFrame={t,phase,fleet,routes:routeFrame(fleet,phase),zoom:1+.018*Math.sin(phase-.42)};
  return cachedFrame;
}

function landAt(longitude,latitude){
  const col=Math.floor((longitude+180)/mapStep);
  const row=Math.floor((latitude+90)/mapStep);
  return col>=0&&col<mapWidth&&row>=0&&row<mapHeight ? landMask[row*mapWidth+col] : 0;
}

function surface(east,north,distance,phase){
  const rayScale=(cameraDistance-Math.sqrt(Math.max(0,1-distance*distance)))/
    (1+(distance/tangentDistance)**2);
  east*=rayScale/tangentDistance;
  north*=rayScale/tangentDistance;
  const forward=cameraDistance-rayScale;
  const latitude=Math.asin(sinLatitude*forward+cosLatitude*north);
  const longitude=longitudeCenter+Math.atan2(east,cosLatitude*forward-sinLatitude*north);
  const latitudeDegrees=latitude/degree;
  const longitudeDegrees=(longitude/degree+540)%360-180;
  const land=landAt(longitudeDegrees,latitudeDegrees);
  const lake=land&&longitudeDegrees>-93&&longitudeDegrees<-73&&latitudeDegrees>39&&latitudeDegrees<51
    &&lakes.some(([x,y,rx,ry])=>((longitudeDegrees-x)/rx)**2+((latitudeDegrees-y)/ry)**2<1);
  const sunlight=sm(-.26,.93,-.46*east+.58*north+.61*forward);
  const drift=Math.sin(phase)*.27;
  const cloud=vn(longitude*13+drift,latitude*17+.14*Math.cos(phase));
  const clouds=.093*sm(.54,.83,cloud)**2;
  const water=.141+.182*sunlight+clouds+.033*vn(longitude*22,latitude*25);
  if(!land||lake)return water;

  const shoreline=landAt(longitudeDegrees+.78,latitudeDegrees)!==landAt(longitudeDegrees-.78,latitudeDegrees)||
    landAt(longitudeDegrees,latitudeDegrees+.72)!==landAt(longitudeDegrees,latitudeDegrees-.72);
  const mountains=sm(-.91,.73,Math.sin(longitude*31+latitude*11+vn(longitude*29,latitude*28)*3.4));
  const ice=sm(47,73,latitudeDegrees)*.112;
  const town=h2(Math.floor(longitude*125),Math.floor(latitude*130));
  const lights=town>.985 ? (town-.985)*18*sm(.56,.20,sunlight) : 0;
  const coast=shoreline ? .075 : 0;
  const shade=.179+.279*sunlight+.072*mountains+ice+clouds+lights+coast;
  return shade-.039*sm(.72,1,distance);
}

function shipValue(u,v,ship){
  const x=(u-ship.point.x)/ship.scale;
  const y=(v-ship.point.y)/ship.scale;
  if(Math.abs(x)>.145||Math.abs(y)>.14)return -1;
  const facet=logoFacet(x,y,shipPose);
  if(facet<0){
    const silhouette=logoFacet(x-.009,y,shipPose)>=0||logoFacet(x+.009,y,shipPose)>=0||
      logoFacet(x,y-.009,shipPose)>=0||logoFacet(x,y+.009,shipPose)>=0;
    return silhouette ? .095 : -1;
  }
  const chine=.117*Math.exp(-Math.abs(y-.063+x*x*1.5)*103);
  const underglow=.061*Math.exp(-Math.abs(y-.095)*125);
  return .243+.78*facet+chine+underglow;
}

export const stashNorthAmerica={
  name:'stash-north-america',
  label:'Stash North America',
  cat:'stash',
  pal:16,
  loopSeconds,
  fn:(u,v,t,aspect=9/16)=>{
    const frame=orbitFrame(t);
    const fit=Math.min(1,aspect/(9/16));
    const scale=fit*frame.zoom;
    const x=planetX+(u-planetX)/scale;
    const y=planetY+(v-planetY*fit)/scale;
    const east=(x-planetX)/planetRadius;
    const north=(planetY-y)/planetRadius;
    const distance=Math.hypot(east,north);
    const stars=h2(Math.floor(u*226),Math.floor(v*226));

    const light=sm(-.52,.88,-.51*east+.62*north);
    const limb=(.082+.42*light)*Math.exp(-Math.abs(distance-1)*148);
    const atmosphere=(.037+.127*light)*Math.exp(-Math.abs(distance-1)*32);
    let value=distance<1
      ? surface(east,north,distance,frame.phase)
      : .025+.039*vn(u*7,v*8)+(stars>.995 ? (stars-.995)*75 : 0);
    value+=limb+atmosphere;

    for(const ship of frame.fleet){
      const body=shipValue(x,y,ship);
      if(body>=0)return cl(body);
      if(distance<1){
        const surfaceX=x-ship.ground.x+.041*ship.altitude;
        const surfaceY=y-ship.ground.y-.058*ship.altitude;
        const shadow=Math.exp(-(surfaceX*surfaceX*3950+surfaceY*surfaceY*5100));
        value-=.105*shadow;
      }
    }
    return cl(value+routeLight(x,y,frame.routes));
  }
};
