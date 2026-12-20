// Événements aléatoires : animal blessé, malade ou piégé, animal égaré, randonneur perdu, arbre tombé, clôture endommagée,
// panne du quad, tempête, livraison urgente, intervention sur un feu qui menace un bâtiment. Un seul à la fois, espacés.
import {THREE,S,toast,clamp,V,RR} from './core.js';
import {H,SITES,addCol,removeCol,ENV,WR,pathDist} from './world.js';
import {SND,burst} from './fx.js';
import {startRescue} from './wildlife.js';
import {lostHiker} from './npc.js';
import {restoredFarms,breakTask,FARMS,FS} from './farms.js';
import {stat} from './progress.js';

const $=id=>document.getElementById(id);
export const EV={cur:null,t:200,done:0};
const DIRS=['au nord','au nord-est','à l’est','au sud-est','au sud','au sud-ouest','à l’ouest','au nord-ouest'];
const dirTo=(x,z)=>{const a=Math.atan2(x-S.P.pos.x,-(z-S.P.pos.z));return DIRS[(Math.round(a/(Math.PI/4))+8)%8]};

/* ---------- arbres tombés ---------- */
const TREES=[];const barkM=new THREE.MeshStandardMaterial({color:0x5a4030,roughness:1}),leafM=new THREE.MeshStandardMaterial({color:0x2a4a24,roughness:.95,flatShading:true});
export function fallTreeNow(){const T=fallTree();if(T){toast(`La tempête a abattu un arbre sur un chemin ${dirTo(T.x,T.z)}.`,'warn')}return T}
function fallTree(){for(let t=0;t<80;t++){const a=Math.random()*6.28,r=RR(40,160),x=S.P.pos.x+Math.cos(a)*r,z=S.P.pos.z+Math.sin(a)*r;if(Math.hypot(x,z)>WR-15||pathDist(x,z)>2.5)continue;
  const g=new THREE.Group(),y=H(x,z),rot=Math.random()*6.28;g.position.set(x,y,z);g.rotation.y=rot;const tr=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,7,8),barkM);tr.rotation.z=Math.PI/2;tr.position.y=.35;tr.castShadow=true;g.add(tr);
  for(let i=0;i<4;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.2,7),leafM);c.rotation.z=-Math.PI/2;c.position.set(2+i*.7,.8,(i%2?.5:-.5));c.castShadow=true;g.add(c)}S.scene.add(g);
  const cols=[];for(let k=-2;k<=2;k++){const cx=x+Math.cos(rot)*k*1.4,cz=z-Math.sin(rot)*k*1.4;addCol(cx,cz,.7);cols.push([cx,cz])}const T={x,z,g,cols};TREES.push(T);return T}return null}
function clearTree(T){S.scene.remove(T.g);for(const[x,z]of T.cols)removeCol(x,z);TREES.splice(TREES.indexOf(T),1);S.SV.inv.bois+=4;stat('bois',4);burst(V(T.x,H(T.x,T.z)+.5,T.z),0x7a5a3a,16,3,.4,.8)}

/* ---------- livraison ---------- */
let crate=null;function makeCrate(x,z){const m=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.5),new THREE.MeshStandardMaterial({color:0xa07a4a,roughness:.9}));m.position.set(x,H(x,z)+.25,z);m.castShadow=true;S.scene.add(m);return m}

