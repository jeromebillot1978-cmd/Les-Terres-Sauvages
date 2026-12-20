// Survie : faim, chaleur, ressources (bois, pierres, baies), feux de camp, cabane à construire.
import {THREE,S,toast,clamp,V,RR,mulberry32} from './core.js';
import {H,SITES,ENV,WR,zoneAt,pathDist,addCol,T,nightAmt} from './world.js';
import {SND,burst} from './fx.js';
import {stat} from './progress.js';
import {give} from './craft.js';

const $=id=>document.getElementById(id);
export const SV={food:100,heat:100,inv:{bois:0,pierre:0,baie:0,trousse:1},cabin:null,camps:[]};
export const COST={feu:{bois:4,pierre:3},cabane:[{bois:8,pierre:6,label:'Fondations'},{bois:14,pierre:0,label:'Murs'},{bois:10,pierre:4,label:'Toit'}]};
const NAMES={bois:'bois',pierre:'pierres',baie:'baies'};
const ctex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
const flameTex=ctex(64,128,(g)=>{const gr=g.createRadialGradient(32,92,2,32,80,46);gr.addColorStop(0,'rgba(255,250,210,1)');gr.addColorStop(.3,'rgba(255,190,60,.95)');gr.addColorStop(.65,'rgba(230,80,20,.6)');gr.addColorStop(1,'rgba(120,20,0,0)');g.fillStyle=gr;g.beginPath();g.moveTo(32,4);g.bezierCurveTo(54,50,62,96,32,124);g.bezierCurveTo(2,96,10,50,32,4);g.fill()});
const mesh=(geo,mat,x,y,z,parent)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;(parent||S.scene).add(m);return m};

/* ---------- ressources au sol ---------- */
const RES=[];
function buildResources(){const rr=mulberry32(555),woodM=new THREE.MeshStandardMaterial({map:T('bois_grange',1),color:0x9a8060,roughness:1}),stoneM=new THREE.MeshStandardMaterial({map:T('roche',1),color:0x9a968e,roughness:1}),
  leafM=new THREE.MeshStandardMaterial({color:0x2f5a2a,roughness:.9}),berryM=new THREE.MeshStandardMaterial({color:0xb0182a,roughness:.35,emissive:0x300008}),logG=new THREE.CylinderGeometry(.08,.09,.9,7),stG=new THREE.DodecahedronGeometry(.18,0),bushG=new THREE.IcosahedronGeometry(.55,1),berG=new THREE.SphereGeometry(.05,6,5);
  const want={bois:70,pierre:45,baie:34};let id=0;
  for(const k of['bois','pierre','baie']){let n=0;for(let t=0;t<4000&&n<want[k];t++){const a=rr()*6.283,r=20+Math.sqrt(rr())*(WR-30),x=Math.cos(a)*r,z=Math.sin(a)*r,zn=zoneAt(x,z),y=H(x,z);
      if(k!=='pierre'&&zn!=='foret'&&zn!=='paturages')continue;if(k==='pierre'&&zn!=='montagnes'&&zn!=='foret')continue;if(y>46||pathDist(x,z)<2.5||Math.hypot(x-SITES.pond.x,z-SITES.pond.z)<SITES.pond.r+2)continue;
      const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rr()*6;
      if(k==='bois')for(let i=0;i<3;i++){const l=mesh(logG,woodM,(i-1)*.17,.09+(i===1?.12:0),0,g);l.rotation.x=Math.PI/2}
      else if(k==='pierre')for(let i=0;i<3;i++){const s=mesh(stG,stoneM,(rr()-.5)*.4,.1,(rr()-.5)*.4,g);s.scale.setScalar(.7+rr()*.6)}
      else{const b=mesh(bushG,leafM,0,.45,0,g);b.scale.set(1,.8,1);for(let i=0;i<14;i++){const a2=rr()*6.28,h=rr()*.7;mesh(berG,berryM,Math.cos(a2)*.5*(1-h*.4),.2+h*.6,Math.sin(a2)*.5*(1-h*.4),g).castShadow=false}}
      S.scene.add(g);RES.push({id:id++,k,x,z,g,back:0});n++}}}

