// Quad tout-terrain et courses chronométrées à points de passage.
import {THREE,S,toast,clamp,lerp,damp,angDiff,V} from './core.js';
import {H,SITES,WR,pushOut,zoneAt} from './world.js';
import {SND,burst,shake} from './fx.js';
import {placeRider} from './ranger.js';

const $=id=>document.getElementById(id);
export const QD={pos:null,yaw:0,speed:0,pitch:0,roll:0,steer:0,g:null,wheels:[],best:{},medals:{}};
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.6,...o});
function part(geo,mat,x,y,z,p){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;p.add(m);return m}
function buildQuad(){const g=new THREE.Group(),body=new THREE.Group();g.add(body);const red=M(0x2f6a3a,{metalness:.3,roughness:.45}),dark=M(0x1c1c1c,{roughness:.8}),chrome=M(0xb8c0c8,{metalness:.9,roughness:.25}),seat=M(0x2a2420,{roughness:.9});
  part(new THREE.BoxGeometry(.9,.35,1.7),dark,0,.55,0,body);part(new THREE.BoxGeometry(1.2,.22,.7),red,0,.8,.75,body);part(new THREE.BoxGeometry(1.2,.22,.7),red,0,.8,-.75,body);
  part(new THREE.BoxGeometry(.5,.18,.8),seat,0,.86,-.1,body);part(new THREE.BoxGeometry(.6,.3,.4),red,0,.86,.48,body);
  const hb=part(new THREE.CylinderGeometry(.03,.03,.9,8),chrome,0,1.12,.55,body);hb.rotation.z=Math.PI/2;part(new THREE.CylinderGeometry(.03,.03,.32,8),chrome,0,.98,.55,body);
  const lamp=part(new THREE.SphereGeometry(.09,10,8),new THREE.MeshStandardMaterial({color:0xfff3c8,emissive:0xffe0a0,emissiveIntensity:1.2}),0,.85,1.12,body);lamp.castShadow=false;
  const wg=new THREE.CylinderGeometry(.36,.36,.3,16);wg.rotateZ(Math.PI/2);const wheels=[];
  for(const[x,z]of[[-.68,.7],[.68,.7],[-.68,-.7],[.68,-.7]]){const w=new THREE.Group();w.position.set(x,.36,z);g.add(w);const t=part(wg,dark,0,0,0,w);part(new THREE.CylinderGeometry(.16,.16,.32,10).rotateZ(Math.PI/2),chrome,0,0,0,w);for(let i=0;i<6;i++){const k=part(new THREE.BoxGeometry(.32,.06,.08),dark,0,0,0,w);k.rotation.x=i*Math.PI/3;k.position.set(0,Math.cos(i*Math.PI/3)*.36,Math.sin(i*Math.PI/3)*.36)}wheels.push(w)}
  S.scene.add(g);QD.g=g;QD.body=body;QD.wheels=wheels}

/* ---------- circuits ---------- */
export const TRACKS=[
  {id:'foret',name:'Circuit de la forêt',pts:[[-38,4],[-68,-24],[-64,-66],[-32,-96],[8,-82],[46,-62],[22,-28],[-38,4]],medals:[95,125,170]},
  {id:'paturages',name:'Circuit des pâturages',pts:[[0,118],[44,124],[84,160],[48,206],[-18,178],[-74,196],[-112,150],[-62,112],[0,118]],medals:[100,135,180]},
  {id:'montagne',name:'Circuit des cimes',pts:[[-24,-168],[28,-196],[90,-214],[146,-190],[124,-242],[42,-262],[-32,-232],[-24,-168]],medals:[110,150,200]},
];
const RINGS=[];let race=null;
function ringMesh(col){const g=new THREE.Group();const t=new THREE.Mesh(new THREE.TorusGeometry(4.2,.22,8,40),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.8,transparent:true,opacity:.85}));t.position.y=4.2;g.add(t);
  for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,4.4,8),new THREE.MeshStandardMaterial({color:0x3a3a3a}));p.position.set(s*4.2,2.2,0);g.add(p)}g.visible=false;S.scene.add(g);return g}