/* ---------- lancement ---------- */
const TYPES=[['trail',2],['transport',2],['injured',3],['sick',2],['trapped',2],['lostAnimal',2],['hiker',2],['tree',2],['fence',2],['storm',1],['delivery',2],['fire',2],['quad',1]];
function start(k){const P=S.P;let e=null;
  if(k==='injured'||k==='sick'||k==='trapped'){const a=startRescue(k);if(!a)return null;e={k,a,title:k==='injured'?'Animal blessé':k==='sick'?'Animal malade':'Animal pris au piège',x:()=>a.pos.x,z:()=>a.pos.z,done:()=>!a.rescue,xp:0};
    toast(`${e.title} signalé ${dirTo(a.pos.x,a.pos.z)} !${k!=='trapped'?' Prends une trousse au poste.':''}`,'warn')}
  else if(k==='lostAnimal'){const a=startRescue('lost');if(!a)return null;e={k,a,title:'Animal égaré',x:()=>a.pos.x,z:()=>a.pos.z,done:()=>!a.rescue,xp:0};toast(`Un animal de ferme s’est égaré ${dirTo(a.pos.x,a.pos.z)}.`,'warn')}
  else if(k==='hiker'){const n=lostHiker();if(!n)return null;e={k,n,title:'Randonneur perdu',x:()=>n.pos.x,z:()=>n.pos.z,done:()=>n.hidden,xp:80,limit:600};toast(`Un randonneur s’est perdu ${dirTo(n.pos.x,n.pos.z)} ! Retrouve-le et ramène-le au poste.`,'warn')}
  else if(k==='tree'){const T=fallTree();if(!T)return null;e={k,trees:[T],title:'Arbre tombé sur un chemin',x:()=>T.x,z:()=>T.z,done:()=>!TREES.includes(T),xp:40};toast(`Un arbre est tombé sur un chemin ${dirTo(T.x,T.z)}.`,'warn')}
  else if(k==='storm'){if(ENV.weather==='orage')return null;ENV.weather='orage';ENV.wT=150;const t1=fallTree(),t2=fallTree();const trees=[t1,t2].filter(Boolean);if(!trees.length)return null;
    e={k,trees,title:'Tempête : arbres tombés',x:()=>trees.find(t=>TREES.includes(t))?.x??0,z:()=>trees.find(t=>TREES.includes(t))?.z??0,done:()=>trees.every(t=>!TREES.includes(t)),xp:90};toast('Tempête ! Des arbres sont tombés sur les chemins.','warn')}
  else if(k==='fence'){const f=restoredFarms();if(!f.length)return null;const farm=f[Math.floor(Math.random()*f.length)],t=breakTask(farm,['fence']);if(!t)return null;
    e={k,title:`Clôture endommagée (${farm.name.toLowerCase()})`,x:()=>t.x,z:()=>t.z,done:()=>FS.done.includes(t.id),xp:40};toast(`Le vent a abîmé la clôture de ${farm.name.toLowerCase()}.`,'warn')}
  else if(k==='quad'){if(!P.quad||Math.abs(S.QD.speed)<5)return null;S.QD.broken=true;e={k,title:'Panne du quad',x:()=>S.QD.pos.x,z:()=>S.QD.pos.z,done:()=>!S.QD.broken,xp:30};toast('Panne ! Le quad tousse et n’avance presque plus. Descends et répare-le (E, 2 bois) ou va voir Marco.','warn')}
  else if(k==='delivery'){const f=restoredFarms(),dest=(f.length?f[Math.floor(Math.random()*f.length)]:FARMS[Math.floor(Math.random()*FARMS.length)]),st=SITES.station;crate=makeCrate(st.x+3,st.z-6);
    e={k,dest,title:`Livraison urgente : ${dest.name}`,stage:0,x:()=>e.stage?dest.site.x:st.x+3,z:()=>e.stage?dest.site.z:st.z-6,done:()=>e.stage===2,xp:90,limit:300};toast(`Livraison urgente pour ${dest.name.toLowerCase()} ! Prends la caisse devant le poste (5 min).`,'warn')}
  else if(k==='trail'){if(!S.startTrail||!S.startTrail())return null;e={k,title:'Piste d’un animal rare',x:()=>S.trailPos()?.x??P.pos.x,z:()=>S.trailPos()?.z??P.pos.z,done:()=>!S.trailPos(),xp:40,limit:900}}
  else if(k==='transport'){if(!(S.QD&&S.QD.up.remorque))return null;let dp=null;for(let t=0;t<60&&!dp;t++){const a=Math.random()*6.28,r=RR(60,150),x=P.pos.x+Math.cos(a)*r,z=P.pos.z+Math.sin(a)*r;if(Math.hypot(x,z)<WR-20&&pathDist(x,z)<5)dp={x,z}}if(!dp)return null;
    const f=restoredFarms(),dest=f.length?f[Math.floor(Math.random()*f.length)].site:SITES.station,name=f.length?f.find(x=>x.site===dest).name.toLowerCase():'le poste de garde',toN=f.length?'à '+name:'au poste de garde';const pile=new THREE.Group();pile.position.set(dp.x,H(dp.x,dp.z),dp.z);for(let i=0;i<6;i++){const l=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,1.6,8).rotateX(Math.PI/2),barkM);l.position.set((i%3-1)*.38,.18+Math.floor(i/3)*.34,0);l.castShadow=true;pile.add(l)}S.scene.add(pile);
    e={k,pile,dp,dest,destName:name,stage:0,title:`Transport de bois pour ${name}`,toN,x:()=>e.stage?dest.x:dp.x,z:()=>e.stage?dest.z:dp.z,done:()=>e.stage===2,xp:110,limit:600};toast(`Mission de transport : charge le tas de bois ${dirTo(dp.x,dp.z)} sur ta remorque et livre-le ${toN}.`,'warn')}
  else if(k==='fire'){const f=S.fireApi&&S.fireApi.urgent();if(!f)return null;e={k,f,title:`Intervention urgente : feu près de ${f.threatName}`,x:()=>f.x,z:()=>f.z,done:()=>!f.alive,xp:70,limit:420}}
  if(e){e.k=k;e.t0=S.time;EV.cur=e;SND.bell();stat('eventStart')}return e}
