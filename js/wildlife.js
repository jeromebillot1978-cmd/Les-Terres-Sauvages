// Animaux en liberté : besoins (faim, soif, repos), territoires et points d'intérêt, petits, réactions au bruit et aux feux,
// comportements propres à chaque espèce, et animaux à secourir (blessés, malades, piégés, égarés).
import {THREE,S,toast,clamp,damp,angDiff,V,RR,mulberry32} from './core.js';
import {H,SITES,WR,zoneAt,pushOut,ENV,nightAmt,inTallGrass} from './world.js';
import {animalSnd,burst,SND} from './fx.js';
import {buildQuad,buildBird} from './models.js';
import {stat} from './progress.js';

// act : 'jour', 'nuit' ou 'aube' (actif à l'aube et au crépuscule)
const SPEC={
  cerf:{name:'Cerf',zones:['foret','paturages'],n:14,herd:3,walk:1.4,run:9,fear:16,act:'aube',young:1},
  lapin:{name:'Lapin',zones:['paturages','foret'],n:16,herd:1,walk:.8,run:6.5,fear:7,act:'aube',hide:1},
  sanglier:{name:'Sanglier',zones:['foret'],n:8,herd:2,walk:1.1,run:6,fear:10,snd:'grunt',act:'nuit',young:1,root:1},
  renard:{name:'Renard',zones:['foret','paturages'],n:6,herd:1,walk:1.6,run:7.5,fear:12,act:'nuit',curious:1},
  ours:{name:'Ours brun',zones:['montagnes'],n:3,herd:1,walk:1,run:3.2,fear:9,snd:'roar',sc:1.2,act:'jour',calm:1},
  mouton:{name:'Mouton',farm:[SITES.pastA,SITES.pastB,SITES.fold],n:16,herd:4,walk:.7,run:4,fear:4,snd:'bleat',act:'jour',young:1},
  chevre:{name:'Chèvre',farm:[SITES.goatPen],n:5,herd:5,walk:.8,run:4.5,fear:3.5,snd:'bleat',act:'jour',young:1},
  vache:{name:'Vache',farm:[SITES.paddock,SITES.ranch],n:9,herd:3,walk:.6,run:3,fear:3,snd:'moo',act:'jour',young:1},
  cheval:{name:'Cheval',farm:[SITES.paddock,SITES.ranch],n:5,herd:2,walk:1,run:7,fear:5,snd:'neigh',act:'jour'},
  poule:{name:'Poule',farm:[SITES.henhouse,SITES.farm],n:10,herd:5,walk:.5,run:3,fear:3,bird:1,snd:'cluck',act:'jour'},
  canard:{name:'Canard',farm:[SITES.pond],n:6,herd:6,walk:.4,run:2.5,fear:4,bird:1,snd:'quack',act:'jour'},
};
export const WL={seen:[],rescued:0};const ANIMALS=[];const FLOCKS=[];
const awake=(s)=>{const n=nightAmt(),d=ENV.day,dusk=Math.min(Math.abs(d-.45),Math.abs(d-.02),Math.abs(d-1.02))<.07;return s.act==='nuit'?n>.4||dusk:s.act==='aube'?dusk||n<.3||n>.6:n<.5};
function spot(rr,s){for(let t=0;t<200;t++){let x,z;if(s.farm){const f=s.farm[Math.floor(rr()*s.farm.length)],r=(f.r||12)*.7*Math.sqrt(rr()),a=rr()*6.28;x=f.x+Math.cos(a)*r;z=f.z+Math.sin(a)*r}else{const a=rr()*6.283,r=25+Math.sqrt(rr())*(WR-35);x=Math.cos(a)*r;z=Math.sin(a)*r;if(!s.zones.includes(zoneAt(x,z)))continue;if(Math.hypot(x-SITES.station.x,z-SITES.station.z)<30)continue}
  const p=V(x,0,z);pushOut(p,.8);return[p.x,p.z]}return[0,0]}
