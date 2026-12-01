import {cl,fr,h2,sm,vn} from './noise.js';

const TAU=2*Math.PI;
const BOOTH=-.24;
const APEX=-.77;
const FOOT=.57;
const CATEGORY='alive 2007';

const stripe=(distance,width)=>1-sm(width,width*2,Math.abs(distance));
function chase(position,phase,width){
  const age=fr(phase-position);
  return sm(0,width*.22,age)*(1-sm(width*.38,width,age));
}

function electronics(x,y,level){
  const seam=Math.max(stripe(fr(x*23)-.5,.021),stripe(fr(y*21)-.5,.024));
  const pixels=1-.20*stripe(fr(y*75)-.5,.11);
  return level*(1-.50*seam)*pixels;
}

// The front fascia is split into two faces. The booth occupies the gap
// between the truncated lower pyramid and the separate illuminated cap.
function pyramid(x,y,show,cue){
  const ridge=show.ridge;
  const capDepth=(y-APEX)/.26;
  if(capDepth>=0&&capDepth<=1){
    const axis=x-ridge*.30;
    const edge=.16*capDepth-Math.abs(axis);
    if(edge>=0){
      const trim=stripe(edge,.005)+stripe(y+.51,.004);
      const side=axis>capDepth*ridge*.28 ? .68 : 1;
      return .028+side*electronics(x,y,cue.face(3*axis,capDepth*.72,show)*.64)
        +.39*trim*show.trim;
    }
  }

  const depth=(y-BOOTH)/(FOOT-BOOTH);
  if(depth<0||depth>1)return -1;
  const half=.236+.467*depth;
  const axis=x-ridge*.26;
  const fold=ridge*(.20+.67*depth);
  const bottom=1-.15*Math.abs((axis-fold)/half);
  const edge=half-Math.abs(axis);
  if(edge<0||depth>bottom)return -1;

  const faceShade=axis>fold ? .64+.15*show.fill : 1;
  const edgeLight=Math.max(stripe(edge,.008),stripe(depth-bottom,.010),stripe(depth,.010));
  const foldLight=stripe(axis-fold,.005)*.48;
  const pattern=cue.face((axis-fold)/half,depth,show);
  return .024+faceShade*electronics(x,y,pattern)+Math.max(edgeLight,foldLight)*.69*show.trim;
}

function arm(x,y,x0,y0,x1,y1,width){
  const dx=x1-x0,dy=y1-y0;
  const along=cl(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy));
  return (x-x0-along*dx)**2+(y-y0-along*dy)**2<width*width;
}

