// Le garde forestier : modèle humain articulé, déplacements, caméra à la troisième personne.
import {THREE,S,clamp,lerp,damp,angDiff,V} from './core.js';
import {H,pushOut,zoneAt,ENV,FADE_TGT,FADE_R,SITES,WR} from './world.js';
import {burst,shakeOffset,SND} from './fx.js';

/* ---------- modèle ---------- */
const M=(c,r=.85,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const BASE={skin:M('#d4a07a',.7),shirt:M('#56623a'),vest:M('#7a6440',.9),pants:M('#3c3a30'),boot:M('#2a1d14',.7),hat:M('#8a7448'),band:M('#3a2a18'),hair:M('#3a2618'),tank:M('#b0342a',.45,.3),metal:M('#9aa2aa',.35,.8),hose:M('#1c1c1c',.6),badge:M('#e2b840',.3,.9)};
function part(geo,mat,x=0,y=0,z=0,parent){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;if(parent)parent.add(m);return m}
const cap=(r,l)=>new THREE.CapsuleGeometry(r,l,4,10);
function limb(parent,x,y,z,r1,l1,r2,l2,m1,m2,endGeo,endMat,endOff){
  const a=new THREE.Group();a.position.set(x,y,z);parent.add(a);part(cap(r1,l1),m1,0,-(l1/2+r1*.6),0,a);
  const b=new THREE.Group();b.position.set(0,-(l1+r1*1.2),0);a.add(b);part(cap(r2,l2),m2,0,-(l2/2+r2*.6),0,b);
  if(endGeo)part(endGeo,endMat,endOff[0],endOff[1]-(l2+r2*1.2),endOff[2],b);return{a,b}}
const PAL={};function palette(o){const k=JSON.stringify(o);if(PAL[k])return PAL[k];const m={...BASE};for(const n of['skin','shirt','vest','pants','hat','hair'])if(o[n]&&o[n]!=='none')m[n]=M(o[n],n==='skin'?.7:.85);return PAL[k]=m}
// o : couleurs (skin, shirt, vest, pants, hat, hair), tank:false pour un PNJ sans réservoir, hat:'none' sans chapeau
export function buildRanger(o={}){const MAT=palette(o);
  const root=new THREE.Group(),hips=new THREE.Group();hips.position.y=.96;root.add(hips);
  const chest=new THREE.Group();hips.add(chest);
  part(new THREE.CylinderGeometry(.2,.17,.22,12),MAT.pants,0,0,0,hips);
  part(cap(.21,.36),MAT.shirt,0,.36,0,chest);const vest=part(new THREE.CylinderGeometry(.235,.2,.42,12,1,true),MAT.vest,0,.4,0,chest);vest.material=MAT.vest.clone();vest.material.side=THREE.DoubleSide;
  part(new THREE.SphereGeometry(.035,8,6),MAT.badge,-.11,.52,.2,chest);
  // réservoir d'eau dorsal + tuyau
  if(o.tank!==false){part(new THREE.CylinderGeometry(.13,.13,.5,14),MAT.tank,0,.42,-.28,chest);part(new THREE.SphereGeometry(.13,12,8),MAT.tank,0,.67,-.28,chest);part(new THREE.CylinderGeometry(.03,.03,.08,8),MAT.metal,0,.78,-.28,chest);}
  const neck=new THREE.Group();neck.position.y=.66;chest.add(neck);part(new THREE.CylinderGeometry(.06,.07,.1,8),MAT.skin,0,.04,0,neck);
  const head=new THREE.Group();head.position.y=.2;neck.add(head);const hg=new THREE.SphereGeometry(.135,16,12);hg.scale(1,1.12,1.05);part(hg,MAT.skin,0,0,0,head);
  part(new THREE.SphereGeometry(.14,14,10,0,Math.PI*2,0,1.3),MAT.hair,0,.02,-.01,head);part(new THREE.SphereGeometry(.025,6,5),MAT.skin,0,-.01,.14,head);
  for(const sx of[-1,1])part(new THREE.SphereGeometry(.016,6,5),MAT.band,sx*.05,.03,.125,head);
  // chapeau de ranger
  if(o.hat!=='none'){  part(new THREE.CylinderGeometry(.3,.3,.02,20),MAT.hat,0,.12,0,head);part(new THREE.CylinderGeometry(.12,.15,.16,14),MAT.hat,0,.2,0,head);part(new THREE.CylinderGeometry(.152,.152,.035,14),MAT.band,0,.14,0,head);}
  const arms=[],legs=[];
  for(const sx of[-1,1]){arms.push(limb(chest,sx*.3,.56,0,.065,.24,.055,.22,MAT.shirt,MAT.skin,new THREE.SphereGeometry(.06,8,6),MAT.skin,[0,-.03,0]));
    legs.push(limb(hips,sx*.11,-.05,0,.085,.32,.07,.3,MAT.pants,MAT.pants,new THREE.BoxGeometry(.13,.1,.28),MAT.boot,[0,-.02,.05]))}
  // lance à eau dans la main droite
  const nozzle=new THREE.Group();nozzle.position.set(0,-.3,.04);arms[1].b.add(nozzle);part(new THREE.CylinderGeometry(.025,.03,.32,8),MAT.metal,0,0,.12,nozzle).rotation.x=Math.PI/2;
  nozzle.visible=o.tank!==false;const tip=new THREE.Object3D();tip.position.set(0,0,.3);nozzle.add(tip);
  return{root,hips,chest,neck,head,arms,legs,nozzle,tip,ph:0,t:0,blink:0};
}
export function animRanger(R,dt,spd,o={}){R.t+=dt;const run=spd>4.2,A=clamp(spd/3.4,0,1)*(run?.95:.6);R.ph+=dt*(run?spd*1.5:spd*2.1);const s=Math.sin(R.ph),c=Math.cos(R.ph);
  const L=R.legs,Ar=R.arms;let hipY=.96,lean=run?.18:spd>.3?.05:0;
  if(o.sit){hipY=.62;for(const l of L){l.a.rotation.x=damp(l.a.rotation.x,-1.35,10,dt);l.b.rotation.x=damp(l.b.rotation.x,1.25,10,dt)}lean=.25}
  else if(o.air){L[0].a.rotation.x=damp(L[0].a.rotation.x,-.6,10,dt);L[1].a.rotation.x=damp(L[1].a.rotation.x,.25,10,dt);L[0].b.rotation.x=damp(L[0].b.rotation.x,.9,10,dt);L[1].b.rotation.x=damp(L[1].b.rotation.x,.5,10,dt)}
  else if(o.crouch){hipY=.62;for(const l of L){l.a.rotation.x=damp(l.a.rotation.x,-1.1,10,dt);l.b.rotation.x=damp(l.b.rotation.x,1.9,10,dt)}lean=.45}
  else for(let i=0;i<2;i++){const ss=i?-s:s,cc=i?-c:c;L[i].a.rotation.x=damp(L[i].a.rotation.x,-ss*A,18,dt);L[i].b.rotation.x=damp(L[i].b.rotation.x,Math.max(0,cc)*A*1.4+(spd<.2?.04:0),18,dt)}
  hipY-=!o.air&&!o.crouch?Math.abs(c)*.04*A:0;R.hips.position.y=damp(R.hips.position.y,hipY,14,dt);
  R.chest.rotation.x=damp(R.chest.rotation.x,lean+(o.spray?-.05:0),8,dt);R.chest.rotation.y=Math.sin(R.ph)*.08*A;
  // respiration et regard
  const br=1+Math.sin(R.t*(run?6:2))*.012;R.chest.scale.set(br,1,br);R.head.rotation.y=damp(R.head.rotation.y,o.look||0,4,dt);R.head.rotation.x=damp(R.head.rotation.x,o.dig?.5:-lean*.6,6,dt);
  // bras
  if(o.spray){Ar[1].a.rotation.x=damp(Ar[1].a.rotation.x,-1.35,14,dt);Ar[1].b.rotation.x=damp(Ar[1].b.rotation.x,-.1,14,dt);Ar[0].a.rotation.x=damp(Ar[0].a.rotation.x,-1.1,14,dt);Ar[0].a.rotation.z=damp(Ar[0].a.rotation.z,-.45,10,dt);Ar[0].b.rotation.x=damp(Ar[0].b.rotation.x,-.6,10,dt);
    R.nozzle.rotation.x=damp(R.nozzle.rotation.x,1.45,14,dt);R.nozzle.rotation.y=Math.sin(R.t*5)*.12}
  else if(o.dig){const k=Math.sin(R.t*9);for(const a of Ar){a.a.rotation.x=damp(a.a.rotation.x,-1.2+k*.5,16,dt);a.b.rotation.x=damp(a.b.rotation.x,-.4,12,dt);a.a.rotation.z=0}R.nozzle.rotation.x=damp(R.nozzle.rotation.x,0,8,dt)}
  else if(o.sit){for(const a of Ar){a.a.rotation.x=damp(a.a.rotation.x,-1.05,10,dt);a.b.rotation.x=damp(a.b.rotation.x,-.35,10,dt);a.a.rotation.z=damp(a.a.rotation.z,(a===Ar[0]?1:-1)*-.25+(o.steer||0)*.2,8,dt)}R.nozzle.rotation.x=0}
  else if(o.climb){const k=Math.sin(R.t*7);Ar[0].a.rotation.x=-2.4+k*.4;Ar[1].a.rotation.x=-2.4-k*.4;L[0].a.rotation.x=-.8+k*.5;L[1].a.rotation.x=-.8-k*.5}
  else{for(let i=0;i<2;i++){const ss=i?s:-s;Ar[i].a.rotation.x=damp(Ar[i].a.rotation.x,ss*A*.9+(o.air?-.9:0),14,dt);Ar[i].a.rotation.z=damp(Ar[i].a.rotation.z,(i?-1:1)*(.08+(o.air?.4:0)),10,dt);Ar[i].b.rotation.x=damp(Ar[i].b.rotation.x,-.25-A*.6,12,dt)}R.nozzle.rotation.x=damp(R.nozzle.rotation.x,0,8,dt);R.nozzle.rotation.y=0}
}

/* ---------- joueur ---------- */
export function newPlayer(){const st=SITES.station;return{pos:V(st.x+4,H(st.x+4,st.z+6),st.z+6),vel:V(),vy:0,air:false,yaw:Math.PI,hp:100,st:100,water:100,alive:true,mode:'normal',spray:false,dig:0,tower:null,stepT:0,zone:'foret',fallY:0}}
let R=null;
export function initPlayer(){R=buildRanger();S.scene.add(R.root);S.P.vis=R}
export function placeRider(pos,yaw,pitch,roll,dt,steer){R.root.position.copy(pos);R.root.rotation.set(0,yaw,0);R.root.rotateX(-pitch);R.root.rotateZ(roll);animRanger(R,dt,0,{sit:true,steer})}
export function nozzleWorld(){const v=V();R.tip.getWorldPosition(v);return v}
export function updatePlayer(dt,inp){const P=S.P;let spd=0;
  if(P.tower){const t=P.tower;P.pos.set(t.x,t.top,t.z);P.vel.set(0,0,0);P.spray=false;
    R.root.position.copy(P.pos);R.root.rotation.y=P.yaw=damp(P.yaw,camYaw+Math.PI,3,dt);animRanger(R,dt,0,{look:0});return 0}
  const dig=P.dig>0;
  let mx=inp.mx,mz=inp.mz;const ml=Math.hypot(mx,mz);if(ml>1){mx/=ml;mz/=ml}
  const fwdX=-Math.sin(camYaw),fwdZ=-Math.cos(camYaw),rgX=-fwdZ,rgZ=fwdX;let dx=fwdX*mz+rgX*mx,dz=fwdZ*mz+rgZ*mx;
  const pond=SITES.pond,inPond=Math.hypot(P.pos.x-pond.x,P.pos.z-pond.z)<pond.r;
  const sprint=inp.sprint&&P.st>5&&ml>.1&&!P.spray;let tgt=(sprint?7.2:inp.walk?1.8:3.6)*Math.min(1,ml);if(inPond)tgt*=.55;tgt*=1-(ENV.snow||0)*.25;if(P.spray)tgt*=.45;if(dig||P.hp<=0)tgt=0;
  if(sprint)P.st=Math.max(0,P.st-dt*16);else P.st=Math.min(100,P.st+dt*(ml>.1?9:18)*(S.staMult||1));
  const desired=V(dx,0,dz).normalize().multiplyScalar(tgt);const acc=P.air?2.5:12;P.vel.x=damp(P.vel.x,desired.x,acc,dt);P.vel.z=damp(P.vel.z,desired.z,acc,dt);
  spd=Math.hypot(P.vel.x,P.vel.z);
  if(P.spray){const a=Math.atan2(fwdX,fwdZ);P.yaw+=angDiff(P.yaw,a)*Math.min(1,dt*10)}else if(spd>.3)P.yaw+=angDiff(P.yaw,Math.atan2(P.vel.x,P.vel.z))*Math.min(1,dt*10);
  if(inp.act.has('jump')&&!P.air&&!dig){P.air=true;P.vy=6.2;P.fallY=P.pos.y}
  P.pos.x+=P.vel.x*dt;P.pos.z+=P.vel.z*dt;pushOut(P.pos,.4);const r=Math.hypot(P.pos.x,P.pos.z);if(r>WR-5){P.pos.x*=(WR-5)/r;P.pos.z*=(WR-5)/r}
  const gy=H(P.pos.x,P.pos.z)-(inPond?.35:0);
  if(P.air){P.vy-=20*dt;P.pos.y+=P.vy*dt;if(P.pos.y<=gy){P.pos.y=gy;P.air=false;burst(V(P.pos.x,gy+.1,P.pos.z),0x7a6a58,4,2,.3,.4)}}
  else{if(P.pos.y-gy>1.2){P.air=true;P.vy=0}else P.pos.y=damp(P.pos.y,gy,25,dt)}
  P.zone=zoneAt(P.pos.x,P.pos.z);
  if(!P.air&&spd>.8){P.stepT-=dt*spd;if(P.stepT<=0){P.stepT=1.6;SND.step();if(P.zone==='montagnes'&&P.pos.y>38)burst(V(P.pos.x,P.pos.y+.1,P.pos.z),0xeef2f8,2,1.5,.25,.4)}}
  R.root.position.copy(P.pos);R.root.rotation.y=P.yaw;animRanger(R,dt,P.air?0:spd,{air:P.air,spray:P.spray,dig,crouch:dig});
  return spd}

/* ---------- caméra ---------- */
let camYaw=0,camPitch=.32,camDist=6.2,lastDrag=-9,fov=58;const camT=V();
export function camInput(dx,dy,touch){const k=(touch?.008:.005)*(S.binoc?.25:1);camYaw-=dx*k;camPitch=clamp(camPitch+dy*k,-.15,1.2);lastDrag=S.time}
export function camZoom(d){camDist=clamp(camDist+d,3,14)}
export function setCamYaw(a){camYaw=a}
export function updateCamera(dt,spd){const P=S.P,tw=P.tower;R.root.visible=!tw&&!S.binoc;
  // jumelles : vue à la première personne, fort zoom
  if(S.binoc){const hx=P.pos.x,hy=P.pos.y+1.65,hz=P.pos.z,p=clamp(camPitch-.32,-.5,.6);S.camera.position.set(hx,hy,hz);S.camera.lookAt(hx-Math.sin(camYaw)*Math.cos(p)*10,hy-Math.sin(p)*10,hz-Math.cos(camYaw)*Math.cos(p)*10);fov=damp(fov,16,6,dt);S.camera.fov=fov;S.camera.updateProjectionMatrix();FADE_TGT.value.set(hx,hy,hz);FADE_R.value=.1;camT.copy(P.pos);return}
  // en haut de la tour : vue à la première personne pour guetter la fumée
  if(tw){const hx=P.pos.x,hy=P.pos.y+1.65,hz=P.pos.z,p=clamp(camPitch-.12,-.5,.6);S.camera.position.set(hx,hy,hz);S.camera.lookAt(hx-Math.sin(camYaw)*Math.cos(p)*10,hy-Math.sin(p)*10,hz-Math.cos(camYaw)*Math.cos(p)*10);
    fov=damp(fov,62,4,dt);S.camera.fov=fov;S.camera.updateProjectionMatrix();FADE_TGT.value.set(hx,hy,hz);FADE_R.value=.1;camT.copy(P.pos);return}if(camT.distanceTo(P.pos)>25)camT.copy(P.pos);
  camT.x=damp(camT.x,P.pos.x,12,dt);camT.z=damp(camT.z,P.pos.z,12,dt);camT.y=damp(camT.y,P.pos.y+1.55,8,dt);
  if(!tw&&spd>2&&S.time-lastDrag>(P.quad?.6:1.5)&&!P.air&&!P.spray)camYaw+=angDiff(camYaw,P.yaw+Math.PI)*Math.min(1,dt*(P.quad?3.2:1.2));
  let dist=tw?Math.max(camDist,9):P.quad?Math.max(camDist,7.5):camDist,pitch=tw?Math.max(camPitch,.45):camPitch;
  for(let t=.12;t<=1.001;t+=.08){const px=camT.x+Math.sin(camYaw)*Math.cos(pitch)*dist*t,pz=camT.z+Math.cos(camYaw)*Math.cos(pitch)*dist*t,py=camT.y+Math.sin(pitch)*dist*t;if(H(px,pz)+.5>py){dist*=Math.max(.3,t-.1);break}}
  const cx=camT.x+Math.sin(camYaw)*Math.cos(pitch)*dist,cz=camT.z+Math.cos(camYaw)*Math.cos(pitch)*dist,cy=Math.max(camT.y+Math.sin(pitch)*dist,H(cx,cz)+.5);
  const tf=(tw?50:58)+(P.quad?clamp((spd-8)/12,0,1)*12:clamp((spd-4)/3,0,1)*7);fov=damp(fov,tf,4,dt);if(Math.abs(S.camera.fov-fov)>.05){S.camera.fov=fov;S.camera.updateProjectionMatrix()}
  const look=V(camT.x,camT.y+.15,camT.z);S.camera.position.set(cx,cy,cz).add(shakeOffset());S.camera.lookAt(look);FADE_TGT.value.copy(look);FADE_R.value=tw?1.5:2.4}
export function camForward(){return V(-Math.sin(camYaw),0,-Math.cos(camYaw))}