function nearZone(x,z,zone,R,rr){for(let t=0;t<40;t++){const a=rr()*6.28,r=8+rr()*R,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(Math.hypot(px,pz)<WR-10&&zoneAt(px,pz)===zone)return V(px,0,pz)}return V(x+(rr()-.5)*20,0,z+(rr()-.5)*20)}
function waterFor(a){let best=null,bd=1e9;const c=[{x:SITES.pond.x,z:SITES.pond.z},...(S.farmWaters||[])];for(const w of c){const d=Math.hypot(w.x-a.home.x,w.z-a.home.z);if(d<bd){bd=d;best=w}}return bd<140?V(best.x,0,best.z):null}
function make(k,s,x,z,home,young=false){const v=s.bird?buildBird(k):buildQuad(k,(s.sc||1)*(young?.55:1));const y=H(x,z);v.root.position.set(x,y,z);S.scene.add(v.root);
  const a={k,s,v,pos:V(x,y,z),home,yaw:RR(0,6.28),state:'graze',t:RR(1,6),tgt:V(x,0,z),spd:0,sndT:RR(5,30),food:RR(.4,1),water:RR(.4,1),energy:RR(.5,1),young,mother:null,lie:0};ANIMALS.push(a);return a}
export function wildInit(){const rr=mulberry32(321);S.animals=ANIMALS;const qf=S.Q.trees<.6?.5:S.Q.trees<.9?.75:1;
  for(const[k,s]of Object.entries(SPEC)){let left=Math.max(2,Math.round(s.n*qf));while(left>0){const[hx,hz]=spot(rr,s);const g=Math.min(left,s.herd),home=V(hx,0,hz);
    // points d'intérêt du territoire : où manger, où se reposer
    const feed=s.farm?home.clone():s.zones.includes('paturages')&&k!=='renard'?nearZone(hx,hz,'paturages',90,rr):home.clone(),rest=s.farm?home.clone():nearZone(hx,hz,s.zones[0]==='montagnes'?'montagnes':'foret',30,rr);
    let first=null;for(let i=0;i<g;i++){const a=make(k,s,hx+RR(-3,3),hz+RR(-3,3),home);a.feed=feed;a.rest=rest;if(!first)first=a}
    if(s.young&&rr()<.45){const b=make(k,s,hx+1,hz+1,home,true);b.feed=feed;b.rest=rest;b.mother=first}left-=g}}
  for(const a of ANIMALS)a.drinkAt=waterFor(a);
  const bm=new THREE.MeshBasicMaterial({color:0x1a1a1a,side:THREE.DoubleSide});const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.15,0,0,-.15,.6,0,0],3));
  for(let f=0;f<4;f++){const birds=[];const c={x:RR(-200,200),z:RR(-200,200),r:RR(30,70),h:RR(30,55),sp:RR(.08,.16)*(f%2?1:-1),a:RR(0,6),birds};
    for(let i=0;i<7;i++){const b=new THREE.Group();const L=new THREE.Mesh(wg,bm),Rr=new THREE.Mesh(wg,bm);Rr.scale.x=-1;b.add(L,Rr);b.userData={L,R:Rr,o:V(RR(-4,4),RR(-1.5,1.5),RR(-4,4)),ph:RR(0,6)};S.scene.add(b);birds.push(b)}FLOCKS.push(c)}}

// retour de la faune quand la vallée se rétablit
export function wildExtra(n){const rr=Math.random;for(let i=0;i<n;i++){const k=['cerf','lapin','renard','sanglier','cerf','lapin'][i%6],s=SPEC[k],[hx,hz]=spot(rr,s),home=V(hx,0,hz);const a=make(k,s,hx,hz,home);a.feed=s.zones.includes('paturages')&&k!=='renard'?nearZone(hx,hz,'paturages',90,rr):home.clone();a.rest=nearZone(hx,hz,'foret',30,rr);a.drinkAt=waterFor(a)}}
/* ---------- bruits : course, quad, arrosage, tonnerre ---------- */
const NOISE=[];export function noise(x,z,r,t=1.5){NOISE.push({x,z,r,t})}
function goTo(a,p,t,then){a.state='walk';a.tgt.set(p.x+RR(-3,3),0,p.z+RR(-3,3));a.t=t;a.then=then}
function decide(a){const s=a.s;a.then=null;
  if(a.mother&&!a.mother.rescue){a.state='walk';a.tgt.set(a.mother.pos.x+RR(-1.5,1.5),0,a.mother.pos.z+RR(-1.5,1.5));a.t=RR(1,2);return}
  if((ENV.snow>.5||ENV.storm>.6)&&!s.farm&&s.act!=='nuit'){if(Math.hypot(a.pos.x-a.rest.x,a.pos.z-a.rest.z)>6)goTo(a,a.rest,40,'rest');else{a.state='rest';a.t=RR(15,30)}return}
  if(!awake(s)){if(Math.hypot(a.pos.x-a.rest.x,a.pos.z-a.rest.z)>6)goTo(a,a.rest,40,'sleep');else{a.state='sleep';a.t=RR(20,40)}return}
  if(a.water<.35&&a.drinkAt){goTo(a,a.drinkAt,60,'drink');return}
  if(a.energy<.3){goTo(a,a.rest,40,'rest');return}
  if(a.food<.6||Math.random()<.5){if(Math.hypot(a.pos.x-a.feed.x,a.pos.z-a.feed.z)>(s.farm?8:14))goTo(a,a.feed,50,'graze');else{a.state='graze';a.t=RR(5,12)}return}
  const an=RR(0,6.28),r=s.farm?6:12;a.state='walk';a.tgt.set(a.feed.x+Math.cos(an)*r,0,a.feed.z+Math.sin(an)*r);a.t=RR(5,10);a.then='graze'}