function buildTracks(){for(const t of TRACKS){t.pts=t.pts.map(([x,z])=>{const r=Math.hypot(x,z);return r>WR-12?[x*(WR-12)/r,z*(WR-12)/r]:[x,z]});const[x,z]=t.pts[0];
  // panneau de départ
  const g=new THREE.Group(),y=H(x,z);g.position.set(x,y,z);S.scene.add(g);const c=document.createElement('canvas');c.width=256;c.height=128;const k=c.getContext('2d');k.fillStyle='#16301e';k.fillRect(0,0,256,128);k.strokeStyle='#f2c230';k.lineWidth=5;k.strokeRect(4,4,248,120);k.fillStyle='#fff';k.textAlign='center';k.font='bold 22px Georgia';k.fillText('COURSE DE QUAD',128,48);k.font='19px Georgia';k.fillText(t.name.replace('Circuit ',''),128,84);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.3,.08),new THREE.MeshStandardMaterial({map:tex,roughness:.8}));sp.position.set(-5,2.4,0);g.add(sp);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,2.4,8),new THREE.MeshStandardMaterial({color:0x5a4a3a}));pole.position.set(-5,1.2,0);g.add(pole);
  const a=Math.atan2(t.pts[1][0]-x,t.pts[1][1]-z);g.rotation.y=a;t.start={x,z,yaw:a};t.ring=ringMesh(0x58c374);t.ring.visible=true;t.ring.position.set(x,y,z);t.ring.rotation.y=a}
  for(let i=0;i<2;i++)RINGS.push(ringMesh(i?0x8aa0b0:0xf2c230))}
export function quadInit(){buildQuad();const st=SITES.station;QD.pos=V(st.x-7,H(st.x-7,st.z+8),st.z+8);QD.yaw=Math.PI/2;buildTracks();placeQuad(0)}
function placeQuad(dt){QD.g.position.copy(QD.pos);QD.g.rotation.set(0,QD.yaw,0);QD.g.rotateX(-QD.pitch);QD.g.rotateZ(QD.roll);
  const spin=QD.speed*dt/.36;QD.wheels.forEach((w,i)=>{w.children.forEach(c=>c.rotation.x+=spin);if(i<2)w.rotation.y=QD.steer*.45})}
export function bringQuad(){const P=S.P;QD.pos.set(P.pos.x+Math.sin(P.yaw+1.6)*3,0,P.pos.z+Math.cos(P.yaw+1.6)*3);QD.pos.y=H(QD.pos.x,QD.pos.z);QD.yaw=P.yaw;QD.speed=0;placeQuad(0);toast('Le quad est garé à côté de toi.')}
export function quadContext(P){if(P.quad)return{k:'quadOff',l:race?'Abandonner la course (E)':'Descendre du quad (E)'};if(Math.hypot(P.pos.x-QD.pos.x,P.pos.z-QD.pos.z)<2.6)return{k:'quadOn',l:'Monter sur le quad (E)'};return null}
export function quadUse(c){const P=S.P;if(c.k==='quadOn'){P.quad=true;P.spray=false;S.onQuad&&S.onQuad('on');toast('En selle ! Avance et tourne pour piloter. Passe dans l’arche verte d’un circuit pour lancer une course.');return true}
  if(c.k==='quadOff'){if(race){race=null;hideRings();toast('Course abandonnée.','warn')}P.quad=false;P.pos.set(QD.pos.x+Math.cos(QD.yaw)*1.6,0,QD.pos.z-Math.sin(QD.yaw)*1.6);P.pos.y=H(P.pos.x,P.pos.z);P.vel.set(0,0,0);return true}return false}
function hideRings(){RINGS.forEach(r=>r.visible=false);TRACKS.forEach(t=>t.ring.visible=true);$('race').classList.add('hide')}
function showNext(){const t=race.t,i=race.i,p=t.pts[i],q=t.pts[Math.min(i+1,t.pts.length-1)],y=H(p[0],p[1]);RINGS[0].visible=true;RINGS[0].position.set(p[0],y,p[1]);RINGS[0].rotation.y=Math.atan2(p[0]-t.pts[i-1][0],p[1]-t.pts[i-1][1]);
  if(i+1<t.pts.length){RINGS[1].visible=true;RINGS[1].position.set(q[0],H(q[0],q[1]),q[1]);RINGS[1].rotation.y=Math.atan2(q[0]-p[0],q[1]-p[1])}else RINGS[1].visible=false}
