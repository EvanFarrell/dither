import {cl,sm} from './noise.js';

function roundRim(points){
  const rows=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const [beforeY,beforeSpan]=points[i-1];
    const [y,span]=points[i];
    const [afterY,afterSpan]=points[i+1];
    const steps=span>beforeSpan&&span>afterSpan?14:6;
    // Midpoints on each side share a tangent with the neighboring segment.
    for(let step=0;step<steps;step++){
      const t=step/steps;
      const before=.5*(1-t)**2,after=.5*t*t;
      const center=1-before-after;
      rows.push([beforeY*before+y*center+afterY*after,beforeSpan*before+span*center+afterSpan*after]);
    }
  }
  const [lastY,lastSpan]=points.at(-1);
  const [prevY,prevSpan]=points.at(-2);
  rows.push([(prevY+lastY)*.5,(prevSpan+lastSpan)*.5],points.at(-1));
  return rows;
}

// Widths sampled along the supplied mark, measured outward from the split.
const logoOutline=[
  [54,0],[79,.5],[101,2.5],[123,5.5],[145,11.5],[167,19],
  [189,29.5],[211,43.5],[222,53.5],[233,64],
  ...roundRim([[244,80.5],[252,110],[260,124],[268,116],[274,75],[280,33]]),
  [288,18.5],[299,6.5],[311,.5],[316,0]
];
const logoScale=.00094;
const logoGap=10*logoScale;
const arcSegments=18;
const bevelSegments=6;
const ringSize=arcSegments+1+2*bevelSegments;

function smoothNormals(vertices,triangles){
  const normals=vertices.map(()=>[0,0,0]);
  for(const [a,b,c] of triangles){
    const [ax,ay,az]=vertices[a], [bx,by,bz]=vertices[b], [cx,cy,cz]=vertices[c];
    const abx=bx-ax,aby=by-ay,abz=bz-az;
    const acx=cx-ax,acy=cy-ay,acz=cz-az;
    const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
    for(const index of [a,b,c]){
      normals[index][0]+=nx;
      normals[index][1]+=ny;
      normals[index][2]+=nz;
    }
  }
  return normals.map(([x,y,z])=>{
    const length=Math.hypot(x,y,z)||1;
    return [x/length,y/length,z/length];
  });
}

function buildLogo(){
  const vertices=[],triangles=[];
  for(const side of [-1,1]){
    const start=vertices.length;
    for(const [row,span] of logoOutline){
      const y=(row-185)*logoScale;
      const width=span*logoScale;
      const radius=logoGap+width;
      const arc=Math.acos(logoGap/radius);
      const roundedDepth=radius*Math.sin(arc);
      const flatDepth=.017*sm(0,.027,width);
      // Blend the front-to-back depth of the flat extrusion and the turned form.
      const depthScale=roundedDepth>0?(roundedDepth+flatDepth)/(2*roundedDepth):0;
      const depth=roundedDepth*depthScale;
      const shellArc=arc-Math.min(.14,arc*.39);
      const shellX=radius*Math.cos(shellArc);
      const shellZ=radius*Math.sin(shellArc)*depthScale;
      const cutZ=depth-Math.min(.011,depth*.34);

      // A rounded transition joins the flat cut to the curved shell on both edges.
      const corner=[];
      for(let i=0;i<bevelSegments;i++){
        const t=i/bevelSegments;
        const s=1-t;
        const x=logoGap+(shellX-logoGap)*t*t;
        const z=s*s*cutZ+2*s*t*depth+t*t*shellZ;
        corner.push([x,z]);
        vertices.push([x*side,y,z*side]);
      }
      for(let i=0;i<=arcSegments;i++){
        const angle=shellArc*(1-2*i/arcSegments);
        vertices.push([radius*Math.cos(angle)*side,y,radius*Math.sin(angle)*depthScale*side]);
      }
      for(let i=corner.length-1;i>=0;i--){
        const [x,z]=corner[i];
        vertices.push([x*side,y,-z*side]);
      }
    }

    for(let row=0;row<logoOutline.length-1;row++){
      const upper=start+row*ringSize;
      const lower=upper+ringSize;
      for(let i=0;i<ringSize;i++){
        const next=(i+1)%ringSize;
        const a=upper+i,b=upper+next,c=lower+next,d=lower+i;
        const distanceFromCut=Math.min(i+.5,ringSize-1-(i+.5));
        const cut=next===0?1:1-cl(distanceFromCut/bevelSegments);
        triangles.push([a,b,c,cut],[a,c,d,cut]);
      }
    }
  }
  return {vertices,triangles,normals:smoothNormals(vertices,triangles)};
}

