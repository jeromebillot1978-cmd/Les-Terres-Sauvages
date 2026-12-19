// Rénovation des fermes abandonnées : déblayer, réparer clôtures et murets, remettre l'abreuvoir en eau, replanter le potager.
import {THREE,S,toast,V,mulberry32} from './core.js';
import {H,SITES,pushOut,addCol,T,ENV} from './world.js';
import {SND,burst} from './fx.js';
import {SV} from './survival.js';
import {stat} from './progress.js';

export const FARMS=[
  {id:'poule',name:'Le poulailler',site:SITES.henhouse},
  {id:'ferme',name:'La ferme',site:SITES.farm},
  {id:'chevre',name:'L’enclos des chèvres',site:SITES.goatPen},
  {id:'berger',name:'La bergerie',site:SITES.fold},
  {id:'elevage',name:'Le grand élevage',site:SITES.ranchB},
];
const TASKS={
  debris:{label:'Déblayer les gravats',cost:{},hold:2,gain:{bois:2}},
  fence:{label:'Réparer la clôture',cost:{bois:3},hold:1.6},
  wall:{label:'Remonter le muret',cost:{pierre:4},hold:1.8},
  trough:{label:'Remettre l’abreuvoir en eau',cost:{bois:3,pierre:2},hold:1.6},
  garden:{label:'Replanter le potager',cost:{baie:2},hold:1.4},
};
const NAMES={bois:'bois',pierre:'pierres',baie:'baies'};
export const FS={done:[]};const LIST=[];export const FARM_WATERS=[];
const costTxt=c=>Object.entries(c).map(([k,v])=>`${v} ${NAMES[k]}`).join(', ');
const has=c=>Object.entries(c).every(([k,v])=>SV.inv[k]>=v);
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.9,...o});
function mesh(geo,mat,x,y,z,parent,rx=0,ry=0,rz=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;parent.add(m);return m}