export function wildTick(dt){const P=S.P,ps=P.pos,qs=P.quad?Math.abs(S.QD?.speed||0):0,run=!P.quad&&P.vel&&Math.hypot(P.vel.x,P.vel.z)>5;
  if(qs>3)noise(ps.x,ps.z,18+qs*1.6,.3);if(run)noise(ps.x,ps.z,22,.3);if(P.spray)noise(ps.x,ps.z,14,.3);
  for(let i=NOISE.length-1;i>=0;i--){NOISE[i].t-=dt;if(NOISE[i].t<=0)NOISE.splice(i,1)}
  const fires=S.fireList?S.fireList():[];
  for(const a of ANIMALS){const dx=a.pos.x-ps.x,dz=a.pos.z-ps.z,d=Math.hypot(dx,dz);const vis=d<170;a.v.root.visible=vis&&!a.hidden;if(!vis&&!a.rescue)continue;if(d>110&&Math.random()>.2&&!a.rescue)continue;
    const s=a.s;a.food=clamp(a.food-dt*.004+(a.state==='graze'?dt*.03:0),0,1);a.water=clamp(a.water-dt*.003+(a.state==='drink'?dt*.06:0),0,1);a.energy=clamp(a.energy-dt*.002+(a.state==='rest'||a.state==='sleep'?dt*.025:0),0,1);
    if(a.hidden){a.hideT-=dt;if(a.hideT<=0)a.hidden=false;continue}
    let obs=d<14;if(!obs&&S.binoc&&d<90&&S.camFwd){const f=S.camFwd();obs=(dx*f.x+dz*f.z)/d>.975}
    if(obs&&a.apDay!==ENV.nights){a.apDay=ENV.nights;stat('approach')}
    if(obs&&!WL.seen.includes(a.k)){WL.seen.push(a.k);toast(`Nouvelle espèce observée : ${s.name} (${WL.seen.length}/${Object.keys(SPEC).length})`,'gold');S.onSpecies&&S.onSpecies(a.k)}
    // situations de secours : l'animal ne se comporte plus normalement
    if(a.rescue){rescueTick(a,dt,d);continue}
    // menaces : joueur, bruits, incendies
    let threat=null;const babyNear=ANIMALS.some(b=>b.mother===a&&Math.abs(b.pos.x-ps.x)<10&&Math.abs(b.pos.z-ps.z)<10);
    const fear=s.fear*(babyNear?1.6:1)*(a.young?1.3:1);
    if(d<fear)threat={x:ps.x,z:ps.z};
    for(const n of NOISE)if(Math.hypot(a.pos.x-n.x,a.pos.z-n.z)<n.r*(s.calm?.4:1)){threat=threat||{x:n.x,z:n.z};break}
    for(const f of fires)if(Math.hypot(a.pos.x-f.x,a.pos.z-f.z)<30+f.int*15){threat={x:f.x,z:f.z,fire:1};break}
    // le renard curieux s'approche d'un garde immobile
    if(s.curious&&!threat&&d<22&&d>8&&!P.quad&&Math.hypot(P.vel.x,P.vel.z)<.3&&a.state!=='sleep'&&a.state!=='curious'){a.state='curious';a.t=4}
    if(threat&&a.state!=='flee'&&a.state!=='walkaway'){if(s.calm&&!threat.fire&&d>4){a.state='walkaway';a.t=4}else{a.state='flee';a.t=RR(2.5,4.5)+(threat.fire?4:0);a.from=threat;if(s.snd&&d<30)animalSnd(s.snd,a.pos);
      if(s.hide&&!threat.fire&&inTallGrass(a.pos.x,a.pos.z)){a.hidden=true;a.hideT=RR(5,9);a.v.root.visible=false;continue}}}
    else if(!threat&&babyNear&&a.state!=='flee'&&a.state!=='alert'){a.state='alert';a.t=1.5;if(s.snd)animalSnd(s.snd,a.pos)}
    a.t-=dt;let tgtSpd=0,lie=0;
    if(a.state==='flee'){const f=a.from||{x:ps.x,z:ps.z},ang=Math.atan2(a.pos.x-f.x,a.pos.z-f.z)+(s.hide?Math.sin(S.time*6)*.6:0);a.yaw+=angDiff(a.yaw,ang)*Math.min(1,dt*6);tgtSpd=s.run*(a.young?.9:1);if(a.t<=0&&!threat){a.state='alert';a.t=RR(2,4)}}
    else if(a.state==='walkaway'){a.yaw+=angDiff(a.yaw,Math.atan2(dx,dz))*Math.min(1,dt*2);tgtSpd=s.walk*1.4;if(a.t<=0)decide(a)}
    else if(a.state==='curious'){a.yaw+=angDiff(a.yaw,Math.atan2(-dx,-dz))*Math.min(1,dt*3);tgtSpd=d>9?s.walk:0;if(a.t<=0)decide(a)}
    else if(a.state==='alert'){a.yaw+=angDiff(a.yaw,Math.atan2(-dx,-dz))*Math.min(1,dt*2);if(a.t<=0)decide(a)}
    else if(a.state==='walk'){const tx=a.tgt.x-a.pos.x,tz=a.tgt.z-a.pos.z;a.yaw+=angDiff(a.yaw,Math.atan2(tx,tz))*Math.min(1,dt*3);tgtSpd=s.walk*(a.young?1.2:1);
      if(Math.hypot(tx,tz)<1.2||a.t<=0){if(a.then){a.state=a.then;a.then=null;a.t=a.state==='sleep'?RR(20,40):a.state==='rest'?RR(10,20):a.state==='drink'?RR(5,9):RR(6,12)}else decide(a)}}
    else{if(a.state==='rest'||a.state==='sleep')lie=1;if(a.t<=0)decide(a)}
    a.lie=damp(a.lie,lie,3,dt);a.spd=damp(a.spd,tgtSpd,4,dt);a.pos.x+=Math.sin(a.yaw)*a.spd*dt;a.pos.z+=Math.cos(a.yaw)*a.spd*dt;pushOut(a.pos,.5);clampHome(a);
    place(a,dt,{graze:(a.state==='graze'||a.state==='drink')&&a.k!=='renard',alert:a.state==='alert'||a.state==='curious',flee:a.state==='flee'});
    if(s.root&&a.state==='graze'&&Math.random()<dt*2)burst(V(a.pos.x+Math.sin(a.yaw)*.8,a.pos.y+.1,a.pos.z+Math.cos(a.yaw)*.8),0x5a4632,2,1.5,.2,.4);
    a.sndT-=dt;if(a.sndT<=0){a.sndT=RR(12,40);if(s.snd&&d<35&&a.state!=='sleep')animalSnd(s.snd,a.pos)}}
  for(const f of FLOCKS){f.a+=f.sp*dt;const cx=f.x+Math.cos(f.a)*f.r,cz=f.z+Math.sin(f.a)*f.r,yaw=f.a+(f.sp>0?0:Math.PI);
    for(const b of f.birds){const u=b.userData,fl=Math.sin(S.time*9+u.ph)*.6;b.position.set(cx+u.o.x,f.h+u.o.y+Math.sin(S.time*.7+u.ph),cz+u.o.z);b.rotation.y=-yaw;u.L.rotation.z=fl;u.R.rotation.z=-fl}}}