function performer(x,y,raised,round,show,rear=false){
  if(Math.abs(x)>.160||y<-.598||y>BOOTH)return -1;
  const nod=.003*show.sway*(round ? 1 : -1);
  const headX=(x+nod)/(round ? .049 : .045);
  const headY=(y+(round ? .423 : .445)+nod)/.052;
  const oval=headX**2+headY**2;
  const shell=round ? oval : .46*oval+.54*(headX**4+headY**4);
  const ear=(Math.abs(headX)-.88)**2+headY**2*.51;
  if(shell<1||(!round&&ear<.049)){
    const bandY=headY+.13*headX;
    const visor=round
      ? (headX*.92+.07)**2+((bandY-.14)/.56)**2<1
      : Math.abs(headX+.05)<.82&&bandY>-.04&&bandY<.40;
    const rim=stripe(shell-.88,.095);
    const glint=stripe(headY+headX*.42+.37,.13)*.48;
    const earCup=(!round&&ear<.04) ? .27*stripe(ear-.025,.011) : 0;
    const vent=.17*stripe(fr(headX*3.5)-.5,.12)*sm(.26,.45,headY);
    const visorGlass=.050+.20*stripe(bandY-.21,.047)+.15*glint;
    const reflection=.18+.23*sm(.84,-.70,headY)+glint+.33*rim+earCup;
    const chrome=rear ? .08+.47*rim+.27*glint+earCup+vent : visor ? visorGlass : reflection;
    const piping=rear ? rim*.61 : Math.max(rim*.78,visor ? stripe(bandY-.27,.050)*.26 : 0);
    return .019+chrome*show.helmet+piping*show.suits;
  }

  const shoulders=(x/.078)**2+((y+.331)/.054)**2;
  const torso=y>-.332&&Math.abs(x)<.071+.11*(y+.33);
  const neck=y>-.410&&y<-.363&&Math.abs(x)<.025;
  const elbowX=.086+.026*raised;
  const elbowY=-.276-.135*raised;
  const wristX=.109+.031*raised;
  const wristY=-.252-.305*raised;
  const upper=arm(x,y,.055,-.351,elbowX,elbowY,.020);
  const forearm=arm(x,y,elbowX,elbowY,wristX,wristY,.014);
  const glove=(x-wristX)**2+((y-wristY)*.85)**2<.015**2;
  if(y>-.246||!(shoulders<1||torso||neck||upper||forearm||glove))return -1;

  const edge=Math.max(stripe(Math.abs(x)-(.063+.10*(y+.33)),.005),stripe(shoulders-.80,.12));
  const seams=(rear ? .58*stripe(y+.328+Math.abs(x)*.17,.005) : stripe(x,.004))
    *sm(.012,.043,Math.abs(y+.371));
  const sleeve=upper||forearm||glove;
  const sleeveLine=sleeve&&!arm(x,y,.057,-.352,wristX,wristY,.007);
  const shoulderGlow=sm(-.248,-.368,y)*.18;
  return .023+show.helmet*(shoulderGlow+.28*edge+.09*seams+(sleeve ? .14 : 0))
    +show.suits*Math.max(edge*.68,seams*.73,sleeveLine ? .62 : 0);
}

function booth(x,y,show){
  if(y<-.598||y>BOOTH||Math.abs(x)>.31)return -1;
  const center=show.ridge*.16;
  const first=performer(center-.116-x,y,show.raiseLeft,false,show);
  if(first>=0)return first;
  const second=performer(x-center-.107,y,show.raiseRight,true,show);
  if(second>=0)return second;
  if(y<-.264||Math.abs(x-center)>.229)return -1;
  const meters=fr((x-center)*91)<.38&&h2(Math.floor((x-center)*91),75)>.54;
  return .041+(meters ? .26*show.helmet : 0)+.35*stripe(y+.263,.004)*show.trim;
}

