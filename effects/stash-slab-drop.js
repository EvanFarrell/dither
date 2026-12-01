import {cl,h2,sm} from './noise.js';
import {deliveryLoopSeconds,deliveryMoment,downBeam,sceneExposure} from './delivery-beam.js';

const slabX=.018;
const palmY=.246;
const rowCount=48;
const handRow=y=>cl(Math.floor((y+.5)*rowCount),0,rowCount-1);

// Follow the thumb, finger webs, rounded tips and heel as one outline.
const contour=[
  [-.53,.546],[-.403,.454],[-.295,.356],[-.246,.300],[-.225,.247],
  [-.231,.201],[-.253,.146],[-.263,.105],[-.252,.073],[-.233,.070],
  [-.214,.099],[-.199,.143],[-.174,.170],[-.139,.180],[-.100,.158],
  [-.050,.121],[.022,.062],[.105,-.007],[.179,-.071],[.213,-.095],
  [.237,-.084],[.247,-.057],[.226,-.020],[.170,.034],[.114,.096],
  [.107,.125],[.131,.117],[.183,.063],[.247,-.009],[.293,-.055],
  [.319,-.067],[.338,-.055],[.343,-.030],[.318,.009],[.264,.068],
  [.212,.130],[.183,.174],[.206,.166],[.271,.114],[.333,.049],
  [.360,.037],[.383,.046],[.391,.069],[.370,.103],[.327,.143],
  [.269,.194],[.231,.231],[.253,.228],[.308,.197],[.352,.171],
  [.374,.165],[.391,.178],[.390,.203],[.366,.226],[.321,.254],
  [.261,.287],[.203,.324],[.133,.363],[.064,.394],[-.011,.407],
  [-.079,.423],[-.146,.449],[-.210,.492],[-.280,.553],[-.51,.60]
];

function catmull(a,b,c,d,t){
  return .5*(2*b+t*((c-a)+t*((2*a-5*b+4*c-d)+t*(-a+3*b-3*c+d))));
}

function outlineRows(){
  const points=[];
  const size=contour.length;
  for(let index=0;index<size;index++){
    const a=contour[(index+size-1)%size],b=contour[index];
    const c=contour[(index+1)%size],d=contour[(index+2)%size];
    for(let step=0;step<3;step++){
      const t=step/3;
      points.push([catmull(a[0],b[0],c[0],d[0],t),catmull(a[1],b[1],c[1],d[1],t)]);
    }
  }

  const rows=Array.from({length:rowCount},()=>[]);
  for(let index=0;index<points.length;index++){
    const [x,y]=points[index], [endX,endY]=points[(index+1)%points.length];
    const dx=endX-x,dy=endY-y;
    const metricDy=dy*.65;
    const edge={x,y,dx,dy,endY,metricDy,invLength:1/(dx*dx+metricDy*metricDy)};
    const first=handRow(Math.min(y,endY)-.046);
    const last=handRow(Math.max(y,endY)+.046);
    for(let row=first;row<=last;row++)rows[row].push(edge);
  }
  return rows;
}

const edges=outlineRows();

function hand(u,y){
  if(u<-.5||u>.40||y<-.11)return -1;

  let inside=false;
  const row=edges[handRow(y)];
  for(const edge of row){
    if((edge.y>y)!==(edge.endY>y)&&u<edge.x+(y-edge.y)*edge.dx/edge.dy)inside=!inside;
  }
  if(!inside)return -1;

  let near=.045**2;
  for(const {x,y:ey,dx,metricDy,invLength} of row){
    const px=u-x,py=(y-ey)*.65;
    const along=cl((px*dx+py*metricDy)*invLength);
    near=Math.min(near,(px-dx*along)**2+(py-metricDy*along)**2);
  }

  const forearm=.18*sm(.24,.52,y)*sm(-.06,-.40,u);
  const skin=.222+.18*sm(.53,.045,y)+.085*sm(-.32,.28,u)+forearm;
  const heel=.113*Math.exp(-((u+.126)**2*47+(y-.308)**2*43));
  const thumbPad=.145*Math.exp(-((u+.162)**2*88+(y-.224)**2*54));
  const pad=.105*Math.exp(-((u-.018)**2*24+(y-.273)**2*40));
  const hollow=.104*Math.exp(-((u+.028)**2*70+(y-.229)**2*95));
  const edgeShade=.167*Math.exp(-Math.sqrt(near)*59);
  const lifeLine=-.158+.68*(y-.247)+3.15*(y-.277)**2;
  const life=.086*sm(.012,.0015,Math.abs(u-lifeLine))*sm(.123,.187,y)*sm(.393,.321,y);
  const palmLine=.275-.45*(u+.059)+1.38*(u+.059)**2;
  const fold=.081*sm(.013,.002,Math.abs(y-palmLine))*sm(.147,.056,Math.abs(u+.035));
  const joints=.060*sm(.022,.002,Math.abs(y+.52*u-.181))*sm(.093,.272,u);
  const fingerLight=.101*sm(.28,.058,y)*sm(.062,.301,u);
  return skin+heel+thumbPad+pad+fingerLight-hollow-edgeShade-life-fold-joints;
}

function slab(u,y,delivery){
  const x=u-slabX;
  const v=y-palmY+.032*(1-delivery);
  // Two axes in the plane of the palm, with a thin extruded front edge.
  const along=(.066*x-.035*v)/.011666;
  const across=(.146*v+.058*x)/.011666;
  const length=Math.abs(along)/(1+.085*across);
  const width=Math.abs(across);
  const shape=Math.hypot(Math.max(0,length-.93),Math.max(0,width-.88));
  if(length>1.02||width>1.065||shape>.121){
    const edgeAlong=(.066*x-.035*(v-.012))/.011666;
    const edgeAcross=(.146*(v-.012)+.058*x)/.011666;
    if(edgeAcross>.78&&edgeAcross<1&&Math.abs(edgeAlong)<.985)return .322;
    return -1;
  }

  const reflection=.123*Math.exp(-Math.abs(across+.54*along+.32)*7);
  if(length>.943||width>.903)return .686+reflection;
  if(length>.863||width>.791)return .354+reflection;
  if(along>.602)return .688+reflection*.44;
  const inserts=sm(.719,.647,width)*sm(-.784,-.687,along);
  return .410+.161*inserts+reflection;
}

export const stashSlabDrop={
  name:'stash-slab-drop',label:'Stash Slab Drop',cat:'stash',pal:16,
  loopSeconds:deliveryLoopSeconds,restartOnSelect:true,
  fn:(u,v,t,aspect=9/16)=>{
    const y=v/aspect;
    const moment=deliveryMoment(t);
    const stage=Math.exp(-((u+.018)**2*10+(y-.164)**2*5));
    const speck=h2(Math.floor(u*230),Math.floor(y*114));
    let value=.031+.152*stage+(speck>.997 ? .17 : 0);
    const palm=hand(u,y);
    if(palm>=0)value=palm;
    if(moment.delivery>0){
      if(palm>=0){
        const shadow=Math.exp(-((u-slabX+.007)**2*45+(y-palmY-.056)**2*183));
        value-=shadow*.19*moment.delivery;
      }
      const card=slab(u,y,moment.delivery);
      if(card>=0)value+=(card-value)*moment.delivery;
    }

    const spill=moment.afterglow*.26*Math.exp(-((u-slabX)**2*37+(y-palmY)**2*17));
    const beam=downBeam(u,y,slabX,-.51,palmY,moment,.022);
    return cl(sceneExposure(value+spill+beam,moment));
  }
};