/* ---------- feux de camp ---------- */
let warmLight=null;
function makeCamp(x,z,fuel=180){const y=H(x,z),g=new THREE.Group();g.position.set(x,y,z);S.scene.add(g);const st=new THREE.MeshStandardMaterial({map:T('roche',1),roughness:1}),wd=new THREE.MeshStandardMaterial({color:0x4a3220,roughness:.9});
  for(let i=0;i<9;i++){const a=i/9*6.28;mesh(new THREE.DodecahedronGeometry(.17,0),st,Math.cos(a)*.6,.08,Math.sin(a)*.6,g)}
  for(let i=0;i<4;i++){const l=mesh(new THREE.CylinderGeometry(.05,.06,.8,6),wd,0,.22,0,g);l.rotation.set(.9,i*Math.PI/2,0)}
  const fl=[];for(let i=0;i<4;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:flameTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));s.userData.ph=RR(0,6);g.add(s);fl.push(s)}
  const c={x,z,g,fl,fuel};SV.camps.push(c);addCol(x,z,.6);return c}
function updCamps(dt){let near=null,nd=1e9;const P=S.P;
  for(const c of SV.camps){c.fuel-=dt;const on=c.fuel>0;const k=clamp(c.fuel/60,.35,1);
    c.fl.forEach((s,i)=>{s.visible=on;if(!on)return;const f=.85+Math.sin(S.time*13+s.userData.ph)*.15;s.position.set(Math.sin(i*1.7)*.12,.45*f*k+.15,Math.cos(i*2.3)*.12);s.scale.set(.7*f*k,1.3*f*k,1)});
    const d=Math.hypot(P.pos.x-c.x,P.pos.z-c.z);if(on&&d<nd){nd=d;near=c}if(on&&Math.random()<dt*3)burst(V(c.x,c.g.position.y+.9,c.z),0x9a948c,1,.6,.35,1.6,-1)}
  if(!warmLight){warmLight=new THREE.PointLight(0xff9a48,0,18,1.7);warmLight.castShadow=false;S.scene.add(warmLight)}
  if(near&&nd<40){warmLight.position.set(near.x,near.g.position.y+1,near.z);warmLight.intensity=(4+nightAmt()*14)*(.85+Math.sin(S.time*15)*.15)}else warmLight.intensity=0;return nd}

/* ---------- cabane ---------- */
S.redrawCabin=()=>drawCabin();
function drawCabin(){const c=SV.cabin;if(c.g)S.scene.remove(c.g);const y=H(c.x,c.z),g=new THREE.Group();g.position.set(c.x,y,c.z);g.rotation.y=c.rot;S.scene.add(g);c.g=g;
  const W=new THREE.MeshStandardMaterial({map:T('bois_grange',1),color:0xa08a6a,roughness:.95}),log=new THREE.MeshStandardMaterial({color:0x6a4a2e,roughness:.9});
  if(c.stage===0){for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]])mesh(new THREE.BoxGeometry(.3,.3,.3),log,sx*1.8,.15,sz*1.4,g);const ln=mesh(new THREE.BoxGeometry(3.8,.06,3),new THREE.MeshBasicMaterial({color:0xf2c230,transparent:true,opacity:.35}),0,.05,0,g);ln.castShadow=false;return}
  mesh(new THREE.BoxGeometry(4,.3,3.2),new THREE.MeshStandardMaterial({map:T('roche',1),roughness:1}),0,.15,0,g);
  if(c.stage>=2){for(let i=0;i<7;i++){const yy=.45+i*.3;for(const s of[-1,1]){const l=mesh(new THREE.CylinderGeometry(.15,.15,4.2,8),log,0,yy,s*1.5,g);l.rotation.z=Math.PI/2;if(!(s===1&&i<5)){}const l2=mesh(new THREE.CylinderGeometry(.15,.15,3.3,8),log,s*1.95,yy+.15,0,g);l2.rotation.x=Math.PI/2}}
    mesh(new THREE.BoxGeometry(.9,1.6,.1),new THREE.MeshStandardMaterial({color:0x2a1a10,roughness:.8}),0,1.1,1.62,g)}
  if(c.stage>=3){for(const s of[-1,1]){const r=mesh(new THREE.BoxGeometry(4.6,.12,2.2),W,0,2.95,s*.85,g);r.rotation.x=s*.62}mesh(new THREE.CylinderGeometry(.12,.12,4.7,8),log,0,3.55,0,g).rotation.z=Math.PI/2;
    const ch=mesh(new THREE.BoxGeometry(.5,1.2,.5),new THREE.MeshStandardMaterial({map:T('roche',1),roughness:1}),1.3,3.3,-.5,g)}
  if(!c.col){c.col=true;for(const dx of[-1.2,0,1.2])addCol(c.x+Math.cos(c.rot)*dx,c.z-Math.sin(c.rot)*dx,1.4)}}