function fromBehind(x,y,show){
  if(Math.abs(x)>1.48)return .005;
  const first=performer(-(x+.41)*.205,(y+.18)*.215-.445,.05,false,show,true);
  if(first>=0)return cl(first);
  const second=performer((x-.38)*.225,(y+.08)*.215-.433,.39+.32*show.sway,true,show,true);
  if(second>=0)return cl(second);

  // The desk extends toward the camera. Players occlude the controls and floor.
  if(y>.37+Math.abs(x)*.045&&y<.89&&Math.abs(x)<.93+.14*y){
    const deckX=x/(.87+.18*y);
    const lanes=fr((deckX+1)*3.5);
    const faders=fr((deckX+1)*30);
    const rims=.19*stripe(y-.40-Math.abs(x)*.057,.019)+.38*stripe(y-.829,.020);
    const keys=stripe(fr(y*17)-.5,.13)*stripe(faders-.50,.21);
    const meters=h2(Math.floor(deckX*30),Math.floor(y*17))>.42;
    const consoleGlow=chase(Math.abs(deckX)*.38+y*.24,show.phase,.36);
    const modules=sm(.014,.050,lanes)*sm(.988,.958,lanes);
    return .036+rims*show.fill+modules*(.08+(meters ? keys*(.30+.41*consoleGlow) : 0));
  }
  if(y>=.89)return .015+.18*show.fill*stripe(y-.89,.014)*sm(1.10,.92,Math.abs(x));

  const horizon=-.27+.14*x*x;
  const crowdY=(y-horizon)/(1.2-.22*Math.abs(x));
  const lightX=.68+.19*show.sway;
  const beam=stripe(x-lightX+(y+.71)*.73,.037+.078*cl(y+.71))
    +stripe(x+lightX-(y+.71)*.88,.046+.094*cl(y+.71));
  const haze=vn(x*4.4+show.sway*.27,y*7)*.50+.50;
  let value=.005+show.fill*beam*.40*haze*sm(-.74,-.57,y);
  value+=.19*show.fill*sm(.83,.02,Math.abs(y+.23))*sm(1.32,.15,Math.abs(x));
  if(crowdY>0){
    const rows=Math.sqrt(crowdY)*34;
    const row=Math.floor(rows);
    const lane=x*(42-row*.70)+row*.38;
    const seed=h2(Math.floor(lane),row);
    const heads=stripe(fr(lane)-.50,.17)*stripe(fr(rows)-.37,.16);
    const shimmer=chase(Math.abs(x)*.48+crowdY*.66+seed*.11,show.phase,.48);
    const pin=seed>.91&&heads>.62 ? .32+.35*shimmer : 0;
    const floorGlow=sm(1.05,.04,crowdY)*(.23+.44*shimmer);
    return cl(value*.78+heads*.28*show.fill+floorGlow*show.fill+pin);
  }

  const tiers=(y+.62-.16*x*x)*27;
  const aisleDot=stripe(fr(x*39)-.5,.09)*stripe(fr(tiers)-.50,.14);
  const rail=stripe(fr(tiers/3)-.50,.050)*sm(.98,.34,Math.abs(y));
  const spots=stripe(Math.abs(x)-lightX,.053)*stripe(y+.69,.023);
  return cl(value+show.fill*(.31*rail+.24*aisleDot+.76*spots));
}

function backdrop(x,y,show){
  const ax=Math.abs(x);
  const roomGlow=sm(1.43,.52,ax)*sm(-.96,-.55,y);
  let value=.004+.026*vn(x*3.8+.24*show.sway,y*5.8)*roomGlow;
  if(ax>1.46||y<-.91||y>.54)return value;

  const lightY=y+.63;
  const beamSpread=.062+.24*cl(lightY);
  const beamLeft=sm(beamSpread,.008,Math.abs(x+.94+lightY*(.50+.32*show.sway)));
  const beamRight=sm(beamSpread,.008,Math.abs(x-.94-lightY*(.34-.31*show.sway)));
  const haze=vn(x*5+show.sway*.22,y*9)*.52+.48;
  value+=Math.max(beamLeft,beamRight)*sm(-.04,.07,lightY)*haze*show.beams;

  if(ax<1.30&&y>-.65&&y<.46){
    const row=fr(y*34),column=fr(x*34);
    const pin=stripe(row-.5,.12)*stripe(column-.5,.14);
    const pool=sm(1.34,.26,ax)*sm(.60,.04,Math.abs(y+.09));
    const curtainWave=.45+.55*chase(ax*.38+(y+.4)*.18,show.phase,.50);
    value+=show.curtain*(.11+pin*curtainWave)*pool;
  }

  if(ax>.30&&ax<1.32&&y>-.625&&y<.45){
    const tilt=.57735;
    const level=(y+.625)*6;
    const grid=Math.min(Math.abs(fr(level+.5)-.5),
      Math.abs(fr((ax+y*tilt)*5.196)-.5),Math.abs(fr((ax-y*tilt)*5.196)-.5));
    const tube=stripe(grid,.022);
    const outward=chase(ax*.48+(y+.5)*.15,show.phase,.26);
    const bloom=stripe(grid,.076)*.105;
    value+=(tube+bloom)*show.lattice*(.34+.66*outward)*sm(1.36,1.17,ax);
  }

  const truss=stripe(y+.665,.014)*sm(1.37,1.29,ax);
  const lightingPod=stripe(ax-.94,.043)*stripe(y+.628,.016);
  const backlight=sm(.38,.025,Math.abs(x))*sm(.31,.041,Math.abs(y+.31));
  return value+.041*truss+lightingPod*(.09+show.beams)+.12*show.helmet*backlight;
}

