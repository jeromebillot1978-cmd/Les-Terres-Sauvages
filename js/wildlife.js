// Animaux en liberté (paisibles) : faune sauvage, bêtes des fermes, oiseaux en vol, carnet d'observation.
import {THREE,S,toast,clamp,damp,angDiff,V,RR,mulberry32} from './core.js';
import {H,SITES,WR,zoneAt,pushOut,pathDist,ENV} from './world.js';
import {stat} from './progress.js';
import {animalSnd} from './fx.js';
import {buildQuad,buildBird} from './models.js';

const SPEC={
  cerf:{name:'Cerf',zones:['foret','paturages'],n:14,herd:3,walk:1.4,run:9,fear:16,snd:null},
  lapin:{name:'Lapin',zones:['paturages','foret'],n:16,herd:1,walk:.8,run:6.5,fear:7,hop:1},
  sanglier:{name:'Sanglier',zones:['foret'],n:8,herd:2,walk:1.1,run:6,fear:10,snd:'grunt'},
  renard:{name:'Renard',zones:['foret','paturages'],n:6,herd:1,walk:1.6,run:7.5,fear:12},
  ours:{name:'Ours brun',zones:['montagnes'],n:3,herd:1,walk:1,run:4,fear:9,snd:'roar',sc:1.2},
  mouton:{name:'Mouton',farm:[SITES.pastA,SITES.pastB,SITES.fold],n:16,herd:4,walk:.7,run:4,fear:4,snd:'bleat'},
  chevre:{name:'Chèvre',farm:[SITES.goatPen],n:5,herd:5,walk:.8,run:4.5,fear:3.5,snd:'bleat'},
  vache:{name:'Vache',farm:[SITES.paddock,SITES.ranch],n:9,herd:3,walk:.6,run:3,fear:3,snd:'moo'},
  cheval:{name:'Cheval',farm:[SITES.paddock,SITES.ranch],n:5,herd:2,walk:1,run:7,fear:5,snd:'neigh'},
  poule:{name:'Poule',farm:[SITES.henhouse,SITES.farm],n:10,herd:5,walk:.5,run:3,fear:3,bird:1,snd:'cluck'},
  canard:{name:'Canard',farm:[SITES.pond],n:6,herd:6,walk:.4,run:2.5,fear:4,bird:1,snd:'quack'},
};
export const WL={seen:[]};const ANIMALS=[];const FLOCKS=[];
function spot(rr,s){for(let t=0;t<200;t++){let x,z;if(s.farm){const f=s.farm[Math.floor(rr()*s.farm.length)],r=(f.r||12)*.7*Math.sqrt(rr()),a=rr()*6.28;x=f.x+Math.cos(a)*r;z=f.z+Math.sin(a)*r}else{const a=rr()*6.283,r=25+Math.sqrt(rr())*(WR-35);x=Math.cos(a)*r;z=Math.sin(a)*r;if(!s.zones.includes(zoneAt(x,z)))continue;if(Math.hypot(x-SITES.station.x,z-SITES.station.z)<30)continue}
  const p=V(x,0,z);pushOut(p,.8);return[p.x,p.z]}return[0,0]}
export function wildInit(){const rr=mulberry32(321);S.animals=ANIMALS;
  const qf=S.Q.trees<.6?.5:S.Q.trees<.9?.75:1;for(const[k,s]of Object.entries(SPEC)){let left=Math.max(2,Math.round(s.n*qf));while(left>0){const[hx,hz]=spot(rr,s);const g=Math.min(left,s.herd);for(let i=0;i<g;i++){const v=s.bird?buildBird(k):buildQuad(k,s.sc||1);
    const x=hx+RR(-3,3),z=hz+RR(-3,3);v.root.position.set(x,H(x,z),z);S.scene.add(v.root);ANIMALS.push({k,s,v,pos:V(x,H(x,z),z),home:V(hx,0,hz),yaw:RR(0,6.28),state:'graze',t:RR(1,6),tgt:V(x,0,z),spd:0,sndT:RR(5,30)})}left-=g}}
  // oiseaux en vol au-dessus de la vallée
  const bm=new THREE.MeshBasicMaterial({color:0x1a1a1a,side:THREE.DoubleSide});const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.15,0,0,-.15,.6,0,0],3));
  for(let f=0;f<4;f++){const birds=[];const c={x:RR(-200,200),z:RR(-200,200),r:RR(30,70),h:RR(30,55),sp:RR(.08,.16)*(f%2?1:-1),a:RR(0,6),birds};
    for(let i=0;i<7;i++){const b=new THREE.Group();const L=new THREE.Mesh(wg,bm),Rr=new THREE.Mesh(wg,bm);Rr.scale.x=-1;b.add(L,Rr);b.userData={L,R:Rr,o:V(RR(-4,4),RR(-1.5,1.5),RR(-4,4)),ph:RR(0,6)};S.scene.add(b);birds.push(b)}FLOCKS.push(c)}}
