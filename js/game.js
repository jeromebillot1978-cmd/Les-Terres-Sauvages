// Les Terres Sauvages — garde forestier : feux, tours de guet, déchets, trésors, missions, sauvegarde, interface.
import {THREE,S,on,toast,clamp,V,RR,d2,mulberry32,lerp} from './core.js';
import {tr} from './i18n.js';
import {sget,sset,sdel,showAd} from './platform.js';
import {H,SITES,ENV,WR,zoneAt,pathDist,addCol,T,WEATHER_LABEL,ZONES,phaseLabel,nightAmt} from './world.js';
import {SND,burst,shake,dotTex} from './fx.js';
import {nozzleWorld,camForward,setCamYaw,updatePlayer} from './ranger.js';
import {quadInit,quadContext,quadUse,updateQuad,quadMap,quadHud,quadSave,quadLoad,bringQuad,QD,drawUpgrades} from './vehicle.js';
import {farmInit,farmContext,farmUse,farmTick,farmMap,farmSave,farmLoad,farmsRestored,farmProgress,FARM_WATERS,FARMS,farmDone,breakTask} from './farms.js';
import {GRADES,gradeOf,addXp,applyGrade,stat,valley,progressTick,progressInit,progressSave,progressLoad} from './progress.js';
import {moreHikers,npcInit,npcTick,npcContext,talk,npcMap,npcSave,npcLoad,GEAR} from './npc.js';
import {ITEMS,EQUIP,RECIPES,craftInit,equipTick,openCraft,learn,toggleBinoc,toggleLamp,photo} from './craft.js';
import {LEVELS as BASE_LV,drawBase,baseContext,baseUse,baseTick} from './base.js';
import {FM,farmingTick,farmingContext,farmingUse,farmingMap,farmingSave,farmingLoad} from './farming.js';
import {FI,fishContext,fishUse,fishTick,fishList,fishSave,fishLoad} from './fishing.js';
import {PR} from './progress.js';
import {EX,PLACES,exploreInit,exploreTick,exploreContext,exploreUse,exploreMap,placeList,rareList,exploreSave,exploreLoad,hasTrail} from './explore.js';
import {RS,restoreContext,restoreUse,restoreTick,restoreSave,restoreLoad} from './restore.js';
import {ACH,achTick,achList,achSave,achLoad} from './achievements.js';
import {fallTreeNow,startEvent,EV,eventsTick,eventContext,eventUse,eventMap} from './events.js';
import {wildExtra,wildContext,wildUse,startRescue,activeRescues,noise,wildList,wildInit,wildTick,wildMap,wildSave,wildLoad,WL,speciesTotal} from './wildlife.js';
import {SV,survInit,survTick,survContext,survUse,survStationRest,survHud,survMap,survSave,survLoad} from './survival.js';

const $=id=>document.getElementById(id);
const SAVE='ts_save1';
export const G={rep:0,firesOut:0,litterN:0,found:[],picked:[],mission:0,base:{},flags:{},forest:100,hint:-1,reveal:0};
const grade=()=>gradeOf(G.rep),addRep=addXp;
const DIRS=['au nord','au nord-est','à l\'est','au sud-est','au sud','au sud-ouest','à l\'ouest','au nord-ouest'];
function dirTo(x,z){const a=Math.atan2(x-S.P.pos.x,-(z-S.P.pos.z));return DIRS[(Math.round(a/(Math.PI/4))+8)%8]}

/* ---------- textures ---------- */
function ctex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const flameTex=ctex(64,128,(g)=>{const gr=g.createRadialGradient(32,92,2,32,80,46);gr.addColorStop(0,'rgba(255,250,210,1)');gr.addColorStop(.3,'rgba(255,190,60,.95)');gr.addColorStop(.65,'rgba(230,80,20,.6)');gr.addColorStop(1,'rgba(120,20,0,0)');g.fillStyle=gr;g.beginPath();g.moveTo(32,4);g.bezierCurveTo(54,50,62,96,32,124);g.bezierCurveTo(2,96,10,50,32,4);g.fill()});
const smokeTex=ctex(64,64,(g)=>{for(let i=0;i<9;i++){const x=16+Math.random()*32,y=16+Math.random()*32,r=12+Math.random()*16,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64)}});
const scorchTex=ctex(128,128,(g)=>{const gr=g.createRadialGradient(64,64,4,64,64,64);gr.addColorStop(0,'rgba(12,9,7,.95)');gr.addColorStop(.6,'rgba(25,18,12,.7)');gr.addColorStop(1,'rgba(30,22,14,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)});

/* ---------- constructions : poste de garde, tours de guet, citernes ---------- */
const wood=()=>new THREE.MeshStandardMaterial({map:T('bois_grange',1),color:0xb8a68a,roughness:.95});
const WATERS=[];const TOWERS=[];
function mesh(geo,mat,x,y,z,parent){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;(parent||S.scene).add(m);return m}
function tank(x,z,s=1){const y=H(x,z),mat=new THREE.MeshStandardMaterial({color:0x4a6f8a,roughness:.4,metalness:.6});mesh(new THREE.CylinderGeometry(.9*s,.9*s,1.8*s,16),mat,x,y+.9*s,z);mesh(new THREE.CylinderGeometry(.95*s,.95*s,.08,16),new THREE.MeshStandardMaterial({color:0x2a3a46,metalness:.7,roughness:.4}),x,y+1.82*s,z);
  const tap=mesh(new THREE.CylinderGeometry(.06,.06,.4,8),new THREE.MeshStandardMaterial({color:0x9aa2aa,metalness:.8,roughness:.3}),x+.95*s,y+.4,z);tap.rotation.z=Math.PI/2;addCol(x,z,1*s);WATERS.push({x,z,r:2.6*s})}
function buildStation(){const st=SITES.station,y=H(st.x,st.z),g=new THREE.Group();g.position.set(st.x,y,st.z);S.scene.add(g);const W=wood(),roof=new THREE.MeshStandardMaterial({map:T('tuiles',1),color:0x8a7060,roughness:.9});
  mesh(new THREE.BoxGeometry(8,.4,6),new THREE.MeshStandardMaterial({map:T('roche',1),roughness:1}),0,.2,0,g);mesh(new THREE.BoxGeometry(7.4,3.2,5.4),W,0,2,0,g);
  const r=new THREE.ConeGeometry(5.6,2.2,4);r.rotateY(Math.PI/4);r.scale(1.05,1,.8);mesh(r,roof,0,4.7,0,g);
  mesh(new THREE.BoxGeometry(1.2,2.1,.1),new THREE.MeshStandardMaterial({color:0x3a2616,roughness:.8}),0,1.45,2.72,g);
  for(const sx of[-2.4,2.4]){const w=mesh(new THREE.BoxGeometry(1.2,.9,.08),new THREE.MeshStandardMaterial({color:0xffd590,emissive:0xffa040,emissiveIntensity:.4}),sx,2.2,2.72,g);w.castShadow=false;S.stationWin=(S.stationWin||[]).concat(w.material)}
  // porche, panneau, mât
  for(const sx of[-1.6,1.6])mesh(new THREE.CylinderGeometry(.08,.08,2.6,8),W,sx,1.5,3.9,g);mesh(new THREE.BoxGeometry(4,.15,1.8),W,0,2.85,3.6,g);
  const sign=ctex(256,96,(c)=>{c.fillStyle='#3d2a18';c.fillRect(0,0,256,96);c.strokeStyle='#d9b86a';c.lineWidth=4;c.strokeRect(5,5,246,86);c.fillStyle='#f1dfae';c.font='bold 26px Georgia';c.textAlign='center';c.fillText(tr('POSTE DE GARDE'),128,44);c.font='18px Georgia';c.fillText('Les Terres Sauvages',128,74)});
  mesh(new THREE.BoxGeometry(2.4,.9,.06),new THREE.MeshStandardMaterial({map:sign,roughness:.8}),0,3.4,4.52,g);
  mesh(new THREE.CylinderGeometry(.06,.08,8,8),new THREE.MeshStandardMaterial({color:0xcfd4d8,metalness:.6,roughness:.4}),-4.8,4,3.2,g);
  const flag=mesh(new THREE.PlaneGeometry(1.4,.9,6,1),new THREE.MeshStandardMaterial({color:0x2f6a3a,side:THREE.DoubleSide,roughness:.8}),-4.1,7.4,3.2,g);S.flag=flag;
  g.rotation.y=Math.PI;for(const[dx,dz,r]of[[0,0,3.2],[2.6,0,2.6],[-2.6,0,2.6]])addCol(st.x+dx,st.z+dz,r);
  tank(st.x+6.5,st.z-2.5,1.1);S.stationDoor={x:st.x,z:st.z-4.2}}
function buildTower(t,i){const y=H(t.x,t.z),hgt=18,g=new THREE.Group();g.position.set(t.x,y,t.z);S.scene.add(g);const W=wood();
  for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const l=mesh(new THREE.CylinderGeometry(.12,.16,hgt,8),W,sx*1.4,hgt/2,sz*1.4,g);l.rotation.z=-sx*.04;l.rotation.x=sz*.04;addCol(t.x+sx*1.4,t.z+sz*1.4,.3)}
  for(let k=1;k<7;k++)for(const[a,b]of[[[-1,-1],[1,-1]],[[-1,1],[1,1]],[[-1,-1],[-1,1]],[[1,-1],[1,1]]]){const bx=(a[0]+b[0])*.7,bz=(a[1]+b[1])*.7,br=mesh(new THREE.BoxGeometry(a[0]===b[0]?.1:2.8,.1,a[0]===b[0]?2.8:.1),W,bx,k*2.4,bz,g);br.rotation[a[0]===b[0]?'x':'z']=(k%2?1:-1)*.5}
  mesh(new THREE.BoxGeometry(3.6,.2,3.6),W,0,hgt,0,g);for(const s of[-1,1]){mesh(new THREE.BoxGeometry(3.6,.08,.08),W,0,hgt+1,s*1.75,g);mesh(new THREE.BoxGeometry(.08,.08,3.6),W,s*1.75,hgt+1,0,g)}
  for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]])mesh(new THREE.CylinderGeometry(.06,.06,2.4,6),W,sx*1.7,hgt+1.2,sz*1.7,g);
  const rf=new THREE.ConeGeometry(2.9,1.3,4);rf.rotateY(Math.PI/4);mesh(rf,new THREE.MeshStandardMaterial({map:T('tuiles',1),color:0x7a6050,roughness:.9}),0,hgt+3,0,g);
  // échelle
  for(const sx of[-.3,.3])mesh(new THREE.BoxGeometry(.07,hgt,.07),W,sx,hgt/2,1.75,g);for(let k=.5;k<hgt;k+=.45)mesh(new THREE.BoxGeometry(.6,.05,.05),W,0,k,1.75,g);
  tank(t.x+3.4,t.z-2.2,.7);TOWERS.push({x:t.x,z:t.z,top:y+hgt+.1,foot:{x:t.x,z:t.z+2.6},i})}