function floor(x,y,show){
  if(y<.47||y>.98)return 0;
  const apron=stripe(y-.573,.011)*sm(1.21,.81,Math.abs(x));
  const spill=sm(.98,.57,y)*sm(1.19,.16,Math.abs(x));
  const breaks=.42+.58*vn(x*23,y*62);
  return .17*apron+show.fill*spill*(.13+.23*breaks*sm(.67,.018,Math.abs(x)));
}

function audience(x,y,show){
  if(y<.54)return -1;
  if(y>.97)return .012;
  for(let row=0;row<3;row++){
    const spacing=.171-row*.035;
    const lane=x/spacing+row*.43;
    const i=Math.floor(lane);
    const h=h2(i,row+24);
    const dx=(fr(lane)-.27-.40*h)*spacing;
    const headY=.871-row*.101+(h-.5)*.084+.008*show.sway*(h-.5)*2;
    const size=.046-row*.008;
    const dy=y-headY;
    const head=(dx/(size*.69))**2+(dy/size)**2;
    const shoulders=(dx/(size*1.28))**2+((dy-.087)/(size*1.14))**2;
    const body=dy>.094&&Math.abs(dx)<size*1.12;

    if(head<1||shoulders<1||body){
      const rim=head<1 ? stripe(head-.85,.10)*sm(.026,-.020,dy) : 0;
      return .012+.021*row+.31*rim*show.fill;
    }

    if(h>.62&&dy<.09&&Math.abs(dx)<spacing*.54){
      const hand=.051+.015*show.sway*(h-.5)*2;
      const raised=arm(dx,dy,.019,.071,hand,-.006,.010)
        ||arm(dx,dy,hand,-.006,hand-.013,-.077-row*.003,.009);
      if(raised)return .018+.016*row;
      const phone=h>.83&&Math.abs(dx-hand+.013)<.012&&Math.abs(dy+.084+row*.003)<.014;
      if(phone)return .29+.31*show.fill;
    }
  }
  return -1;
}

function fromFront(x,y,show,cue){
  const crowd=audience(x,y,show);
  if(crowd>=0)return crowd;
  const players=booth(x,y,show);
  if(players>=0)return cl(players);
  const face=pyramid(x,y,show,cue);
  if(face>=0)return cl(face);
  return cl(backdrop(x,y,show)+floor(x,y,show));
}

function createScene(name,label,pal,cue){
  const {seconds:loopSeconds,view=fromFront,perspective=0,tilt=0,angle=0}=cue;
  let show,lastTime;
  return {name,label,cat:CATEGORY,pal,loopSeconds,restartOnSelect:true,
    fn(u,v,t,aspect=9/16){
      if(t!==lastTime){
        const phase=fr(t/loopSeconds);
        const sway=Math.sin(TAU*phase);
        const beat=.5+.5*Math.cos(TAU*phase*4);
        const fill=cue.fill(phase,beat);
        show={phase,sway,fill,trim:cue.trim?.(fill,phase)??0,
          ridge:angle+.075*sway,beams:(cue.beams??0)*fill,curtain:(cue.curtain??0)*fill,
          lattice:(cue.lattice??0)*fill,helmet:cue.helmet*fill,
          suits:cue.suits ? sm(.32,.62,fill) : 0,
          raiseLeft:cue.suits ? sm(.31,.45,phase)*sm(.84,.69,phase) : 0,
          raiseRight:cue.suits ? sm(.42,.56,phase)*sm(.95,.78,phase) : 0};
        lastTime=t;
      }

      const scale=cue.zoom+.022*show.sway;
      const stageAspect=Math.min(aspect,.73);
      const fit=Math.min(1,1.44*stageAspect);
      const screenX=u*2.08/(scale*fit);
      const focalDepth=Math.max(.42,1+screenX*perspective);
      const x=screenX/focalDepth+cue.offset;
      const y=((2*v/stageAspect-cue.height)/scale+tilt*screenX)/focalDepth;
      return view(x,y,show,cue);
    }
  };
}