function cabinDoor(){const c=SV.cabin;return{x:c.x+Math.sin(c.rot)*2.6,z:c.z+Math.cos(c.rot)*2.6}}

/* ---------- interface de construction ---------- */
const has=c=>Object.entries(c).every(([k,v])=>k==='label'||SV.inv[k]>=v);
const pay=c=>{for(const[k,v]of Object.entries(c))if(k!=='label')SV.inv[k]-=v};
const costTxt=c=>Object.entries(c).filter(([k,v])=>k!=='label'&&v>0).map(([k,v])=>`${v} ${NAMES[k]}`).join(', ');
export function openBuild(){if(S.state!=='play')return;S.state='build';renderBuild();$('build').classList.remove('hide')}
export function closeBuild(){$('build').classList.add('hide');if(S.state==='build')S.state='play'}
function renderBuild(){const c=SV.cabin,next=!c?COST.cabane[0]:c.stage<3?COST.cabane[c.stage]:null;
  $('bInv').textContent=`Inventaire : ${SV.inv.bois} bois · ${SV.inv.pierre} pierres · ${SV.inv.baie} baies`;
  $('bFeu').disabled=!has(COST.feu);$('bFeuC').textContent=costTxt(COST.feu);
  $('bCab').disabled=!next||(!c&&!has(next));$('bCabC').textContent=!c?`Place les fondations devant toi : ${costTxt(next)}`:next?`Ta cabane est commencée : va devant et appuie sur E pour construire « ${next.label} » (${costTxt(next)})`:'Ta cabane est terminée.';$('bCab').textContent=!c?'Poser':'—';if(c)$('bCab').disabled=true;
  $('bEat').disabled=SV.inv.baie<1}
export function buildClick(k){const P=S.P,fx=P.pos.x+Math.sin(P.yaw)*2.5,fz=P.pos.z+Math.cos(P.yaw)*2.5;
  if(k==='feu'&&has(COST.feu)){pay(COST.feu);makeCamp(fx,fz);SND.crackle();toast('Feu de camp allumé. Reste près de lui pour te réchauffer.','gold');S.onBuild&&S.onBuild('feu');closeBuild()}
  else if(k==='cabane'&&!SV.cabin&&has(COST.cabane[0])){const cx=P.pos.x+Math.sin(P.yaw)*5,cz=P.pos.z+Math.cos(P.yaw)*5;let slope=0;for(const[a,b]of[[2,0],[-2,0],[0,2],[0,-2]])slope=Math.max(slope,Math.abs(H(cx+a,cz+b)-H(cx,cz)));
    if(slope>1.2||Math.hypot(cx-SITES.pond.x,cz-SITES.pond.z)<SITES.pond.r+4){toast('Le terrain est trop en pente ici. Cherche un endroit plat.','warn');return}
    pay(COST.cabane[0]);SV.cabin={x:cx,z:cz,rot:P.yaw+Math.PI,stage:1};drawCabin();SND.dig();toast('Fondations posées ! Récolte du bois pour monter les murs.','gold');S.onBuild&&S.onBuild('cabane');closeBuild()}
  else if(k==='eat'&&SV.inv.baie>0){SV.inv.baie--;SV.food=Math.min(100,SV.food+22);SND.pick();renderBuild()}
  else if(k==='tent'){closeBuild();S.pitchTent&&S.pitchTent()}
  else if(k==='craft'){S.openCraft&&S.openCraft()}
  else if(k==='break'){closeBuild();S.digBreak&&S.digBreak()}
  else if(k==='quad'){S.bringQuad&&S.bringQuad();closeBuild()}
  else if(k==='close')closeBuild()}