/* ---------- déchets ---------- */
const LITTER=[];
function buildLitter(){const rr=mulberry32(91);
  const G={bag:new THREE.SphereGeometry(.22,8,6),bot:new THREE.CylinderGeometry(.05,.06,.28,8),can:new THREE.CylinderGeometry(.05,.05,.12,8),tire:new THREE.TorusGeometry(.32,.13,8,16),box:new THREE.BoxGeometry(.45,.3,.35),paper:new THREE.PlaneGeometry(.3,.22),jerry:new THREE.BoxGeometry(.32,.38,.16)};
  const Mt={white:new THREE.MeshStandardMaterial({color:0xd8d8d0,roughness:.6}),black:new THREE.MeshStandardMaterial({color:0x1d1d1d,roughness:.5}),glass:new THREE.MeshStandardMaterial({color:0x3a7a4a,roughness:.2,transparent:true,opacity:.85}),can:new THREE.MeshStandardMaterial({color:0xb02a2a,metalness:.7,roughness:.35}),can2:new THREE.MeshStandardMaterial({color:0x2a5ab0,metalness:.7,roughness:.35}),
    rubber:new THREE.MeshStandardMaterial({color:0x141414,roughness:.9}),card:new THREE.MeshStandardMaterial({color:0xa07a4a,roughness:1}),paper:new THREE.MeshStandardMaterial({color:0xeae6da,roughness:1,side:THREE.DoubleSide}),jerry:new THREE.MeshStandardMaterial({color:0xc83a1a,roughness:.5})};
  const KINDS=[['bag','white',.16,1],['bag','black',.16,1],['bot','glass',.06,2],['can','can',.05,3],['can','can2',.05,3],['tire','rubber',.12,4],['box','card',.15,0],['paper','paper',.02,5],['jerry','jerry',.19,0]];
  const add=(x,z,ki)=>{const[gk,mk,y0,rot]=KINDS[ki],g=new THREE.Group(),y=H(x,z);g.position.set(x,y,z);g.rotation.y=rr()*6;const m=new THREE.Mesh(G[gk],Mt[mk]);m.position.y=y0;if(rot===1)m.scale.set(1,.75,1.1);if(rot===2)m.rotation.z=Math.PI/2;if(rot===3)m.rotation.x=Math.PI/2;if(rot===4)m.rotation.x=Math.PI/2-.15;if(rot===5){m.rotation.x=-Math.PI/2+.1}m.castShadow=true;g.add(m);S.scene.add(g);LITTER.push({id:LITTER.length,x,z,g})};
  const ok=(x,z)=>Math.hypot(x,z)<WR-10&&!(zoneAt(x,z)==='montagnes'&&H(x,z)>45)&&Math.hypot(x-SITES.pond.x,z-SITES.pond.z)>SITES.pond.r+.8;
  // décharges sauvages : petits tas de déchets à vider
  const dumps=[[-120,30],[140,-150],[-60,-130],[60,150],[-150,-10],[200,40]];S.dumps=dumps;for(const[cx,cz]of dumps)for(let i=0;i<8;i++){const x=cx+rr()*8-4,z=cz+rr()*8-4;if(ok(x,z))add(x,z,Math.floor(rr()*KINDS.length))}
  // le long des chemins, au bord de la mare, près des fermes
  for(let t=0;t<9000&&LITTER.length<130;t++){const a=rr()*6.283,r=25+rr()*(WR-35),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!ok(x,z))continue;const near=pathDist(x,z)<6||Math.hypot(x-SITES.pond.x,z-SITES.pond.z)<SITES.pond.r+8||Math.hypot(x-SITES.farm.x,z-SITES.farm.z)<55;if(!near&&rr()>.12)continue;add(x,z,Math.floor(rr()*KINDS.length))}}

/* ---------- trésors ---------- */
const TREASURE_NAMES=['Boussole du premier garde','Pièce d’or ancienne','Médaillon de la vallée','Pointe de flèche en silex','Montre à gousset','Clé de la vieille grange','Cristal des montagnes','Carnet du naturaliste','Couronne de fer rouillée','Fossile d’ammonite','Lanterne du contrebandier','Statuette de loup en bois'];
const TREASURES=[];
function buildTreasures(){const rr=mulberry32(1234);const spots=[[SITES.den.x+16,SITES.den.z+10],[SITES.pond.x+SITES.pond.r+3,SITES.pond.z+4],[SITES.henhouse.x+14,SITES.henhouse.z-12],[SITES.fold.x+12,SITES.fold.z-10],[SITES.pastB.x-38,SITES.pastB.z-6],[SITES.ranchB.x+14,SITES.ranchB.z+18],[SITES.bearCave.x+12,SITES.bearCave.z+14],[SITES.rivalDen.x+18,SITES.rivalDen.z+12],[-150,-60],[40,-140],[-120,60],[210,20]];
  const mound=new THREE.SphereGeometry(.55,10,6),moundM=new THREE.MeshStandardMaterial({map:T('sol_foret',1),color:0x6a5440,roughness:1}),stoneM=new THREE.MeshStandardMaterial({map:T('roche',1),roughness:1});
  spots.forEach(([x0,z0],i)=>{let x=x0,z=z0;for(let k=0;k<20;k++){if(Math.hypot(x,z)<WR-12&&pathDist(x,z)>3)break;x=x0+(rr()-.5)*12;z=z0+(rr()-.5)*12}
    const y=H(x,z),g=new THREE.Group();g.position.set(x,y,z);const m=new THREE.Mesh(mound,moundM);m.scale.set(1,.25,1);m.receiveShadow=true;g.add(m);for(let s=0;s<3;s++){const st=new THREE.Mesh(new THREE.DodecahedronGeometry(.12+rr()*.08,0),stoneM);st.position.set((rr()-.5)*.9,.08,(rr()-.5)*.9);st.castShadow=true;g.add(st)}
    S.scene.add(g);const a=rr()*6.28,o=rr()*12;TREASURES.push({id:i,name:TREASURE_NAMES[i],x,z,g,hx:x+Math.cos(a)*o,hz:z+Math.sin(a)*o})})}