function clampHome(a){const s=a.s,hr=Math.hypot(a.pos.x-a.home.x,a.pos.z-a.home.z),lim=a.rescue==='lost'?999:s.farm?24:90;if(hr>lim){a.pos.x=a.home.x+(a.pos.x-a.home.x)*lim/hr;a.pos.z=a.home.z+(a.pos.z-a.home.z)*lim/hr;if(a.state==='flee')a.yaw+=Math.PI*.5}
  const r=Math.hypot(a.pos.x,a.pos.z);if(r>WR-8){a.pos.x*=(WR-8)/r;a.pos.z*=(WR-8)/r}}
function place(a,dt,o){a.pos.y=H(a.pos.x,a.pos.z)-(a.k==='canard'&&Math.hypot(a.pos.x-SITES.pond.x,a.pos.z-SITES.pond.z)<SITES.pond.r?.12:0);
  a.v.root.position.copy(a.pos);a.v.root.rotation.y=a.yaw;a.v.anim(dt,a.spd,o);
  // couché (repos, sommeil, blessure) : le corps descend et les pattes se replient
  if(a.lie>.02&&!a.s.bird){const h=(a.v.v?.h||.5)*(a.v.root.scale.x||1);a.v.root.position.y-=h*.6*a.lie;a.v.root.rotation.z=a.lie*.16;if(a.v.legs)for(const l of a.v.legs)l.piv.rotation.x=(l.front?-1.2:1.3)*a.lie}else a.v.root.rotation.z=0}