/* ---------- visuels avant / après ---------- */
function drawTask(t){if(t.g)S.scene.remove(t.g);const g=new THREE.Group(),y=H(t.x,t.z);g.position.set(t.x,y,t.z);g.rotation.y=t.rot;S.scene.add(g);t.g=g;const done=FS.done.includes(t.id);
  const old=M(0x5a4a3a,{map:T('bois_grange',1)}),fresh=M(0xd8b98a,{map:T('bois_grange',1)}),stone=M(0x9a968e,{map:T('roche',1)});
  if(t.k==='debris'){if(done)return;for(let i=0;i<7;i++)mesh(new THREE.BoxGeometry(1.6,.08,.22),old,(Math.random()-.5)*1.4,.1+i*.05,(Math.random()-.5)*1.4,g,0,Math.random()*3,(Math.random()-.5)*.4);for(let i=0;i<5;i++)mesh(new THREE.DodecahedronGeometry(.22,0),stone,(Math.random()-.5)*1.6,.15,(Math.random()-.5)*1.6,g)}
  else if(t.k==='fence'){if(done){for(const x of[-2,0,2])mesh(new THREE.BoxGeometry(.16,1.3,.16),fresh,x,.65,0,g);for(const h of[.5,1.05])mesh(new THREE.BoxGeometry(4.3,.12,.06),fresh,0,h,0,g)}
    else{mesh(new THREE.BoxGeometry(.16,1.3,.16),old,-2,.6,0,g,0,0,.35);mesh(new THREE.BoxGeometry(.16,1.3,.16),old,2,.55,0,g,.3,0,-.2);for(let i=0;i<3;i++)mesh(new THREE.BoxGeometry(2,.1,.06),old,(i-1)*1.2,.06,(i-1)*.3,g,Math.PI/2,i,0)}}
  else if(t.k==='wall'){if(done){for(let i=0;i<6;i++)for(let r=0;r<3;r++)mesh(new THREE.DodecahedronGeometry(.32,0),stone,-1.6+i*.64+(r%2)*.3,.2+r*.32,0,g).scale.set(1.1,.7,.8)}
    else for(let i=0;i<10;i++)mesh(new THREE.DodecahedronGeometry(.28,0),stone,(Math.random()-.5)*3,.12,(Math.random()-.5)*1.2,g)}
  else if(t.k==='trough'){const wd=done?fresh:old;mesh(new THREE.BoxGeometry(2.2,.12,.8),wd,0,.45,0,g,0,0,done?0:.25);for(const s of[-1,1]){mesh(new THREE.BoxGeometry(2.2,.4,.08),wd,0,.66,s*.38,g,0,0,done?0:.25);mesh(new THREE.BoxGeometry(.12,.45,.7),wd,s*1.05,.22,0,g)}
    if(done){const w=mesh(new THREE.BoxGeometry(2,.05,.66),new THREE.MeshStandardMaterial({color:0x3a6a8a,roughness:.1,metalness:.3,transparent:true,opacity:.85}),0,.78,0,g);w.castShadow=false;
      const pm=mesh(new THREE.CylinderGeometry(.08,.08,1.4,8),M(0x5a6a70,{metalness:.7,roughness:.4}),1.4,.7,0,g);mesh(new THREE.BoxGeometry(.5,.08,.08),M(0x5a6a70,{metalness:.7}),1.2,1.35,0,g)}}
  else if(t.k==='garden'){const soil=M(0x3a2a1c);mesh(new THREE.BoxGeometry(3,.2,2),done?soil:M(0x5a5a3a),0,.1,0,g);if(done){const leaf=M(0x4a8a3a),fruit=M(0xd04a2a,{roughness:.4});for(let i=0;i<4;i++)for(let j=0;j<3;j++){mesh(new THREE.SphereGeometry(.18,7,5),leaf,-1.1+i*.73,.32,-.6+j*.6,g).scale.y=.7;if((i+j)%2)mesh(new THREE.SphereGeometry(.07,6,5),fruit,-1.1+i*.73,.42,-.6+j*.6+.1,g)}
      for(const s of[-1,1])mesh(new THREE.BoxGeometry(3.2,.3,.06),M(0xd8b98a,{map:T('bois_grange',1)}),0,.15,s*1.03,g)}else for(let i=0;i<6;i++)mesh(new THREE.ConeGeometry(.12,.5,4),M(0x7a7a3a),(Math.random()-.5)*2.6,.35,(Math.random()-.5)*1.6,g)}}

function freeSpot(cx,cz,rr,minR,maxR){for(let t=0;t<120;t++){const a=rr()*6.283,r=minR+rr()*(maxR-minR),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,p=V(x,0,z);pushOut(p,2.6);if(Math.hypot(p.x-x,p.z-z)>.01)continue;
  let sl=0;for(const[a2,b]of[[2,0],[-2,0],[0,2],[0,-2]])sl=Math.max(sl,Math.abs(H(x+a2,z+b)-H(x,z)));if(sl>.9)continue;if(LIST.some(t=>Math.hypot(t.x-x,t.z-z)<5))continue;return[x,z]}return[cx+maxR,cz]}
export function farmInit(){const rr=mulberry32(808);S.FARMS=FARMS;S.farmFS=()=>FS.done;
  for(const f of FARMS){const kinds=['debris','fence',f.id==='ferme'||f.id==='elevage'?'wall':'trough','garden'];if(f.id==='ferme')kinds.push('trough');f.tasks=[];
    for(const k of kinds){const r0=f.id==='ferme'?30:f.id==='elevage'?20:9,[x,z]=freeSpot(f.site.x,f.site.z,rr,r0,r0+12);const t={id:f.id+':'+k,k,x,z,rot:rr()*6.28,farm:f};LIST.push(t);f.tasks.push(t);drawTask(t);addCol(x,z,k==='debris'?.9:.6)}}}