/* ---------- interactions et tick ---------- */
export function survContext(P){
  for(const c of SV.camps)if(c.fuel>0&&c.fuel<120&&SV.inv.bois>0&&Math.hypot(P.pos.x-c.x,P.pos.z-c.z)<2.2)return{k:'fuel',c,l:'Ajouter du bois au feu (E)'};
  const cb=SV.cabin;if(cb){const d=cabinDoor();if(Math.hypot(P.pos.x-d.x,P.pos.z-d.z)<2.6){if(cb.stage<3){const n=COST.cabane[cb.stage];return{k:'stage',l:has(n)?`Construire : ${n.label} (E)`:`${n.label} : il faut ${costTxt(n)}`}}return{k:'sleep',l:nightAmt()>.3?'Dormir jusqu’au matin (E)':'Se reposer dans la cabane (E)'}}}
  return null}
export function survUse(c){const P=S.P;
  if(c.k==='fuel'){SV.inv.bois--;c.c.fuel+=90;SND.crackle();toast('Le feu repart.');return true}
  if(c.k==='stage'){const n=COST.cabane[SV.cabin.stage];if(!has(n)){toast(`Il te manque des matériaux : ${costTxt(n)}.`,'warn');return true}pay(n);SV.cabin.stage++;drawCabin();SND.dig();burst(V(SV.cabin.x,P.pos.y+1,SV.cabin.z),0x8a6a48,16,3,.4,.8);
    toast(SV.cabin.stage>=3?'Ta cabane est terminée ! Tu peux y dormir et y sauvegarder.':`${n.label} terminé${n.label==='Fondations'?'es':'s'} !`,'gold');S.onBuild&&S.onBuild('stage');return true}
  if(c.k==='sleep'){S.ad&&S.ad('rest');const night=nightAmt()>.3;if(night){ENV.day=.02;toast('Tu dors à l’abri… Le jour se lève.','gold')}else toast('Tu te reposes un moment.','gold');P.hp=100;P.st=100;SV.heat=100;SV.food=Math.max(0,SV.food-10);S.onBuild&&S.onBuild('sleep');return true}
  return false}