/* ---------- secours ---------- */
const netMat=new THREE.MeshBasicMaterial({color:0x7a6a4a,wireframe:true});
function marker(a,col){const s=new THREE.Mesh(new THREE.OctahedronGeometry(.25,0),new THREE.MeshBasicMaterial({color:col}));S.scene.add(s);a.mark=s}
function pick(list){return list[Math.floor(Math.random()*list.length)]}
export function startRescue(type,near){const P=S.P;let a=null;
  if(type==='lost'){a=pick(ANIMALS.filter(x=>!x.rescue&&!x.young&&['mouton','chevre','vache','poule'].includes(x.k)));if(!a)return null;const an=Math.random()*6.28,r=RR(70,110);a.pos.set(a.home.x+Math.cos(an)*r,0,a.home.z+Math.sin(an)*r)}
  else{const free=ANIMALS.filter(x=>!x.rescue&&!x.s.farm&&!x.young&&x.k!=='ours');a=near?free.sort((p,q)=>Math.hypot(p.pos.x-near.x,p.pos.z-near.z)-Math.hypot(q.pos.x-near.x,q.pos.z-near.z))[0]:pick(free);if(!a)return null;
    if(near){const an=Math.random()*6.28;a.pos.set(near.x+Math.cos(an)*14,0,near.z+Math.sin(an)*14)}else{const an=Math.random()*6.28,r=RR(60,130);a.pos.set(P.pos.x+Math.cos(an)*r,0,P.pos.z+Math.sin(an)*r)}}
  const rr=Math.hypot(a.pos.x,a.pos.z);if(rr>WR-15){a.pos.x*=(WR-15)/rr;a.pos.z*=(WR-15)/rr}pushOut(a.pos,1);
  a.rescue=type;a.state='down';a.hidden=false;a.v.root.visible=true;a.spd=0;a.following=false;
  if(type==='trapped'){const n=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),netMat);n.scale.set(1.1,.7,1.3);S.scene.add(n);a.net=n}
  marker(a,type==='sick'?0x8ad060:type==='lost'?0xf2c230:0xff4a3a);return a}
function rescueTick(a,dt){const P=S.P,t=a.rescue;
  if(t==='lost'){if(a.following){const dx=P.pos.x-a.pos.x,dz=P.pos.z-a.pos.z,dd=Math.hypot(dx,dz);a.yaw+=angDiff(a.yaw,Math.atan2(dx,dz))*Math.min(1,dt*4);a.spd=damp(a.spd,dd>3?Math.min(a.s.run,dd*.9):0,4,dt);
      if(Math.hypot(a.pos.x-a.home.x,a.pos.z-a.home.z)<12){endRescue(a,`L’animal égaré (${a.s.name.toLowerCase()}) est rentré à la ferme !`,50);return}}else a.spd=damp(a.spd,0,3,dt);
    a.pos.x+=Math.sin(a.yaw)*a.spd*dt;a.pos.z+=Math.cos(a.yaw)*a.spd*dt;pushOut(a.pos,.5);a.lie=damp(a.lie,0,3,dt);place(a,dt,{alert:!a.following})}
  else{a.spd=0;a.lie=damp(a.lie,t==='trapped'?0:1,3,dt);place(a,dt,{});if(t==='trapped'){a.v.root.position.x+=Math.sin(S.time*20)*.03;a.net.position.copy(a.pos).add(V(0,.5,0))}
    if(t==='sick'&&Math.random()<dt*1.5)burst(V(a.pos.x,a.pos.y+.8,a.pos.z),0x9ad070,2,.6,.25,1,-1);if(t==='injured'&&Math.random()<dt)burst(V(a.pos.x,a.pos.y+.4,a.pos.z),0x8a1a1a,1,.4,.12,.8,6)}
  if(a.mark){a.mark.position.set(a.pos.x,a.pos.y+2.4+Math.sin(S.time*3)*.15,a.pos.z);a.mark.rotation.y+=dt*2}}