const fmt=s=>{const m=Math.floor(s/60),r=s-m*60;return `${m}:${r<10?'0':''}${r.toFixed(1)}`};

/* ---------- conduite ---------- */
export function updateQuad(dt,inp,addRep){const P=S.P;let thr=clamp(inp.mz,-1,1),st=clamp(inp.mx,-1,1);if(race&&race.cd>0)thr=0;
  const zn=zoneAt(QD.pos.x,QD.pos.z),pond=SITES.pond,inW=Math.hypot(QD.pos.x-pond.x,QD.pos.z-pond.z)<pond.r,snow=zn==='montagnes'&&QD.pos.y>38;
  const top=(inp.sprint?22:17)*(S.quadBoost||1)*(QD.broken?.18:1)*(inW?.4:1)*(snow?.85:1),grip=snow?2.2:inW?1.5:4;
  if(thr>0)QD.speed+=thr*(QD.speed<0?14:9)*dt;else if(thr<0)QD.speed+=thr*(QD.speed>0?16:6)*dt;else QD.speed=damp(QD.speed,0,1.2,dt);
  // pente : ralentit en montée, accélère en descente
  const fx=Math.sin(QD.yaw),fz=Math.cos(QD.yaw),hF=H(QD.pos.x+fx*1.1,QD.pos.z+fz*1.1),hB=H(QD.pos.x-fx*1.1,QD.pos.z-fz*1.1),slope=(hF-hB)/2.2;QD.speed-=slope*9*dt;
  QD.speed=clamp(QD.speed,-6,top);QD.steer=damp(QD.steer,st,8,dt);
  const turn=QD.steer*clamp(Math.abs(QD.speed)/5,0,1)*(1.9-clamp(Math.abs(QD.speed)/30,0,.8))*Math.sign(QD.speed||1);QD.yaw-=turn*dt;
  const nx=QD.pos.x+Math.sin(QD.yaw)*QD.speed*dt,nz=QD.pos.z+Math.cos(QD.yaw)*QD.speed*dt;const p=V(nx,0,nz);const hit=pushOut(p,1.1);
  if(hit&&Math.abs(QD.speed)>6){shake(.4);SND.dig();QD.speed*=.35;burst(V(p.x,QD.pos.y+.6,p.z),0x7a6a58,8,3,.4,.6)}else if(hit)QD.speed*=.8;
  const r=Math.hypot(p.x,p.z);if(r>WR-6){p.x*=(WR-6)/r;p.z*=(WR-6)/r;QD.speed*=.6}QD.pos.x=p.x;QD.pos.z=p.z;
  const gy=H(QD.pos.x,QD.pos.z)-(inW?.25:0);QD.pos.y=damp(QD.pos.y,gy,14,dt);
  const rx=Math.cos(QD.yaw),rz=-Math.sin(QD.yaw),hL=H(QD.pos.x-rx*.7,QD.pos.z-rz*.7),hR=H(QD.pos.x+rx*.7,QD.pos.z+rz*.7);
  QD.pitch=damp(QD.pitch,Math.atan2(hF-hB,2.2),8,dt);QD.roll=damp(QD.roll,Math.atan2(hR-hL,1.4)*-1+QD.steer*clamp(QD.speed/20,0,1)*.08,8,dt);
  if(Math.abs(QD.speed)>5&&Math.random()<dt*(grip<3?14:8))burst(V(QD.pos.x-fx*1,QD.pos.y+.2,QD.pos.z-fz*1),snow?0xeef2f8:inW?0xcfe8ff:0x7a6a58,2,2,.35,.5);
  if(QD.broken&&Math.random()<dt*6)burst(V(QD.pos.x,QD.pos.y+1,QD.pos.z),0x3a3a3a,1,.8,.4,1.2,-1);
  placeQuad(dt);P.pos.set(QD.pos.x,QD.pos.y,QD.pos.z);P.yaw=QD.yaw;P.vel.set(0,0,0);
  const seat=V(-Math.sin(QD.yaw)*.15,.32,-Math.cos(QD.yaw)*.15).add(QD.pos);placeRider(seat,QD.yaw,QD.pitch,QD.roll,dt,QD.steer);
  if((QD.eng=(QD.eng||0)-dt)<=0){QD.eng=.09;if(Math.abs(QD.speed)>1)SND.engine&&SND.engine(Math.abs(QD.speed))}
  updRace(dt,addRep);return Math.abs(QD.speed)}