const logo=buildLogo();
const tilesPerAxis=32;
const gridSpan=.29;
const tileIndex=coordinate=>cl(Math.floor((coordinate/gridSpan+.5)*tilesPerAxis),0,tilesPerAxis-1);

// Canvas y increases downward, so a positive pitch exposes the underside.
export function createLogoProjector(viewPitch){
  const cosPitch=Math.cos(viewPitch),sinPitch=Math.sin(viewPitch);
  let pose;
  return yaw=>{
    if(pose?.yaw===yaw)return pose;
    const cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw);
    const toView=(x,y,z)=>{
      const rotatedZ=z*cosYaw-x*sinYaw;
      return [x*cosYaw+z*sinYaw,y*cosPitch-rotatedZ*sinPitch,y*sinPitch+rotatedZ*cosPitch];
    };
    const vertices=logo.vertices.map(([x,y,z])=>toView(x,y,z));
    const lights=logo.normals.map(([x,y,z])=>{
      const [nx,ny,nz]=toView(x,y,z);
      const key=cl(.55*nx-.46*ny+.66*nz);
      const bounce=cl(.86*ny+.36*nz);
      const rim=1-cl(nz);
      const sheen=cl(.295*nx-.247*ny+.919*nz)**11;
      const shell=.27+.48*key+.19*bounce+.08*rim+.12*sheen;
      const interior=.21+.30*key+.14*bounce+.04*rim;
      return {shell,cutShade:interior-shell};
    });

    const tiles=Array.from({length:tilesPerAxis*tilesPerAxis},()=>[]);
    for(const [a,b,c,cut] of logo.triangles){
      const [ax,ay,az]=vertices[a], [bx,by,bz]=vertices[b], [cx,cy,cz]=vertices[c];
      const abx=bx-ax,aby=by-ay,abz=bz-az;
      const acx=cx-ax,acy=cy-ay,acz=cz-az;
      const area=abx*acy-aby*acx;
      if(area<=1e-8)continue;

      const left=Math.min(ax,bx,cx),right=Math.max(ax,bx,cx);
      const top=Math.min(ay,by,cy),bottom=Math.max(ay,by,cy);
      const value=lights[a].shell+lights[a].cutShade*cut;
      const shadeB=lights[b].shell+lights[b].cutShade*cut-value;
      const shadeC=lights[c].shell+lights[c].cutShade*cut-value;
      const face={ax,ay,az,abx,aby,abz,acx,acy,acz,invArea:1/area,left,right,top,bottom,value,shadeB,shadeC};
      for(let row=tileIndex(top);row<=tileIndex(bottom);row++){
        for(let col=tileIndex(left);col<=tileIndex(right);col++)tiles[row*tilesPerAxis+col].push(face);
      }
    }
    pose={yaw,tiles};
    return pose;
  };
}

export function logoFacet(x,y,pose){
  let nearest=-Infinity;
  let value=-1;
  for(const face of pose.tiles[tileIndex(y)*tilesPerAxis+tileIndex(x)]){
    if(x<face.left||x>face.right||y<face.top||y>face.bottom)continue;
    const {ax,ay,az,abx,aby,abz,acx,acy,acz,invArea}=face;
    const dx=x-ax,dy=y-ay;
    const b=(dx*acy-dy*acx)*invArea;
    const c=(abx*dy-aby*dx)*invArea;
    if(b<0||c<0||b+c>1)continue;

    const depth=az+b*abz+c*acz;
    if(depth<=nearest)continue;
    nearest=depth;
    value=face.value+b*face.shadeB+c*face.shadeC;
  }
  return value;
}