function endRescue(a,msg,xp){a.rescue=null;a.following=false;if(a.mark){S.scene.remove(a.mark);a.mark=null}if(a.net){S.scene.remove(a.net);a.net=null}a.state='flee';a.from={x:S.P.pos.x,z:S.P.pos.z};a.t=3;a.lie=0;WL.rescued++;stat('rescue');SND.chime();S.onRescue&&S.onRescue(msg,xp)}
export function wildContext(P){for(const a of ANIMALS){if(!a.rescue)continue;const d=Math.hypot(P.pos.x-a.pos.x,P.pos.z-a.pos.z);if(d>2.8)continue;const kit=(S.SV.inv.trousse||0)>0,n=a.s.name.toLowerCase();
    if(a.rescue==='injured'||a.rescue==='sick')return{k:'heal',a,l:kit?`Soigner l’animal ${a.rescue==='sick'?'malade':'blessé'} (${n}) — 1 trousse (E)`:'Il faut une trousse vétérinaire : la vétérinaire du poste en donne'};
    if(a.rescue==='trapped')return{k:'free',a,l:`Libérer l’animal du piège (${n}) (E)`};
    if(a.rescue==='lost'&&!a.following)return{k:'lead',a,l:`Ramener l’animal égaré (${n}) à sa ferme (E)`}}return null}
export function wildUse(c){const a=c.a;
  if(c.k==='heal'){if(!(S.SV.inv.trousse>0)){toast('Il te faut une trousse vétérinaire. La vétérinaire du poste t’en donne.','warn');return null}return{hold:2.5,done(){S.SV.inv.trousse--;endRescue(a,`Tu as soigné l’animal (${a.s.name.toLowerCase()}) !`,60)}}}
  if(c.k==='free')return{hold:2,done(){endRescue(a,`L’animal (${a.s.name.toLowerCase()}) est libéré du piège !`,50)}};
  if(c.k==='lead'){a.following=true;toast('Il te suit. Ramène-le près de sa ferme (cercle doré sur la carte).');return{hold:0,done(){}}}return null}
export const activeRescues=()=>ANIMALS.filter(a=>a.rescue);
export function wildMap(g,edge){const P=S.P;for(const a of ANIMALS){if(a.rescue){const[x,y]=edge(a.pos.x,a.pos.z);g.fillStyle=a.rescue==='lost'?'#f2c230':a.rescue==='sick'?'#8ad060':'#ff4a3a';g.fillRect(x-2,y-6,4,12);g.fillRect(x-6,y-2,12,4);if(a.following){const[hx,hy]=edge(a.home.x,a.home.z);g.strokeStyle='#f2c230';g.lineWidth=2;g.beginPath();g.arc(hx,hy,8,0,7);g.stroke()}continue}
  if(a.hidden||Math.abs(a.pos.x-P.pos.x)+Math.abs(a.pos.z-P.pos.z)>120)continue;const[x,y]=edge(a.pos.x,a.pos.z);g.fillStyle=a.s.farm?'rgba(240,230,210,.8)':'rgba(200,150,90,.9)';g.beginPath();g.arc(x,y,a.young?1.6:2.4,0,7);g.fill()}}
export const wildList=()=>Object.entries(SPEC).map(([k,s])=>({name:s.name,seen:WL.seen.includes(k)}));
export const speciesTotal=()=>Object.keys(SPEC).length;
export function wildSave(){return{seen:WL.seen.slice(),rescued:WL.rescued}}
export function wildLoad(d){if(Array.isArray(d)){WL.seen=d;return}if(d){WL.seen=d.seen||[];WL.rescued=d.rescued||0}}