function showChest(t){const g=new THREE.Group(),y=H(t.x,t.z);g.position.set(t.x,y,t.z);const W=new THREE.MeshStandardMaterial({color:0x6a4424,roughness:.8}),gold=new THREE.MeshStandardMaterial({color:0xe2b840,metalness:.9,roughness:.3,emissive:0x6a4a00,emissiveIntensity:.5});
  mesh(new THREE.BoxGeometry(.7,.4,.45),W,0,.2,0,g);const lid=mesh(new THREE.BoxGeometry(.72,.12,.47),W,0,.46,0,g);lid.rotation.x=-.9;lid.position.z=-.2;mesh(new THREE.BoxGeometry(.74,.06,.06),gold,0,.25,.23,g);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffd860,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));sp.scale.setScalar(1.3);sp.material.opacity=.6;sp.position.y=.6;g.add(sp);S.scene.add(g);
  let t0=0;const tick=()=>{t0+=1/60;g.position.y=y+Math.min(t0,.6)*.5;sp.material.opacity=.6*(1-t0/3);if(t0<3)requestAnimationFrame(tick);else S.scene.remove(g)};tick()}

/* ---------- feux de forêt ---------- */
const FIRES=[];let scorchI=0;const SCORCH=[];let fireLight=null;
function newScorch(x,z){let s=SCORCH[scorchI++%30];if(!s){s=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:scorchTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));S.scene.add(s);SCORCH.push(s)}s.position.set(x,H(x,z)+.05,z);s.scale.setScalar(.5);s.visible=true;return s}
function spawnFire(x,z,parent=null,int=.25){if(FIRES.filter(f=>f.alive).length>=12)return null;
  const g=new THREE.Group();g.position.set(x,H(x,z),z);S.scene.add(g);const fl=[],sm=[];
  for(let i=0;i<6;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:flameTex,color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));s.userData={ox:RR(-1,1),oz:RR(-1,1),ph:RR(0,6)};g.add(s);fl.push(s)}
  for(let i=0;i<9;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,color:0x3a3632,transparent:true,depthWrite:false,opacity:0}));s.userData={t:i/9,ox:RR(-.6,.6),oz:RR(-.6,.6)};g.add(s);sm.push(s)}
  const f={x,z,int,peak:int,g,fl,sm,alive:true,fade:0,kids:0,parent,scorch:newScorch(x,z),known:false,snd:0,born:S.time};FIRES.push(f);return f}
function fireSite(minD,maxD,cx=S.P.pos.x,cz=S.P.pos.z){for(let t=0;t<200;t++){const a=Math.random()*6.283,r=RR(minD,maxD),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(Math.hypot(x,z)>WR-15)continue;const zn=zoneAt(x,z);if(zn!=='foret'&&!(zn==='montagnes'&&H(x,z)<36))continue;if(pathDist(x,z)<4||Math.hypot(x-SITES.station.x,z-SITES.station.z)<25)continue;if(FIRES.some(f=>f.alive&&Math.hypot(f.x-x,f.z-z)<20))continue;return[x,z]}return null}
/* ---------- vent, sécheresse, niveaux d'incendie, pare-feu, zones brûlées, bâtiments menacés ---------- */
export const WIND={a:Math.random()*6.28,s:.4};
const LEVELS=[['Départ de feu',.25,2,0],['Feu de forêt',.55,3,1],['Grand incendie',.85,4,2]];
function fireLevel(){const p=(G.dry||0)*.6+gradeOf(G.rep)*.07,r=Math.random();return r<p*.35?2:r<p+.15?1:0}
function lightFire(x,z,lvl,why){const L=LEVELS[lvl],f=spawnFire(x,z,null,L[1]);if(!f)return null;f.maxKids=L[2];f.lvl=lvl;for(let i=0;i<L[3];i++){const a=WIND.a+RR(-.7,.7),k=spawnFire(x+Math.sin(a)*8,z+Math.cos(a)*8,f,L[1]*.7);if(k){k.maxKids=1;k.lvl=lvl}}
  toast(`${why} ${dirTo(f.x,f.z)} — ${L[0]} !`,'warn');SND.bell();return f}
function startFire(minD=60,maxD=160,why='Fumée signalée'){const p=fireSite(minD,maxD);if(!p)return null;return lightFire(p[0],p[1],fireLevel(),why)}
// pare-feu : bandes de terre où le feu ne passe pas
const BREAKS=[];const breakMat=new THREE.MeshStandardMaterial({color:0x4a3a2a,roughness:1,polygonOffset:true,polygonOffsetFactor:-2});
function drawBreak(b){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.6,9,1,6).rotateX(-Math.PI/2),breakMat);const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){const lx=p.getX(i),lz=p.getZ(i),wx=b.x+Math.cos(b.yaw)*lx+Math.sin(b.yaw)*lz,wz=b.z-Math.sin(b.yaw)*lx+Math.cos(b.yaw)*lz;p.setY(i,H(wx,wz)-H(b.x,b.z)+.06)}
  m.position.set(b.x,H(b.x,b.z),b.z);m.rotation.y=b.yaw;m.receiveShadow=true;S.scene.add(m);b.m=m}
function nearBreak(x,z){for(const b of BREAKS){const dx=x-b.x,dz=z-b.z,along=dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw),side=dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw);if(Math.abs(along)<6.5&&Math.abs(side)<4.5)return true}return false}
function digBreak(){const P=S.P;if(P.dig>0||P.quad)return;const x=P.pos.x+Math.sin(P.yaw)*3,z=P.pos.z+Math.cos(P.yaw)*3;P.dig=2.2;digT=0;P.digCb=()=>{const b={x,z,yaw:P.yaw+Math.PI/2};BREAKS.push(b);drawBreak(b);G.breaks=BREAKS.map(b=>[b.x,b.z,b.yaw]);addRep(5,'Pare-feu creusé.')}}
// zones brûlées : sol et arbres noircis, sauvegardés
let burntId=0;const BURNT=[];const burntTex=scorchTex;const BLK=new THREE.Color(0x1c1a18);
function applyBurnt(z){z.id=z.id||++burntId;burntId=Math.max(burntId,z.id);z.trees=[];const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:burntTex,transparent:true,depthWrite:false,opacity:.85,polygonOffset:true,polygonOffsetFactor:-1}));m.position.set(z.x,H(z.x,z.z)+.04,z.z);m.scale.setScalar(z.r*2.2);S.scene.add(m);z.decal=m;
  const mat=new THREE.Matrix4(),p=new THREE.Vector3();for(const im of S.treeMeshes||[]){let ch=false;for(let i=0;i<im.count;i++){im.getMatrixAt(i,mat);p.setFromMatrixPosition(mat);if(Math.hypot(p.x-z.x,p.z-z.z)<z.r){const c=new THREE.Color();if(im.instanceColor)im.getColorAt(i,c);else c.set(0xffffff);z.trees.push([im,i,c]);im.setColorAt(i,BLK);ch=true}}if(ch&&im.instanceColor)im.instanceColor.needsUpdate=true}}
function unburn(z){if(z.decal)S.scene.remove(z.decal);const up=new Set();for(const[im,i,c]of z.trees||[]){im.setColorAt(i,c);up.add(im)}for(const im of up)if(im.instanceColor)im.instanceColor.needsUpdate=true;BURNT.splice(BURNT.indexOf(z),1);G.burnt=BURNT.map(b=>[b.x,b.z,b.r,b.id])}
function burn(f){if(f.peak<.55||f.burnt)return;f.burnt=true;const z={x:f.x,z:f.z,r:4+f.peak*4};if(BURNT.some(b=>Math.hypot(b.x-z.x,b.z-z.z)<3))return;BURNT.push(z);if(BURNT.length>60)BURNT.shift();applyBurnt(z);G.burnt=BURNT.map(b=>[b.x,b.z,b.r,b.id])}
// bâtiments à protéger
function buildings(){const L=[{name:'le poste de garde',x:SITES.station.x,z:SITES.station.z,k:'station'}];if(SV.cabin)L.push({name:'ta cabane',x:SV.cabin.x,z:SV.cabin.z,k:'cabin'});for(const f of FARMS)L.push({name:f.name.toLowerCase(),x:f.site.x,z:f.site.z,k:'farm',farm:f});for(const t of TOWERS)L.push({name:'la tour de guet',x:t.x,z:t.z,k:'tower'});return L}
function threats(f,dt){for(const b of buildings()){const d=Math.hypot(f.x-b.x,f.z-b.z);if(d<26&&f.int>.7&&!f.warned){f.warned=true;f.threatName=b.name;toast(`Le feu menace ${b.name} !`,'warn');SND.bell()}
  if(d<16&&f.int>1.2){f.burnT=(f.burnT||0)+dt;if(f.burnT>30&&!f.damaged){f.damaged=true;
    if(b.k==='farm'){const t=breakTask(b.farm,['garden','fence','trough']);toast(t?`Le feu a endommagé ${b.name} : un chantier est à refaire.`:`Le feu a roussi ${b.name}.`,'warn')}
    else if(b.k==='cabin'&&SV.cabin.stage>1){SV.cabin.stage--;S.redrawCabin&&S.redrawCabin();toast('Le feu a endommagé ta cabane !','warn')}
    else{G.forest=Math.max(0,G.forest-5);toast(`Le feu a abîmé ${b.name} !`,'warn')}}}}}