export function survTick(dt){const P=S.P;
  // ramassage en passant dessus
  for(const r of RES){if(r.back>0){r.back-=dt;if(r.back<=0)r.g.visible=true;continue}if(Math.abs(P.pos.x-r.x)<1.3&&Math.abs(P.pos.z-r.z)<1.3&&!P.tower){let n=r.k==='baie'?3:2;if(r.k==='bois'&&SV.eq.hache)n*=2;if(r.k==='pierre'&&SV.eq.pioche)n*=2;n=give(r.k,n);if(n<=0){if((SV.fullT=(SV.fullT||0)-dt)<=0){SV.fullT=4;toast(`Tu ne peux plus porter de ${NAMES[r.k]}. Fabrique un sac ou améliore ta base (coffre).`,'warn')}continue}stat(r.k,n);r.g.visible=false;r.back=r.k==='baie'?150:240;SND.pick();toast(`+${n} ${NAMES[r.k]} (${SV.inv[r.k]})`)}}
  const campD=updCamps(dt);
  // faim : environ 14 minutes de 100 à 0
  SV.food=Math.max(0,SV.food-dt*.12*(P.st<100&&S.input.sprint?1.6:1));
  // chaleur
  const c=SV.cabin,inCabin=c&&c.stage>=3&&Math.hypot(P.pos.x-c.x,P.pos.z-c.z)<3.5,nearStation=Math.hypot(P.pos.x-SITES.station.x,P.pos.z-SITES.station.z)<10||(S.nearTent&&S.nearTent(P.pos.x,P.pos.z));
  const cold=(ENV.snow||0)*1.1+nightAmt()*.55+ENV.rain*.45+ENV.storm*.3+(P.zone==='montagnes'?.5+Math.max(0,(P.pos.y-30)/40):0)+(Math.hypot(P.pos.x-SITES.pond.x,P.pos.z-SITES.pond.z)<SITES.pond.r?1.2:0);
  const warm=campD<4?2.5:campD<7?1.2:0;const shelter=inCabin||nearStation;
  SV.heat=clamp(SV.heat+dt*(shelter||warm?(warm||1.5)*2.4:-cold*.9*(S.heatBuff?.4:1)+(cold<.15?.8:0)),0,100);
  if(SV.food<=0||SV.heat<=0){P.hp-=dt*1.5;if((SV.wT=(SV.wT||0)-dt)<=0){SV.wT=12;toast(SV.food<=0?'Tu as faim ! Mange des baies (B) ou repose-toi au poste.':'Tu es gelé ! Rapproche-toi d’un feu, de ta cabane ou du poste.','warn')}}
  else if(SV.heat<25&&(SV.cT=(SV.cT||0)-dt)<=0){SV.cT=20;toast('Tu commences à avoir froid…','warn')}
  if(SV.heat<25)P.st=Math.min(P.st,60+SV.heat*1.6)}
export function survStationRest(){SV.food=100;SV.heat=100}
export function survHud(){$('foodB').firstChild.style.width=SV.food+'%';$('heatB').firstChild.style.width=SV.heat+'%';$('heatB').classList.toggle('low',SV.heat<25);$('foodB').classList.toggle('low',SV.food<20);
  $('inv').textContent=`Bois ${SV.inv.bois} · Pierres ${SV.inv.pierre} · Baies ${SV.inv.baie}`}
export function survMap(g,X,Y,edge){if(SV.cabin){const[x,y]=edge(SV.cabin.x,SV.cabin.z);g.fillStyle='#c89050';g.beginPath();g.moveTo(x,y-8);g.lineTo(x+8,y);g.lineTo(x+6,y+7);g.lineTo(x-6,y+7);g.lineTo(x-8,y);g.fill()}
  for(const c of SV.camps)if(c.fuel>0){const[x,y]=edge(c.x,c.z);g.fillStyle='#ffb040';g.beginPath();g.arc(x,y,3.5,0,7);g.fill()}}
export function survSave(){return{food:SV.food,heat:SV.heat,inv:SV.inv,cabin:SV.cabin&&{x:SV.cabin.x,z:SV.cabin.z,rot:SV.cabin.rot,stage:SV.cabin.stage},camps:SV.camps.filter(c=>c.fuel>0).map(c=>[c.x,c.z,c.fuel]),base:SV.base||1,eq:SV.eq,recipes:SV.recipes,photos:SV.photos,buff:SV.buff||null}}
export function survLoad(d){if(!d)return;SV.food=d.food??100;SV.heat=d.heat??100;Object.assign(SV.inv,d.inv||{});SV.base=d.base||1;SV.eq=d.eq||{};SV.recipes=d.recipes||[];SV.photos=d.photos||[];SV.buff=d.buff||null;if(d.cabin){SV.cabin={...d.cabin};drawCabin()}for(const[x,z,f]of d.camps||[])makeCamp(x,z,f)}
export function survInit(){buildResources()}