export function wildTick(dt){const P=S.P,ps=P.pos,loud=P.quad?Math.abs(S.QD?.speed||0)>3:P.vel&&Math.hypot(P.vel.x,P.vel.z)>5;
  for(const a of ANIMALS){const dx=a.pos.x-ps.x,dz=a.pos.z-ps.z,d=Math.hypot(dx,dz);const vis=d<170;a.v.root.visible=vis;if(!vis)continue;if(d>110&&Math.random()>.2)continue;
    const s=a.s,fear=s.fear*(loud?1.8:1)*(P.quad?1.4:1);
    // carnet d'observation
    if(d<14&&!WL.seen.includes(a.k)){WL.seen.push(a.k);toast(`Nouvelle espèce observée : ${s.name} (${WL.seen.length}/${Object.keys(SPEC).length})`,'gold');S.onSpecies&&S.onSpecies(a.k)}
    if(d<14&&a.apDay!==ENV.nights){a.apDay=ENV.nights;stat('approach')}
    if(d<fear&&a.state!=='flee'){a.state='flee';a.t=RR(2.5,4.5);if(s.snd&&d<30)animalSnd(s.snd,a.pos)}
    a.t-=dt;let tgtSpd=0;
    if(a.state==='flee'){const ang=Math.atan2(dx,dz);a.yaw+=angDiff(a.yaw,ang)*Math.min(1,dt*6);tgtSpd=s.run;if(a.t<=0&&d>fear*1.2){a.state='graze';a.t=RR(2,6)}}
    else if(a.state==='walk'){const tx=a.tgt.x-a.pos.x,tz=a.tgt.z-a.pos.z;a.yaw+=angDiff(a.yaw,Math.atan2(tx,tz))*Math.min(1,dt*3);tgtSpd=s.walk;if(Math.hypot(tx,tz)<1||a.t<=0){a.state='graze';a.t=RR(3,9)}}
    else{if(a.t<=0){a.state='walk';a.t=RR(4,10);const r=(s.farm?6:14),an=RR(0,6.28);a.tgt.set(a.home.x+Math.cos(an)*r*Math.sqrt(Math.random()),0,a.home.z+Math.sin(an)*r*Math.sqrt(Math.random()))}}
    a.spd=damp(a.spd,tgtSpd,4,dt);a.pos.x+=Math.sin(a.yaw)*a.spd*dt;a.pos.z+=Math.cos(a.yaw)*a.spd*dt;pushOut(a.pos,.5);
    // les bêtes de ferme restent près de chez elles, la faune ne quitte pas la vallée
    const hr=Math.hypot(a.pos.x-a.home.x,a.pos.z-a.home.z),lim=s.farm?22:70;if(hr>lim){a.pos.x=a.home.x+(a.pos.x-a.home.x)*lim/hr;a.pos.z=a.home.z+(a.pos.z-a.home.z)*lim/hr;if(a.state==='flee')a.yaw+=Math.PI*.5}
    const r=Math.hypot(a.pos.x,a.pos.z);if(r>WR-8){a.pos.x*=(WR-8)/r;a.pos.z*=(WR-8)/r}
    a.pos.y=H(a.pos.x,a.pos.z)-(a.k==='canard'&&Math.hypot(a.pos.x-SITES.pond.x,a.pos.z-SITES.pond.z)<SITES.pond.r?.12:0);
    a.v.root.position.copy(a.pos);a.v.root.rotation.y=a.yaw;a.v.anim(dt,a.spd,{graze:a.state==='graze'&&a.k!=='renard',alert:a.state==='graze'&&d<fear*1.6,flee:a.state==='flee'});
    a.sndT-=dt;if(a.sndT<=0){a.sndT=RR(12,40);if(s.snd&&d<35)animalSnd(s.snd,a.pos)}}
  for(const f of FLOCKS){f.a+=f.sp*dt;const cx=f.x+Math.cos(f.a)*f.r,cz=f.z+Math.sin(f.a)*f.r,yaw=f.a+(f.sp>0?0:Math.PI);
    for(const b of f.birds){const u=b.userData,fl=Math.sin(S.time*9+u.ph)*.6;b.position.set(cx+u.o.x,f.h+u.o.y+Math.sin(S.time*.7+u.ph),cz+u.o.z);b.rotation.y=-yaw;u.L.rotation.z=fl;u.R.rotation.z=-fl}}}
export function wildMap(g,edge){const P=S.P;for(const a of ANIMALS){if(Math.abs(a.pos.x-P.pos.x)+Math.abs(a.pos.z-P.pos.z)>120)continue;const[x,y]=edge(a.pos.x,a.pos.z);g.fillStyle=a.s.farm?'rgba(240,230,210,.8)':'rgba(200,150,90,.9)';g.beginPath();g.arc(x,y,2.4,0,7);g.fill()}}
export const wildList=()=>Object.entries(SPEC).map(([k,s])=>({name:s.name,seen:WL.seen.includes(k)}));
export const speciesTotal=()=>Object.keys(SPEC).length;
export function wildSave(){return WL.seen.slice()}
export function wildLoad(d){WL.seen=Array.isArray(d)?d:[]}