S.fireApi={urgent(){const B=buildings().filter(b=>b.k!=='station');const b=B[Math.floor(Math.random()*B.length)];for(let t=0;t<40;t++){const a=Math.random()*6.28,r=RR(18,24),x=b.x+Math.cos(a)*r,z=b.z+Math.sin(a)*r;if(Math.hypot(x,z)>WR-15||pathDist(x,z)<2)continue;
  const f=lightFire(x,z,1,'Intervention urgente : feu');if(f){f.threatName=b.name;f.warned=true;f.known=true;return f}}return null}};
S.fireList=()=>FIRES.filter(f=>f.alive);
function updFires(dt){const P=S.P,fwd=camForward();let near=null,nd=1e9,sprayHits=0;
  for(const f of FIRES){if(!f.alive){if(f.fade>0){f.fade-=dt;for(const s of f.sm){s.userData.t=(s.userData.t+dt*.12)%1;const u=s.userData.t;s.position.set(s.userData.ox*(1+u*3),1+u*8,s.userData.oz*(1+u*3));s.scale.setScalar(1.5+u*6);s.material.opacity=Math.sin(u*Math.PI)*.4*clamp(f.fade/6,0,1);s.material.color.set(0xcfd3d6)}if(f.fade<=0)S.scene.remove(f.g)}continue}
    const d=Math.hypot(P.pos.x-f.x,P.pos.z-f.z);if(d<nd){nd=d;near=f}if(d<(ENV.fog>.5?50:120))f.known=true;
    if(!f.known&&S.binoc&&d<260){const fw=camForward();if(((f.x-P.pos.x)*fw.x+(f.z-P.pos.z)*fw.z)/d>.97){f.known=true;toast(`Fumée repérée aux jumelles ${dirTo(f.x,f.z)} (${Math.round(d)} m) !`,'warn')}}
    if(!f.radio&&(SV.base||0)>=5&&SV.cabin&&Math.hypot(f.x-SV.cabin.x,f.z-SV.cabin.z)<150){f.radio=f.known=true;toast(`Radio du poste : feu ${dirTo(f.x,f.z)} !`,'warn')}
    // croissance, propagation, pluie
    f.int=Math.min(1.6,f.int+dt*(.011*(1+(G.dry||0)+WIND.s*.5)+(ENV.rain>.3?-.03*ENV.rain:0)-(ENV.snow||0)*.03));f.peak=Math.max(f.peak,f.int);threats(f,dt);if(S.time-f.born>60)burn(f);
    if(f.int>1.15-WIND.s*.2&&f.kids<(f.maxKids??2)&&Math.random()<dt*.05*(1+WIND.s+(G.dry||0))){const a=Math.random()<.75?WIND.a+RR(-.6,.6):Math.random()*6.28,r=RR(7,11)*(1+WIND.s*.4),x=f.x+Math.sin(a)*r,z=f.z+Math.cos(a)*r;if(nearBreak(x,z)){f.kids++;if(d<60)toast('Le pare-feu a arrêté la propagation !','gold')}else if((zoneAt(x,z)==='foret'||zoneAt(x,z)==='paturages')&&pathDist(x,z)>3){const k=spawnFire(x,z,f,.35);if(k){f.kids++;k.known=f.known;if(d<200)toast('Le feu se propage !','warn')}}}
    G.forest=Math.max(0,G.forest-dt*.012*f.int);
    // arrosage
    if(P.spray&&d<8.5){const dx=(f.x-P.pos.x)/(d||1),dz=(f.z-P.pos.z)/(d||1);if(dx*fwd.x+dz*fwd.z>.72||d<1.8){f.int-=dt*.42*(S.nozzle||1)/(1+f.int*.25);sprayHits++;if(Math.random()<dt*6)burst(V(f.x+RR(-.6,.6),f.g.position.y+.6,f.z+RR(-.6,.6)),0xe8eef2,3,2.5,.7,1,-1.5)}}
    if(f.int<=0){f.alive=false;f.fade=7;burn(f);for(const s of f.fl)s.visible=false;SND.steam();burst(V(f.x,f.g.position.y+.8,f.z),0xdfe6ea,18,3,1,1.4,-1);G.firesOut++;stat('fire');addRep(10+Math.round(f.peak*12),'Feu éteint !');if(!FIRES.some(o=>o.alive))toast('Tous les feux sont éteints. Bravo !','gold');continue}
    // dégâts au garde
    const hr=1+f.int*1.6;if(d<hr&&!P.tower){P.hp-=dt*9*f.int;S.hurtT=.3}
    // visuels
    const k=f.int,gy=f.g.position.y=H(f.x,f.z);f.scorch.scale.setScalar(Math.max(f.scorch.scale.x,2+f.peak*5));
    for(const s of f.fl){const u=s.userData,fl=.85+Math.sin(S.time*14+u.ph)*.12+Math.sin(S.time*23+u.ph*2)*.08;s.visible=true;s.position.set(u.ox*k*1.2,(.6+k*.9)*fl,u.oz*k*1.2);s.scale.set((.9+k*1.2)*fl,(1.6+k*2.4)*fl,1);s.material.opacity=clamp(k*2,0,1)}
    const sh=5+k*14;for(const s of f.sm){s.userData.t=(s.userData.t+dt*(.1+k*.06))%1;const u=s.userData.t;s.position.set(s.userData.ox*(1+u*4)+u*u*3*ENV.storm,1.5+u*sh,s.userData.oz*(1+u*4));s.scale.setScalar(1.2+u*(3+k*7));s.material.opacity=Math.sin(u*Math.PI)*(.35+k*.25);s.material.color.setRGB(.2+u*.25,.19+u*.24,.18+u*.23)}
    f.snd-=dt;if(f.snd<=0&&d<40){f.snd=RR(.15,.45);SND.crackle(f.g.position)}}
  // une seule lumière ponctuelle sans ombre, sur le feu le plus proche
  if(!fireLight){fireLight=new THREE.PointLight(0xff8a3a,0,30,1.6);fireLight.castShadow=false;S.scene.add(fireLight)}
  if(near&&nd<45){fireLight.position.set(near.x,near.g.position.y+1.6,near.z);fireLight.intensity=(8+ENV.night*30)*near.int*(.85+Math.sin(S.time*17)*.15)}else fireLight.intensity=0;
  if(sprayHits)shake(.05);
  // vent et sécheresse
  WIND.a+=Math.sin(S.time*.05)*dt*.02;WIND.s=clamp(.25+ENV.storm*.8+ENV.rain*.15+Math.sin(S.time*.031)*.1,0,1.2);
  G.dry=clamp((G.dry||0)+dt*(ENV.rain>.3?-1/90:ENV.weather==='clair'&&nightAmt()<.5?1/900:-1/3000),0,1);
  // feux naturels
  if(G.mission>=3){G.fireT=(G.fireT??60)-dt*(ENV.storm>.5?2:ENV.rain>.3?.4:1)*(1+(G.dry||0)*1.5);if(G.fireT<=0){G.fireT=RR(80,140);if(FIRES.filter(f=>f.alive).length<4)startFire()}}
  if(G.forest<100&&!FIRES.some(f=>f.alive))G.forest=Math.min(100,G.forest+dt*.01)}
on('thunder',()=>{SND.thunder();if(S.state==='play'&&G.mission>=3&&Math.random()<.35&&FIRES.filter(f=>f.alive).length<5)startFire(50,150,'La foudre a frappé ! Un feu a démarré')});

/* ---------- jet d'eau ---------- */
const SPRAY=[];let sprayI=0;
function initSpray(){const m=new THREE.SpriteMaterial({map:dotTex,color:0xcfe8ff,transparent:true,depthWrite:false,opacity:.75});for(let i=0;i<70;i++){const s=new THREE.Sprite(m.clone());s.visible=false;S.scene.add(s);SPRAY.push({s,v:V(),life:0})}}
function updSpray(dt){const P=S.P;if(P.spray){const n=Math.ceil(dt*90),o=nozzleWorld(),f=camForward();for(let i=0;i<n;i++){const p=SPRAY[sprayI++%SPRAY.length];p.s.visible=true;p.s.position.copy(o);p.v.set(f.x*11+RR(-1,1),RR(1.2,2.8),f.z*11+RR(-1,1));p.life=.55;p.s.scale.setScalar(RR(.12,.22))}
    if((P.sprT=(P.sprT||0)-dt)<=0){P.sprT=.2;SND.spray()}}
  for(const p of SPRAY){if(p.life<=0)continue;p.life-=dt;p.v.y-=9.8*dt;p.s.position.addScaledVector(p.v,dt);p.s.scale.multiplyScalar(1+dt*1.5);p.s.material.opacity=Math.max(0,p.life/.55)*.7;if(p.life<=0||p.s.position.y<H(p.s.position.x,p.s.position.z)){p.life=0;p.s.visible=false}}}