export const farmDone=f=>f.tasks.every(t=>FS.done.includes(t.id));
export const farmsRestored=()=>FARMS.filter(farmDone).length;
function refreshWaters(){S.farmWaters=FARM_WATERS;FARM_WATERS.length=0;for(const t of LIST)if(t.k==='trough'&&FS.done.includes(t.id))FARM_WATERS.push({x:t.x,z:t.z,r:2.6})}

export function farmContext(P){for(const t of LIST){if(FS.done.includes(t.id))continue;if(Math.hypot(P.pos.x-t.x,P.pos.z-t.z)<2.8){const T_=TASKS[t.k],c=T_.cost;return{k:'farm',t,l:has(c)?`${T_.label}${Object.keys(c).length?' — '+costTxt(c):''} (E)`:`${T_.label} : il faut ${costTxt(c)}`}}}return null}
// renvoie {hold, done()} pour que le jeu lance l'action « maintenue »
export function farmUse(c,addRep){const t=c.t,T_=TASKS[t.k];if(!has(T_.cost)){toast(`Il te manque des matériaux : ${costTxt(T_.cost)}.`,'warn');return null}
  return{hold:T_.hold,done(){for(const[k,v]of Object.entries(T_.cost))SV.inv[k]-=v;for(const[k,v]of Object.entries(T_.gain||{}))SV.inv[k]+=v;FS.done.push(t.id);stat('farmTask');drawTask(t);refreshWaters();SND.pick();burst(V(t.x,H(t.x,t.z)+.6,t.z),0xd8b98a,14,3,.35,.8);
    const f=t.farm,n=f.tasks.filter(x=>FS.done.includes(x.id)).length;
    if(farmDone(f)){addRep(80,`${f.name} est rénovée ! Les fermiers vont revenir.`);SND.chime();toast('Chaque matin, les fermiers reconnaissants te laissent des provisions.','gold')}else addRep(12,`${TASKS[t.k].label} : fait (${n}/${f.tasks.length}).`)}}}
// provisions au lever du soleil
let lastDay=null;
export function farmTick(){const d=ENV.day;if(lastDay!=null&&d<lastDay){const n=farmsRestored()*(S.farmMult||1);if(n){SV.inv.baie+=2*n;SV.inv.bois+=2*n;SV.inv.pierre+=n;toast(`Provisions des fermiers : +${2*n} baies, +${2*n} bois, +${n} pierres.`,'gold')}}lastDay=d}
export function farmMap(g,edge){for(const f of FARMS){const[x,y]=edge(f.site.x,f.site.z),ok=farmDone(f),n=f.tasks.filter(t=>FS.done.includes(t.id)).length;
  g.fillStyle=ok?'#58c374':'#c8823a';g.beginPath();g.moveTo(x,y-9);g.lineTo(x+8,y-2);g.lineTo(x+8,y+7);g.lineTo(x-8,y+7);g.lineTo(x-8,y-2);g.fill();if(!ok){g.fillStyle='#fff';g.font='bold 13px Figtree,sans-serif';g.textAlign='center';g.fillText(n+'/'+f.tasks.length,x,y+22)}}}
export function farmNearest(P){let best=null,bd=1e9;for(const f of FARMS)if(!farmDone(f)){const d=Math.hypot(P.pos.x-f.site.x,P.pos.z-f.site.z);if(d<bd){bd=d;best=f}}return best}
// un chantier déjà fait peut être endommagé (feu, tempête) : il redevient à faire
export function breakTask(farm,kinds=['fence','garden']){const t=farm.tasks.find(t=>kinds.includes(t.k)&&FS.done.includes(t.id));if(!t)return null;FS.done=FS.done.filter(i=>i!==t.id);drawTask(t);refreshWaters();return t}
export const restoredFarms=()=>FARMS.filter(farmDone);
export const farmProgress=()=>({done:FS.done.length,total:LIST.length});
export function farmSave(){return FS.done.slice()}
export function farmLoad(d){FS.done=Array.isArray(d)?d:[];for(const t of LIST)drawTask(t);refreshWaters()}