export const startEvent=k=>start(k);
export function eventsTick(dt,G){const P=S.P,e=EV.cur;
  if(!e){if(G.mission<3||S.state!=='play')return;EV.t-=dt;if(EV.t<=0){EV.t=RR(25,45);let tot=TYPES.reduce((a,t)=>a+t[1],0),r=Math.random()*tot;for(const[k,w]of TYPES){r-=w;if(r<=0){if(start(k))EV.t=RR(200,330);break}}}hudEvent();return}
  if(e.k==='delivery'&&e.stage===1&&crate){crate.position.set(P.pos.x,P.pos.y+(P.quad?1.2:1.6),P.pos.z);crate.rotation.y=P.yaw}
  if(e.done()){EV.cur=null;EV.done++;stat('event');if(e.xp)S.addXp(e.xp,`${e.title} : réglé !`);SND.chime();if(crate){S.scene.remove(crate);crate=null}}
  else if(e.limit&&S.time-e.t0>e.limit){toast(`${e.title} : trop tard…`,'warn');if(e.pile)S.scene.remove(e.pile);if(S.QD)S.QD.cargo=0;if(e.k==='trail'&&S.endTrail)S.endTrail();if(crate){S.scene.remove(crate);crate=null}if(e.n){e.n.lost=false;e.n.follow=false}EV.cur=null}
  hudEvent()}
function hudEvent(){const e=EV.cur,b=$('evt');if(!e){b.classList.add('hide');return}const x=e.x(),z=e.z(),d=Math.round(Math.hypot(x-S.P.pos.x,z-S.P.pos.z));let t=`🚨 ${e.title} — ${dirTo(x,z)}, ${d} m`;
  if(e.limit){const left=Math.max(0,e.limit-(S.time-e.t0));t+=` · ${Math.floor(left/60)}:${String(Math.floor(left%60)).padStart(2,'0')}`}b.textContent=t;b.classList.remove('hide')}
export function eventContext(P){const e=EV.cur;
  for(const T of TREES)if(Math.hypot(P.pos.x-T.x,P.pos.z-T.z)<4.2)return{k:'tree',T,l:'Dégager l’arbre tombé (E)'};
  if(e&&e.k==='transport'){if(e.stage===0&&P.quad&&Math.hypot(P.pos.x-e.dp.x,P.pos.z-e.dp.z)<7)return{k:'load',l:'Charger le bois sur la remorque (E)'};
    if(e.stage===1&&P.quad&&Math.hypot(P.pos.x-e.dest.x,P.pos.z-e.dest.z)<14)return{k:'unload',l:`Décharger le bois ${e.toN} (E)`}}
  if(e&&e.k==='delivery'){if(e.stage===0&&crate&&Math.hypot(P.pos.x-crate.position.x,P.pos.z-crate.position.z)<2.4)return{k:'crate',l:'Prendre la caisse à livrer (E)'};
    if(e.stage===1&&Math.hypot(P.pos.x-e.dest.site.x,P.pos.z-e.dest.site.z)<12)return{k:'deliver',l:`Livrer la caisse à ${e.dest.name.toLowerCase()} (E)`}}
  if(S.QD&&S.QD.broken&&!P.quad&&Math.hypot(P.pos.x-S.QD.pos.x,P.pos.z-S.QD.pos.z)<2.8)return{k:'fixquad',l:S.SV.inv.bois>=2?'Réparer le quad — 2 bois (E)':'Réparer le quad : il faut 2 bois (ou Marco au poste)'};
  return null}
export function eventUse(c){const e=EV.cur;
  if(c.k==='tree')return{hold:S.SV.eq.hache?1.5:3,done(){clearTree(c.T);toast('Chemin dégagé (+4 bois).','gold')}};
  if(c.k==='load'){e.stage=1;S.QD.cargo=1;S.scene.remove(e.pile);SND.pick();toast(`Bois chargé ! Direction : ${e.destName}.`,'gold');return{hold:0,done(){}}}
  if(c.k==='unload'){e.stage=2;S.QD.cargo=0;S.SV.inv.baie+=6;toast('Livraison faite (+6 baies de remerciement).','gold');return{hold:0,done(){}}}
  if(c.k==='crate'){e.stage=1;toast(`Caisse chargée. Direction ${e.dest.name.toLowerCase()} !`,'gold');SND.pick();return{hold:0,done(){}}}
  if(c.k==='deliver'){e.stage=2;return{hold:0,done(){}}}
  if(c.k==='fixquad'){if(S.SV.inv.bois<2){toast('Il faut 2 bois pour réparer le quad.','warn');return null}return{hold:3,done(){S.SV.inv.bois-=2;S.QD.broken=false;toast('Quad réparé !','gold')}}}
  return null}
export function eventMap(g,edge){const e=EV.cur;if(!e)return;const[x,y]=edge(e.x(),e.z()),p=1+Math.sin(S.time*7)*.2;g.strokeStyle='#ff4a3a';g.lineWidth=3;g.beginPath();g.arc(x,y,10*p,0,7);g.stroke()}
// les arbres tombés et l'événement en cours ne sont pas sauvegardés : ils disparaissent au rechargement