/* ---------- missions ---------- */
const cnt=()=>({places:EX.found.filter(id=>!PLACES.find(p=>p.id===id).secret).length,trail:PR.stats.trail||0,plantTree:PR.stats.plantTree||0,quadUp:Object.values(QD.up).reduce((a,b)=>a+b,0),harvest:PR.stats.harvest||0,feed:PR.stats.feed||0,fish:PR.stats.fish||0,craft:PR.stats.craft||0,cook:PR.stats.cook||0,fires:G.firesOut,litter:G.litterN,found:G.found.length,farms:farmsRestored(),species:WL.seen.length});
const MISSIONS=[
  {t:'Prise de poste',d:'Va au poste de garde (carré vert sur la carte) et appuie sur E devant la porte.',done:()=>G.flags.station,rep:30},
  {t:'La tour de guet',d:'Monte en haut de la tour de guet la plus proche (triangle jaune) : approche-toi de l’échelle et appuie sur E.',done:()=>G.flags.tower,rep:30},
  {t:'Premier feu',d:'De la fumée s’élève près de la tour ! Descends (E), cours vers le feu et maintiens le clic gauche (ou F) pour l’arroser.',start:()=>{const t=TOWERS[0],p=fireSite(28,45,t.x,t.z);const f=p&&spawnFire(p[0],p[1],null,.45);if(f){f.known=true;toast(`Fumée ${dirTo(f.x,f.z)} de la tour !`,'warn');SND.bell()}},done:()=>G.firesOut>=1,rep:50},
  {t:'Forêt propre',d:'Ramasse 5 déchets abandonnés le long des chemins : passe simplement dessus.',goal:{litter:5},rep:40},
  {t:'Le chasseur de trésors',d:'Un indice (cercle doré) est apparu sur la carte. Plus tu approches, plus le détecteur bipe vite. Quand il est « brûlant », creuse avec E.',start:()=>{if(G.hint<0)nextHint()},goal:{found:1},rep:60},
  {t:'Préparer la nuit',d:'Ramasse du bois et des pierres en passant dessus, puis ouvre le menu Construire (B) et allume un feu de camp.',done:()=>G.flags.feu,rep:50},
  {t:'Un toit pour soi',d:'Pose les fondations d’une cabane (menu B) sur un terrain plat, puis construis les murs et le toit avec E devant l’entrée.',done:()=>SV.cabin&&SV.cabin.stage>=3,rep:120},
  {t:'Nuit à la cabane',d:'Dors dans ta cabane (E à l’entrée). Mange des baies quand tu as faim (menu B) et reste au chaud la nuit.',done:()=>G.flags.slept,rep:60},
  {t:'La vallée revit',d:'Les fermes sont à l’abandon (maisons orange sur la carte). Au poulailler, déblaie les gravats, répare la clôture, remets l’abreuvoir en eau et replante le potager : approche-toi de chaque chantier et appuie sur E.',goal:{farms:1},abs:true,rep:80},
  {t:'Pilote de la vallée',d:'Ton quad t’attend à côté du poste de garde. Monte dessus (E), roule jusqu’à l’arche verte du circuit de la forêt, puis passe par toutes les arches jaunes jusqu’à l’arrivée.',done:()=>G.flags.race_foret,rep:60},
  {t:'Carnet de faune',d:'Des animaux vivent en liberté dans la vallée : cerfs, lapins, renards, sangliers, et les bêtes des fermes. Approche-toi doucement (sans courir) pour observer 6 espèces différentes.',goal:{species:6},abs:true,rep:70},
  {t:'Bien équipé',d:'Ouvre le menu Construire (B) puis « Fabrication et cuisine ». Fabrique une hache et une canne à pêche, puis pêche un poisson au bord de la mare (E).',goal:{craft:2,fish:1},rep:80},
  {t:'Les champs revivent',d:'Au poulailler rénové, plante une semence dans une parcelle, arrose-la (citerne ou E) et récolte-la. Nourris aussi les poules à la mangeoire.',goal:{harvest:1,feed:1},rep:100},
  {t:'Une vraie base',d:'Améliore ta cabane au niveau 2 (approche-toi d’un côté de la cabane, E) puis cuisine un repas près de la cheminée ou d’un feu de camp.',done:()=>(SV.base||1)>=2&&(PR.stats.cook||0)>0,rep:100},
  {t:'Explorateur',d:'La vallée cache des lieux remarquables (losanges violets sur la carte quand tu t’approches) : grotte, cascade, mine, refuge, ruines, points de vue. Découvres-en 4.',goal:{places:4},abs:true,rep:100},
  {t:'Sur la piste',d:'Une piste d’animal rare vient d’être repérée. Suis les indices au sol (cercle doré sur la carte) en les examinant avec E, jusqu’à l’animal.',start:()=>{if(!hasTrail())S.startTrail()},goal:{trail:1},rep:120},
  {t:'Expédition des cimes',d:'Prépare-toi (tente et lampe, de quoi manger, citerne pleine), puis gagne les montagnes : découvre le Refuge des cimes, la Grotte des cristaux et le Belvédère du Nord, ramasse un cristal, et reviens au poste de garde.',start:()=>{G.exp=1},done:()=>!!G.flags.expDone,prog:()=>{const s=expSteps();return `${s[0]?'✓':'·'} équipement · ${s[1]?'✓':'·'} refuge · ${s[2]?'✓':'·'} grotte · ${s[3]?'✓':'·'} belvédère et cristal · ${G.flags.expDone?'✓':'·'} retour au poste`},rep:250},
  {t:'Reboiser la vallée',d:'Fabrique des plants d’arbres (menu Fabrication) et plante-en 3. Dans une zone brûlée, 3 arbres adultes font repousser la forêt.',goal:{plantTree:3},rep:90},
  {t:'Mécanicien amateur',d:'Marco, au poste, peut améliorer ton quad : moteur, pneus, phares, coffre, remorque. Installe 2 améliorations.',goal:{quadUp:2},abs:true,rep:100},
  {t:'Garde de la vallée',d:'Éteins 5 feux, ramasse 20 déchets et trouve 4 trésors. Pense à remplir ta citerne aux réservoirs bleus ou à la mare.',goal:{fires:5,litter:20,found:4},abs:true,rep:150},
  {t:'Patrouille libre',d:'Protège la forêt, trouve les 12 trésors, nettoie toute la vallée et rénove les 5 fermes. Décroche aussi l’or sur les 3 circuits de quad.',goal:{found:12,litter:130,farms:5},abs:true,rep:400},
];
function startMission(i){G.mission=i;const m=MISSIONS[i];if(!m)return;G.base=cnt();if(m.start)m.start();renderMission();toast(`Nouvelle mission : ${m.t}`,'gold')}
function progress(m){if(m.prog)return{ok:m.done(),txt:m.prog()};if(!m.goal)return null;const c=cnt(),out=[];let ok=true;const L={places:'lieux',trail:'pistes',plantTree:'arbres plantés',quadUp:'améliorations',harvest:'récoltes',feed:'animaux nourris',fish:'poissons',craft:'objets fabriqués',cook:'plats',fires:'feux',litter:'déchets',found:'trésors',farms:'fermes',species:'espèces'};for(const k in m.goal){const v=m.abs?c[k]:c[k]-(G.base[k]||0);if(v<m.goal[k])ok=false;out.push(`${L[k]} ${Math.min(v,m.goal[k])}/${m.goal[k]}`)}return{ok,txt:out.join(' · ')}}
function renderMission(){const m=MISSIONS[G.mission];if(!m)return;$('mT').textContent=m.t;$('mD').textContent=m.d;const p=progress(m);$('mP').textContent=p?p.txt:''}
let mPending=false;
function checkMission(){const m=MISSIONS[G.mission];if(!m||mPending)return;const p=progress(m);if(m.done?m.done():p&&p.ok){addRep(m.rep,`Mission accomplie : ${m.t}.`);save();SND.chime();if(G.mission<MISSIONS.length-1){mPending=true;setTimeout(()=>{mPending=false;startMission(G.mission+1)},1800)}else G.mission++}else if(p)$('mP').textContent=p.txt}
function nextHint(){const t=TREASURES.find(t=>!G.found.includes(t.id)&&t.id>G.hint)||TREASURES.find(t=>!G.found.includes(t.id));G.hint=t?t.id:-1;if(t)toast(`Nouvel indice sur la carte ${dirTo(t.hx,t.hz)}.`,'gold')}