function updRace(dt,addRep){const P=S.P;
  if(!race){for(const t of TRACKS){const s=t.start;if(Math.hypot(QD.pos.x-s.x,QD.pos.z-s.z)<4.5&&Math.abs(QD.speed)<14&&(S.raceCool||0)<=0){race={t,i:1,time:0,cd:3};TRACKS.forEach(o=>o.ring.visible=false);showNext();$('race').classList.remove('hide');$('rN').textContent=t.name;
      QD.speed=0;QD.yaw=s.yaw;toast(`${t.name} : départ dans 3 secondes !`,'gold');SND.beep(700);break}}if(S.raceCool>0)S.raceCool-=dt;return}
  if(race.cd>0){const before=Math.ceil(race.cd);race.cd-=dt;const now=Math.ceil(race.cd);if(now!==before){if(now>0)SND.beep(700);else{SND.beep(1400);toast('Partez !','gold')}}$('rT').textContent=race.cd>0?Math.ceil(race.cd)+'…':'0:00.0';return}
  race.time+=dt;const t=race.t,p=t.pts[race.i];$('rT').textContent=fmt(race.time);$('rC').textContent=`Point ${race.i}/${t.pts.length-1}`;$('rB').textContent=QD.best[t.id]?'Record '+fmt(QD.best[t.id]):'Pas encore de record';
  if(Math.hypot(QD.pos.x-p[0],QD.pos.z-p[1])<5.5){SND.pick();race.i++;
    if(race.i>=t.pts.length){const tm=race.time,best=QD.best[t.id],m=t.medals,medal=tm<=m[0]?'or':tm<=m[1]?'argent':tm<=m[2]?'bronze':null;const rank={or:3,argent:2,bronze:1}[medal]||0,had=QD.medals[t.id]||0;
      if(!best||tm<best)QD.best[t.id]=tm;if(rank>had){QD.medals[t.id]=rank;addRep(rank*30,`Médaille d’${medal} au ${t.name} !`)}
      toast(`Arrivée ! ${fmt(tm)}${medal?` — médaille d’${medal}`:' — essaie de passer sous '+fmt(m[2])+' pour le bronze'}${!best||tm<best?' (nouveau record)':''}`,'gold');SND.chime();
      S.onQuad&&S.onQuad('finish',t.id);race=null;S.raceCool=6;hideRings()}else showNext()}}
export function inRace(){return!!race}
export function raceTarget(){return race&&race.cd<=0?race.t.pts[race.i]:null}
export function quadMap(g,edge){const[x,y]=edge(QD.pos.x,QD.pos.z);if(!S.P.quad){g.fillStyle='#58c374';g.fillRect(x-4,y-3,8,6)}
  for(const t of TRACKS){const[a,b]=edge(t.start.x,t.start.z);g.strokeStyle='#58c374';g.lineWidth=3;g.beginPath();g.arc(a,b,6,0,7);g.stroke();g.fillStyle='#58c374';g.beginPath();g.moveTo(a-2,b-4);g.lineTo(a+4,b);g.lineTo(a-2,b+4);g.fill()}
  const p=raceTarget();if(p){const[a,b]=edge(p[0],p[1]);g.fillStyle='#f2c230';g.beginPath();g.arc(a,b,7+Math.sin(S.time*8)*2,0,7);g.fill()}}
export function quadHud(){const P=S.P;$('spd').classList.toggle('hide',!P.quad);if(P.quad)$('spd').textContent=Math.round(Math.abs(QD.speed)*3.6)+' km/h'}
export function quadSave(){return{x:QD.pos.x,z:QD.pos.z,yaw:QD.yaw,best:QD.best,medals:QD.medals,broken:!!QD.broken}}
export function quadLoad(d){if(!d)return;QD.pos.set(d.x,H(d.x,d.z),d.z);QD.yaw=d.yaw||0;QD.best=d.best||{};QD.medals=d.medals||{};QD.broken=!!d.broken;placeQuad(0)}