export const alive2007=[
  createScene('alive-robot-rock','Robot Rock',12,{
    seconds:8,zoom:.72,offset:0,height:-.19,angle:0,beams:.56,curtain:.23,lattice:.47,helmet:.81,
    fill:(phase,beat)=>.34+.43*chase(0,phase,.70)+.16*beat,
    trim:(fill,phase)=>.29+fill*.53+.14*chase(.25,phase,.18),
    face:(x,y,{phase,fill})=>.078+fill*(.65*chase(1-y,phase,.18)
      +.20*stripe(Math.abs(x)-.83,.037)),
  }),
  createScene('alive-technologic','Technologic',10,{
    seconds:6,zoom:1.07,offset:.28,height:.02,angle:-.55,perspective:.24,tilt:.29,
    beams:.34,curtain:.50,lattice:.65,helmet:.69,
    fill:(_phase,beat)=>.57+.24*beat,
    trim:fill=>.32*fill,
    face:(x,y,{phase,fill})=>{
      const col=Math.floor((x+2)*12);
      const cell=y*14;
      const blocks=chase(Math.floor(cell)/14+h2(col,9),phase*2,.37);
      const scan=chase((x+2)*.68,phase,.18);
      return .09+fill*(.56*blocks*sm(.06,.13,fr(cell))*sm(.95,.82,fr(cell))+.34*scan);
    },
  }),
  createScene('alive-around-the-world','Around the World',1,{
    seconds:8,zoom:3.06,offset:.002,height:1.01,angle:-.10,
    beams:.47,curtain:.76,lattice:.92,helmet:1.24,
    fill:(phase,beat)=>.62+.13*Math.sin(TAU*phase)+.13*beat,
    trim:fill=>.38*fill,
    face:(x,y,{phase,fill,sway})=>{
      const dx=x+.28*sway;
      const dy=y-.42;
      const radius=Math.hypot(dx*.76,dy);
      const rings=stripe(fr(radius*3-phase*2)-.5,.12);
      const orbit=stripe(radius-.43,.022)*chase(Math.atan2(dy,dx)/TAU,phase,.31);
      return .105+fill*(.68*rings+.68*orbit+.11*sm(.88,.10,radius));
    },
  }),
  createScene('alive-one-more-time','One More Time',2,{
    seconds:8,zoom:.98,offset:0,height:.01,view:fromBehind,helmet:.92,
    fill:(phase,beat)=>.58+.23*chase(.42,phase,.46)+.15*beat,
  }),
  createScene('alive-red-encore','Red Encore',17,{
    seconds:12,zoom:2.26,offset:-.09,height:.66,angle:.34,perspective:-.23,tilt:-.41,
    beams:.09,curtain:.22,lattice:.60,helmet:.32,suits:true,
    fill:(phase,beat)=>.25+.70*sm(.05,.38,phase)*sm(.98,.76,phase)+.036*beat,
    trim:(fill,phase)=>.08+.26*fill+.55*chase(.17,phase,.45),
    face:(x,y,{phase,fill})=>{
      const pulse=chase((1-y)*.57+Math.abs(x)*.16,phase,.29);
      const paths=stripe(Math.abs(x)-.88,.024)+.55*stripe(fr(y*5)-.50,.072);
      return .033+.36*fill*pulse+.59*paths*pulse;
    },
  }),
];