/* ---------- interactions ---------- */
let ctx=null,digT=0,beepT=0,detLvl='';
function context(){const P=S.P;
  if(FI.st)return fishContext(P);
  const qc=quadContext(P);if(P.quad){const ec=eventContext(P);return ec&&['deliver','load','unload'].includes(ec.k)?ec:qc}
  if(P.tower)return{k:'down',l:'Descendre de la tour (E)'};
  for(const t of TOWERS)if(Math.hypot(P.pos.x-t.foot.x,P.pos.z-t.foot.z)<2.6)return{k:'tower',t,l:'Monter à la tour de guet (E)'};
  if(S.stationDoor&&Math.hypot(P.pos.x-S.stationDoor.x,P.pos.z-S.stationDoor.z)<3.2)return{k:'station',l:G.flags.station?'Se reposer et sauvegarder (E)':'Prendre son service (E)'};
  if(P.water<(P.waterMax||100)-1){for(const w of[...WATERS,...FARM_WATERS,...(S.baseWater?[S.baseWater]:[])])if(Math.hypot(P.pos.x-w.x,P.pos.z-w.z)<w.r)return{k:'water',l:'Remplir la citerne (E)'};const p=SITES.pond;if(Math.hypot(P.pos.x-p.x,P.pos.z-p.z)<p.r+1.5)return{k:'water',l:'Remplir la citerne à la mare (E)'}}
  if(qc&&(qc.k==='quadOn'||qc.k==='refuel'))return qc;
  const oc=npcContext(P)||eventContext(P)||wildContext(P)||farmingContext(P)||baseContext(P)||exploreContext(P);if(oc)return oc;
  if(qc)return qc;
  for(const t of TREASURES)if(!G.found.includes(t.id)&&Math.hypot(P.pos.x-t.x,P.pos.z-t.z)<2.2)return{k:'dig',t,l:'Creuser (E)'};
  return farmContext(P)||survContext(P)||fishContext(P)||restoreContext(P)}
export function useAction(){const P=S.P,c=ctx;if(!c||S.state!=='play')return;if(quadUse(c))return;if(survUse(c))return;
  const hold=r=>{if(!r)return;if(r.hold>0){if(P.dig<=0){P.dig=r.hold;digT=0;P.digCb=r.done}}else{r.done();save()}};
  if(c.k==='talk'){talk(c.n);return}
  if(c.k==='cast'||c.k==='fishing'){fishUse(c);return}
  if(c.k==='upgrade'){hold(baseUse());return}
  if(['plant','waterplot','harvest','feed','collect'].includes(c.k)){hold(farmingUse(c));return}
  if(c.k==='plot'||c.k==='fed')return;
  if(['tree','crate','deliver','fixquad','load','unload'].includes(c.k)){hold(eventUse(c));return}
  if(['clue','tent','crystal','ore','frag','view','refuge','mystery'].includes(c.k)){hold(exploreUse(c));return}
  if(c.k==='replant'){hold(restoreUse(c));return}
  if(['heal','free','lead'].includes(c.k)){hold(wildUse(c));return}
  if(c.k==='farm'){hold(farmUse(c,addRep));return}
  if(c.k==='tower'){P.tower=c.t;setCamYaw(Math.atan2(P.pos.x-c.t.x,P.pos.z-c.t.z));G.reveal=120;G.flags.tower=true;stat('tower');const live=FIRES.filter(f=>f.alive);live.forEach(f=>f.known=true);
    toast(live.length?`Depuis la tour : ${live.length} feu${live.length>1?'x':''} en vue (${live.map(f=>dirTo(f.x,f.z)).filter((v,i,a)=>a.indexOf(v)===i).join(', ')}).`:'Depuis la tour : aucune fumée en vue. La forêt est calme.',live.length?'warn':'gold');SND.chime()}
  else if(c.k==='down'){const t=P.tower;P.tower=null;P.pos.set(t.foot.x,H(t.foot.x,t.foot.z),t.foot.z+.6)}
  else if(c.k==='station'){P.hp=100;P.water=P.waterMax||100;P.st=100;survStationRest();if((SV.inv.trousse||0)<1)SV.inv.trousse=1;if(!G.flags.station){G.flags.station=true;toast('Tu prends ton service. Citerne pleine, bonne patrouille !','gold')}else toast('Repos au poste : santé et eau rechargées. Partie sauvegardée.','gold');save()}
  else if(c.k==='water'){P.water=P.waterMax||100;SND.spray();burst(V(P.pos.x,P.pos.y+1,P.pos.z),0xcfe8ff,10,2,.3,.6);toast('Citerne remplie.')}
  else if(c.k==='dig'){if(P.dig<=0){P.dig=1.3;digT=0;P.digTarget=c.t;P.digCb=null}}}
function updInteract(dt){const P=S.P;ctx=context();const pr=$('prompt');if(ctx&&!(P.dig>0)){pr.textContent=ctx.l;pr.classList.remove('hide')}else pr.classList.add('hide');
  if(P.dig>0){P.dig-=dt;digT-=dt;if(digT<=0){digT=.3;SND.dig();burst(V(P.pos.x,P.pos.y+.2,P.pos.z),0x5a4632,6,3,.3,.5)}
    if(P.dig<=0&&P.digCb){const cb=P.digCb;P.digCb=null;cb();save()}else if(P.dig<=0){const t=P.digTarget;G.found.push(t.id);stat('treasure');S.scene.remove(t.g);showChest(t);SND.chime();addRep(40,`Trésor trouvé : ${t.name} !`);if(G.hint===t.id||G.hint<0)nextHint();save()}}
  // déchets ramassés en passant dessus
  for(const l of LITTER)if(!G.picked.includes(l.id)&&Math.abs(P.pos.x-l.x)<1.5&&Math.abs(P.pos.z-l.z)<1.5&&!P.tower){G.picked.push(l.id);G.litterN++;stat('litter');S.scene.remove(l.g);SND.pick();addRep(3);toast(`Déchet ramassé (${G.litterN}/${LITTER.length})`)}
  // détecteur de trésors
  let best=1e9;for(const t of TREASURES)if(!G.found.includes(t.id))best=Math.min(best,Math.hypot(P.pos.x-t.x,P.pos.z-t.z));
  const lvl=best<3?'brûlant':best<9?'chaud':best<22?'tiède':best<45?'froid':'';detLvl=lvl;
  if(lvl&&G.mission>=4){beepT-=dt;if(beepT<=0){beepT=clamp(best/14,.12,2.2);SND.beep(lvl==='brûlant'?1500:lvl==='chaud'?1200:900)}}}

/* ---------- sauvegarde ---------- */
export function save(){if(!S.P)return;try{sset(SAVE,JSON.stringify({v:1,rep:G.rep,firesOut:G.firesOut,litterN:G.litterN,found:G.found,picked:G.picked,mission:G.mission,base:G.base,flags:G.flags,forest:G.forest,hint:G.hint,day:ENV.day,hp:S.P.hp,water:S.P.water,pos:[S.P.pos.x,S.P.pos.z],surv:survSave(),farms:farmSave(),quad:quadSave(),wild:wildSave(),prog:progressSave(),npc:npcSave(),farming:farmingSave(),explore:exploreSave(),restore:restoreSave(),ach:achSave(),exp:G.exp||0,fish:fishSave(),burnt:G.burnt||[],breaks:G.breaks||[],dry:G.dry||0,v:3}))}catch(e){}}
export function hasSave(){return!!sget(SAVE)}
export function wipeSave(){sdel(SAVE)}
export function loadSave(){let d=null;try{d=JSON.parse(sget(SAVE))}catch(e){}if(!d)return false;
  Object.assign(G,{rep:d.rep||0,firesOut:d.firesOut||0,litterN:d.litterN||0,found:d.found||[],picked:d.picked||[],mission:Math.min(d.mission||0,MISSIONS.length-1),base:d.base||{},flags:d.flags||{},forest:d.forest??100,hint:d.hint??-1});
  for(const l of LITTER)if(G.picked.includes(l.id))S.scene.remove(l.g);for(const t of TREASURES)if(G.found.includes(t.id))S.scene.remove(t.g);
  survLoad(d.surv);farmLoad(d.farms);quadLoad(d.quad);wildLoad(d.wild);progressLoad(d.prog);npcLoad(d.npc);farmingLoad(d.farming);exploreLoad(d.explore);restoreLoad(d.restore);achLoad(d.ach);G.exp=d.exp||0;fishLoad(d.fish);drawBase();G.dry=d.dry||0;for(const[x,z,r,id]of d.burnt||[]){const b={x,z,r,id};BURNT.push(b);applyBurnt(b)}G.burnt=d.burnt||[];for(const[x,z,yaw]of d.breaks||[]){const b={x,z,yaw};BREAKS.push(b);drawBreak(b)}G.breaks=d.breaks||[];if(d.day!=null)ENV.day=d.day;const P=S.P;P.hp=Math.max(40,d.hp||100);P.water=d.water??100;if(d.pos){P.pos.set(d.pos[0],H(d.pos[0],d.pos[1]),d.pos[1])}return true}

