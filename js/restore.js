// Restauration écologique : replanter (zones brûlées ou reboisement), jeunes arbres qui grandissent, décharges devenues clairières fleuries,
// retour progressif des animaux et des promeneurs selon la réputation de la vallée.
import {THREE,S,toast,V,RR} from './core.js';
import {H,pathDist,WR} from './world.js';
import {SND,burst} from './fx.js';
import {stat} from './progress.js';

export const RS={saps:[],flowers:[],stage:0};
const trunkM=new THREE.MeshStandardMaterial({color:0x6a4a30,roughness:1}),leafM=new THREE.MeshStandardMaterial({color:0x3a7a3a,roughness:.9,flatShading:true});
function sapMesh(s){if(s.g)S.scene.remove(s.g);const g=new THREE.Group(),k=.2+s.age*.8;g.position.set(s.x,H(s.x,s.z),s.z);g.scale.setScalar(k);S.scene.add(g);
  const t=new THREE.Mesh(new THREE.CylinderGeometry(.06,.1,1.2,6),trunkM);t.position.y=.6;t.castShadow=true;g.add(t);for(let i=0;i<3;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(.7-i*.18,1,7),leafM);c.position.y=1.2+i*.55;c.castShadow=true;g.add(c)}
  if(s.age<1){const st=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,1.4,4),trunkM);st.position.set(.25,.7,0);g.add(st)}s.g=g;s.k=Math.round(s.age*10)}
function zoneAt(x,z){return(S.burntZones?S.burntZones():[]).find(b=>Math.hypot(x-b.x,z-b.z)<b.r)}
export function restoreContext(P){if(!(S.SV.inv.plant>0)||P.quad||P.tower)return null;const z=zoneAt(P.pos.x,P.pos.z);
  if(RS.saps.some(s=>Math.hypot(s.x-P.pos.x,s.z-P.pos.z)<2.5))return null;
  if(z)return{k:'replant',z,l:`Replanter un arbre dans la zone brûlée — 1 plant (${RS.saps.filter(s=>s.zone===z.id).length}/3) (E)`};
  if(pathDist(P.pos.x,P.pos.z)>3&&S.P.zone!=='montagnes')return{k:'replant',l:'Planter un arbre (reboisement) — 1 plant (E)'};return null}
export function restoreUse(c){const P=S.P;return{hold:1.5,done(){S.SV.inv.plant--;const x=P.pos.x+Math.sin(P.yaw)*1.2,z=P.pos.z+Math.cos(P.yaw)*1.2,s={x,z,age:0,zone:c.z?c.z.id:null};RS.saps.push(s);sapMesh(s);stat('plantTree');SND.dig();burst(V(x,H(x,z)+.3,z),0x5a4632,8,2,.3,.6);S.addXp(8,'Arbre planté.')}}}
let t2=0;
export function restoreTick(dt){for(const s of RS.saps){if(s.age<1){s.age=Math.min(1,s.age+dt/600);if(Math.round(s.age*10)!==s.k)sapMesh(s)}}
  t2-=dt;if(t2>0)return;t2=2;
  // zones brûlées entièrement replantées et arbres adultes : la forêt repousse
  for(const z of(S.burntZones?S.burntZones():[]).slice()){const ss=RS.saps.filter(s=>s.zone===z.id);if(ss.length>=3&&ss.every(s=>s.age>=1)){S.unburn(z);for(const s of ss)s.zone=null;stat('regrow');S.addXp(60,'La forêt a repoussé sur une zone brûlée !');SND.chime()}}
  // décharges nettoyées : clairières fleuries
  (S.dumps||[]).forEach((d,i)=>{if(RS.flowers.includes(i))return;if(S.dumpClean&&S.dumpClean(i)){RS.flowers.push(i);flowers(d);stat('bloom');if(S.loaded){toast('La décharge nettoyée est devenue une clairière fleurie !','gold');S.addXp(30)}}});
  // retour des animaux et des promeneurs avec la réputation de la vallée
  const pct=S.valleyPct?S.valleyPct():0,st=pct>=61?2:pct>=41?1:0;while(RS.stage<st){RS.stage++;S.wildExtra&&S.wildExtra(6);S.moreHikers&&S.moreHikers(1);if(S.loaded)toast(RS.stage===1?'La vallée revit : de nouveaux animaux sont arrivés !':'Les écosystèmes se rétablissent : la faune s’installe et les promeneurs reviennent.','gold')}}
const flowerCols=[0xe84a7a,0xf2c230,0xffffff,0x9a6ae8];
function flowers([x,z]){const g=new THREE.Group();g.position.set(x,0,z);S.scene.add(g);for(let i=0;i<40;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*7,fx=Math.cos(a)*r,fz=Math.sin(a)*r;const m=new THREE.Mesh(new THREE.SphereGeometry(.09,6,5),new THREE.MeshStandardMaterial({color:flowerCols[i%4],roughness:.6}));m.position.set(fx,H(x+fx,z+fz)+.18,fz);g.add(m);
  const st=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.18,4),new THREE.MeshStandardMaterial({color:0x3a7a2a}));st.position.set(fx,H(x+fx,z+fz)+.09,fz);g.add(st)}}
export function restoreSave(){return{saps:RS.saps.map(s=>[s.x,s.z,s.age,s.zone]),flowers:RS.flowers,stage:RS.stage}}
export function restoreLoad(d){if(!d)return;RS.saps=(d.saps||[]).map(([x,z,age,zone])=>({x,z,age,zone}));for(const s of RS.saps)sapMesh(s);RS.flowers=d.flowers||[];for(const i of RS.flowers)if(S.dumps&&S.dumps[i])flowers(S.dumps[i]);
  const st=d.stage||0;while(RS.stage<st){RS.stage++;S.wildExtra&&S.wildExtra(6);S.moreHikers&&S.moreHikers(1)}}
export const sapCount=()=>RS.saps.length;