/* ---------- boucle ---------- */
function gardeTip(){const P=S.P,live=FIRES.filter(f=>f.alive);if(live.length){const f=live.sort((a,b)=>Math.hypot(a.x-P.pos.x,a.z-P.pos.z)-Math.hypot(b.x-P.pos.x,b.z-P.pos.z))[0];return `J’ai vu de la fumée ${dirTo(f.x,f.z)}. Fais vite, le vent souffle ${WIND.s>.6?'fort':'un peu'} !`}
  const r=activeRescues()[0];if(r)return `Un animal a besoin d’aide ${dirTo(r.pos.x,r.pos.z)}. Une croix rouge le signale sur la carte.`;
  if((G.dry||0)>.6)return 'La sécheresse est forte : les feux vont partir plus vite. Pense à creuser des pare-feu (menu B).';
  const f=FARMS.find(f=>!farmDone(f));if(f)return `${f.name} a encore besoin de travaux. Les fermiers reviendront quand ce sera fini.`;
  return 'Tout est calme. Profite-en pour observer la faune.'}
function expSteps(){return[!!(SV.eq.tente&&SV.eq.lampe),EX.found.includes('refuge'),EX.found.includes('grotte'),EX.found.includes('vue0')&&(PR.stats.cristal||0)>0]}
function adata(){const fp=farmProgress();return{fires:G.firesOut,farms:farmsRestored(),rescued:WL.rescued,cabin:SV.cabin?SV.cabin.stage:0,base:SV.cabin&&SV.cabin.stage>=3?(SV.base||1):0,found:G.found.length,litterLeft:LITTER.length-G.litterN,species:WL.seen.length,fish:Object.values(FI.caught).reduce((a,b)=>a+b,0),carpeor:!!FI.caught.carpeor,
  harvest:PR.stats.harvest||0,cook:PR.stats.cook||0,places:EX.found.filter(id=>!PLACES.find(p=>p.id===id).secret).length,placesTotal:PLACES.filter(p=>!p.secret).length,secrets:EX.runes.length,cerfblanc:EX.rare.includes('cerfblanc'),trails:EX.trails,gold:Object.values(QD.medals).filter(m=>m>=3).length,
  quadUp:Object.values(QD.up).reduce((a,b)=>a+b,0),regrow:PR.stats.regrow||0,valley:valley().pct,grade:grade()}}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function jExplo(){let h=`<h3>Lieux (${EX.found.length}/${PLACES.length})</h3>`;for(const p of placeList())h+=`<div class="jrow${p.found?' ok':''}"><b>${p.found?'✓ ':''}${esc(p.name)}${p.secret?' <span class="jx">secret</span>':''}</b>${p.found?`<small>${esc(p.desc)}</small>`:''}</div>`;
  h+=`<h3>Observations rares</h3><div class="jgrid">`;for(const r of rareList())h+=`<span>${esc(r.name)}</span><b>${r.seen?'Observé':'—'}</b>`;h+=`</div><p class="jnote">Les pistes d’animaux rares apparaissent au fil des jours : suis les indices au sol.</p>`;
  h+=`<h3>Quêtes secrètes</h3><div class="jrow${EX.rare.includes('cerfblanc')?' ok':''}"><b>La légende du cerf blanc</b><small>Fragments gravés trouvés : ${EX.frag.length}/3${EX.frag.length>=3?' — guette l’aube dans les pâturages.':' (dans des ruines anciennes)'}</small></div>`;
  h+=`<div class="jrow${EX.chest===2?' ok':''}"><b>Le trésor mystérieux</b><small>Runes : ${EX.runes.length}/3${EX.chest===1?' — le coffre attend dans les ruines de l’abbaye !':EX.chest===2?' — trésor trouvé.':' (des lieux que nul ne connaît…)'}</small></div>`;return h}
function jSucces(){const L=achList();let h=`<h3>Succès (${L.filter(a=>a.got).length}/${L.length})</h3>`;for(const a of L)h+=`<div class="jrow${a.got?' ok':''}"><b>${a.got?'🏆 ':''}${esc(a.name)}</b><small>${esc(a.desc)}</small></div>`;return h}
function vdata(){const fp=farmProgress(),live=FIRES.filter(f=>f.alive).length;return{trail:hasTrail(),views:EX.found.some(id=>id.startsWith('vue')),plants:(SV.inv.plant||0)>=2,plots:FM.plots.length,feeders:Object.keys(FM.feeders).length,canne:!!SV.eq.canne,appareil:!!SV.eq.appareil,cookable:SV.recipes&&(SV.inv.ble>=3||SV.inv.oeuf>=2||SV.inv.perche>0||SV.inv.gardon>0),litter:G.litterN/LITTER.length,farms:fp.done/fp.total,forest:clamp(G.forest/100-BURNT.length*.008,0,1),fires:live,species:clamp(WL.seen.length/speciesTotal()*.7+Math.min(1,WL.rescued/8)*.3,0,1),missions:clamp(G.mission/(MISSIONS.length-1),0,1),
  litterLeft:LITTER.length-G.litterN,firesOn:G.mission>=3,farmLeft:fp.total-fp.done,quad:!!G.flags.quad,treasureLeft:TREASURES.length-G.found.length,mission:G.mission}}
function jdata(){const m=MISSIONS[G.mission],p=m&&progress(m);return{mission:m&&{t:m.t,d:m.d,p:p&&p.txt},xp:G.rep,fires:G.firesOut,litter:G.litterN,found:G.found.length,farms:farmsRestored(),fauna:wildList(),inv:SV.inv,items:ITEMS,eq:EQUIP.filter(e=>SV.eq[e.k]).map(e=>e.name),fish:fishList(),photos:SV.photos.length,base:BASE_LV[SV.cabin&&SV.cabin.stage>=3?(SV.base||1):0],rescued:WL.rescued,water:S.P.water,waterMax:S.P.waterMax||100,treasures:TREASURES.filter(t=>G.found.includes(t.id)).map(t=>t.name)}}
export function stepPlayer(dt,inp){return S.P.quad?updateQuad(dt,inp,addRep):updatePlayer(dt,inp)}
export function initGame(){S.SV=SV;S.ad=showAd;buildStation();SITES.towers.forEach(buildTower);buildLitter();MISSIONS[MISSIONS.length-1].goal.litter=LITTER.length;buildTreasures();initSpray();survInit();farmInit();quadInit();wildInit();craftInit();npcInit();progressInit(G);S.G=G;S.grade=()=>grade();S.gradeName=i=>GRADES[i][1];S.camFwd=camForward;S.openCraft=()=>openCraft();exploreInit();S.wildExtra=wildExtra;S.moreHikers=moreHikers;S.save=save;S.drawUpgrades=drawUpgrades;S.burntZones=()=>BURNT;S.unburn=unburn;S.valleyPct=()=>valley().pct;S.adata=adata;
  S.revealAll=t=>{G.reveal=t;for(const f of FIRES)if(f.alive)f.known=true};S.dumpClean=i=>{const[dx,dz]=S.dumps[i],L=LITTER.filter(l=>Math.hypot(l.x-dx,l.z-dz)<9);return L.length>0&&L.every(l=>G.picked.includes(l.id))};
  S.jtabs={explo:jExplo,succes:jSucces};S.learn=learn;S.itemName=k=>ITEMS[k]||k;S.onBuild2=null;S.gear=GEAR;S.applyGrade=applyGrade;S.addXp=addXp;S.digBreak=digBreak;S.noise=noise;
  S.onRescue=(msg,xp)=>{addXp(xp,msg);save()};S.onEvent=(k,n)=>{if(k==='lostRequest'){if(activeRescues().some(a=>a.rescue==='lost'))return false;return!!startRescue('lost')}if(k==='hikerSaved'){toast('Le randonneur est sain et sauf au poste. Merci !','gold')}return true};
  S.gardeTip=gardeTip;S.vdata=vdata;S.jdata=jdata;S.bringQuad=()=>{if(!S.P.quad)bringQuad()};
  S.onQuad=(k,id)=>{if(k==='on')G.flags.quad=true;if(k==='finish'){G.flags['race_'+id]=true;stat('race')}save()};
  S.onBuild=k=>{if(k==='stage'&&SV.cabin&&SV.cabin.stage>=3){SV.base=SV.base||1;drawBase()}if(k==='feu')G.flags.feu=true;if(k==='sleep'&&SV.cabin&&SV.cabin.stage>=3)G.flags.slept=true;save()};
  // accès de test (console) — n'altère pas le jeu
  S.SITES=SITES;S.SV=SV;S.QD=QD;S.dbg={G,EV,FI,FM,EX,PLACES,RS,ACH,burntN:()=>BURNT.length,restore:i=>{const f=FARMS[i];for(const t of f.tasks)if(!S.farmFS().includes(t.id))S.farmFS().push(t.id)},ev:k=>startEvent(k),rescue:t=>startRescue(t),burnt:()=>BURNT.length,breaks:()=>BREAKS.length,litterAt:i=>{const l=LITTER.filter(l=>!G.picked.includes(l.id))[i];return l&&{x:l.x,z:l.z}},ctx:()=>ctx&&ctx.l,dig:()=>S.P.dig,fires:()=>FIRES,tre:()=>TREASURES.find(t=>!G.found.includes(t.id)),
    face(f){const dx=f.x-S.P.pos.x,dz=f.z-S.P.pos.z;setCamYaw(Math.atan2(-dx,-dz));S.P.yaw=Math.atan2(dx,dz)},
    litter(n){for(const l of LITTER.filter(l=>!G.picked.includes(l.id)).slice(0,n)){G.picked.push(l.id);G.litterN++;S.scene.remove(l.g)}}}}
export function beginPlay(fresh){if(fresh){wipeSave();ENV.day=.1}const loaded=!fresh&&loadSave();if(loaded&&G.mission===2&&G.firesOut<1)MISSIONS[2].start();if(loaded&&G.mission===4&&G.hint<0)nextHint();setTimeout(()=>S.loaded=true,3000);applyGrade();if(loaded)S.P.water=Math.min(S.P.water,S.P.waterMax);renderMission();if(!loaded)startMission(0)}
export function tickGame(dt){const P=S.P;
  P.spray=!!(S.input.spray&&P.water>0&&!P.tower&&!P.quad&&!(P.dig>0));if(P.spray)P.water=Math.max(0,P.water-dt*11);if(S.input.spray&&P.water<=0&&!P.tower&&(G.dryT=(G.dryT||0)-dt)<=0){G.dryT=4;toast('Citerne vide ! Remplis-la à un réservoir bleu ou à la mare.','warn')}
  updFires(dt);updSpray(dt);updInteract(dt);survTick(dt);farmTick();wildTick(dt);progressTick();npcTick(dt);eventsTick(dt,G);equipTick(dt);baseTick(dt);farmingTick(dt);fishTick(dt,S.input.useHeld);exploreTick(dt);restoreTick(dt);achTick(dt);
  if(ENV.weather==='tempete'&&G.mission>=3){G.stormT=(G.stormT??40)-dt;if(G.stormT<=0){G.stormT=RR(60,110);fallTreeNow()}}
  if(G.exp&&!G.flags.expDone&&expSteps().slice(0,4).every(Boolean)&&S.stationDoor&&Math.hypot(P.pos.x-S.stationDoor.x,P.pos.z-S.stationDoor.z)<6)G.flags.expDone=true;
  if(S.garage&&QD.broken&&!P.quad&&Math.hypot(QD.pos.x-S.garage.x,QD.pos.z-S.garage.z)<5){QD.broken=false;toast('Le quad est réparé au garage.','gold')}if(G.reveal>0)G.reveal-=dt;
  P.hp=Math.min(100,P.hp+dt*(P.spray?0:1.2));if(S.hurtT>0)S.hurtT-=dt;
  if(P.hp<=0){P.hp=70;P.water=P.waterMax||100;P.tower=null;const st=SITES.station;P.pos.set(st.x+4,H(st.x+4,st.z+6),st.z+6);showAd('faint');addRep(-15);toast('Tu t’es évanoui dans la fumée… Les secours t’ont ramené au poste. (-15 réputation)','warn')}
  if(S.flag)S.flag.rotation.y=Math.sin(S.time*2)*.25;if(S.stationWin)for(const m of S.stationWin)m.emissiveIntensity=.3+ENV.night*1.8;
  checkMission()}

/* ---------- interface ---------- */
let mapT=0;
export function hud(dt){const P=S.P;const gi=grade(),g0=GRADES[gi][0],g1=(GRADES[gi+1]||[g0+1])[0];
  $('lvl').textContent=GRADES[gi][1];$('xpB').firstChild.style.width=clamp((G.rep-g0)/(g1-g0),0,1)*100+'%';
  $('hpB').firstChild.style.width=P.hp+'%';$('stB').firstChild.style.width=P.st+'%';$('wB').firstChild.style.width=P.water/(P.waterMax||100)*100+'%';$('wB').classList.toggle('low',P.water<20);
  $('forest').textContent=Math.round(G.forest)+'%';$('forest').className=G.forest<40?'bad':G.forest<75?'mid':'';const live=FIRES.filter(f=>f.alive).length;$('fires').textContent=live;$('fires').className=live?'bad':'';
  $('tres').textContent=G.found.length+'/'+TREASURES.length;$('lit').textContent=G.litterN+'/'+LITTER.length;$('faune').textContent=WL.seen.length+'/'+speciesTotal();if((S.vT=(S.vT||0)-dt)<=0){S.vT=.5;const v=valley();$('vallee').textContent=v.pct+'%';$('vallee').title=v.stage[1]}
  const det=$('det');if(detLvl&&G.mission>=4){det.classList.remove('hide');det.textContent='Détecteur : '+detLvl;det.className='pane '+(detLvl==='brûlant'?'hot':detLvl==='chaud'?'warm':'')}else det.classList.add('hide');
  survHud();quadHud();$('flash').style.opacity=S.hurtT>0?.8:0;
  $('zN').textContent=ZONES[P.zone]||'';$('envL').textContent=phaseLabel()+' · '+(WEATHER_LABEL[ENV.weather]||'')+((G.dry||0)>.65&&ENV.weather==='clair'?' · Sécheresse':'');
  mapT-=dt;if(mapT<=0){mapT=.1;drawMap()}}
function drawMap(){const c=$('map'),g=c.getContext('2d'),W=c.width,R=W/2,P=S.P,sc=R/140;g.clearRect(0,0,W,W);g.save();g.beginPath();g.arc(R,R,R-2,0,7);g.clip();g.fillStyle='rgba(18,28,20,.85)';g.fillRect(0,0,W,W);
  const X=x=>R+(x-P.pos.x)*sc,Y=z=>R+(z-P.pos.z)*sc,edge=(x,z)=>{let dx=X(x)-R,dy=Y(z)-R;const l=Math.hypot(dx,dy),m=R-12;if(l>m){dx*=m/l;dy*=m/l}return[R+dx,R+dy]};
  // relief : montagnes
  g.fillStyle='rgba(210,215,225,.12)';g.fillRect(0,Y(-178)-W*2,W,W*2);
  const p=SITES.pond;g.fillStyle='#3b6f9a';g.beginPath();g.arc(X(p.x),Y(p.z),p.r*sc,0,7);g.fill();
  for(const w of WATERS){g.fillStyle='#5aa8e8';g.beginPath();g.arc(X(w.x),Y(w.z),4,0,7);g.fill()}
  for(const t of TREASURES)if(t.id===G.hint&&!G.found.includes(t.id)){const[x,y]=edge(t.hx,t.hz);g.strokeStyle='#f2c230';g.lineWidth=3;g.setLineDash([6,5]);g.beginPath();g.arc(x,y,Math.max(8,16*sc),0,7);g.stroke();g.setLineDash([])}
  for(const t of TOWERS){const[x,y]=edge(t.x,t.z);g.fillStyle='#f2c230';g.beginPath();g.moveTo(x,y-9);g.lineTo(x+8,y+6);g.lineTo(x-8,y+6);g.fill()}
  const st=SITES.station,[sx,sy]=edge(st.x,st.z);g.fillStyle='#4ad06a';g.fillRect(sx-7,sy-7,14,14);
  for(const f of FIRES)if(f.alive&&(f.known||G.reveal>0)){const[x,y]=edge(f.x,f.z),pu=1+Math.sin(S.time*6)*.25;g.fillStyle='#ff5a2a';g.beginPath();g.arc(x,y,(5+f.int*4)*pu,0,7);g.fill();g.strokeStyle='rgba(255,90,42,.5)';g.lineWidth=2;g.beginPath();g.arc(x,y,(9+f.int*6)*pu,0,7);g.stroke()}
  farmingMap(g,edge);exploreMap(g,edge);wildMap(g,edge);npcMap(g,edge);eventMap(g,edge);farmMap(g,edge);survMap(g,X,Y,edge);quadMap(g,edge);
  g.restore();g.save();g.translate(R,R);g.rotate(Math.atan2(Math.sin(P.yaw),-Math.cos(P.yaw)));g.fillStyle='#fff';g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.fill();g.restore();
  g.fillStyle='rgba(255,255,255,.7)';g.font='bold 20px Figtree,sans-serif';g.textAlign='center';g.fillText('N',R,22)}
