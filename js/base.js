// Base évolutive : la cabane terminée (niveau 1) s'améliore jusqu'au poste forestier complet (niveau 5).
import {THREE,S,toast,V} from './core.js';
import {H,T,addCol,nightAmt} from './world.js';
import {SND,burst} from './fx.js';

export const LEVELS=[
  null,
  {name:'Petite cabane de survie',desc:'Abri chaud, lit et sauvegarde.'},
  {name:'Cabane avec coffre',cost:{bois:12,pierre:6},desc:'Coffre de rangement (+50 de capacité), cheminée pour cuisiner, lanternes.'},
  {name:'Atelier de fabrication',cost:{bois:20,pierre:10},desc:'Établi : fabrication des objets avancés (sac, lampe, jumelles, appareil photo).'},
  {name:'Garage pour le quad',cost:{bois:25,pierre:15},desc:'Abri du quad : réparation gratuite et « Faire venir le quad » ici.'},
  {name:'Poste forestier complet',cost:{bois:30,pierre:20,laine:4},desc:'Réservoir d’eau, radio (les feux proches sont signalés tout seuls), mât, jardin et bancs.'},
];
const NM={bois:'bois',pierre:'pierres',laine:'laine'};
const ct=c=>Object.entries(c).map(([k,v])=>`${v} ${NM[k]}`).join(', ');
const has=c=>Object.entries(c).every(([k,v])=>(S.SV.inv[k]||0)>=v);
let G=null,lights=[];
function M(c,o={}){return new THREE.MeshStandardMaterial({color:c,roughness:.9,...o})}
function mesh(geo,mat,x,y,z,p,ry=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;p.add(m);return m}
// les ajouts sont placés dans le repère de la cabane (son entrée regarde vers +z local)
export function drawBase(){const SV=S.SV,c=SV.cabin;if(!c||c.stage<3)return;if(G)S.scene.remove(G);lights=[];G=new THREE.Group();G.position.set(c.x,H(c.x,c.z),c.z);G.rotation.y=c.rot;S.scene.add(G);const lv=SV.base||1;
  const wood=M(0xa08a6a,{map:T('bois_grange',1)}),dark=M(0x4a3422),stone=M(0x9a968e,{map:T('roche',1)}),metal=M(0x8a9298,{metalness:.6,roughness:.4});
  if(lv>=2){const ch=mesh(new THREE.BoxGeometry(1,.6,.6),dark,2.6,.3,1.9,G);mesh(new THREE.BoxGeometry(1.04,.08,.64),metal,2.6,.62,1.9,G);
    for(const sx of[-1,1]){mesh(new THREE.CylinderGeometry(.04,.04,1.6,6),dark,sx*.9,.8,1.75,G);const l=mesh(new THREE.BoxGeometry(.2,.26,.2),new THREE.MeshStandardMaterial({color:0xffd590,emissive:0xffa040,emissiveIntensity:.2}),sx*.9,1.7,1.75,G);l.castShadow=false;lights.push(l.material)}}
  if(lv>=3){const wb=new THREE.Group();wb.position.set(-3.4,0,.6);G.add(wb);mesh(new THREE.BoxGeometry(2,.12,.9),wood,0,.9,0,wb);for(const[a,b]of[[-.9,-.4],[.9,-.4],[-.9,.4],[.9,.4]])mesh(new THREE.BoxGeometry(.1,.9,.1),dark,a,.45,b,wb);
    mesh(new THREE.BoxGeometry(.5,.08,.1),metal,-.4,1,0,wb,.4);mesh(new THREE.CylinderGeometry(.06,.06,.4,8),dark,.5,1.05,.1,wb);addCol(c.x+Math.cos(c.rot)*-3.4,c.z-Math.sin(c.rot)*-3.4,.8)}
  if(lv>=4){const gr=new THREE.Group();gr.position.set(5.6,0,-.4);G.add(gr);for(const[a,b]of[[-1.6,-1.8],[1.6,-1.8],[-1.6,1.8],[1.6,1.8]])mesh(new THREE.BoxGeometry(.16,2.4,.16),dark,a,1.2,b,gr);
    const rf=mesh(new THREE.BoxGeometry(3.8,.12,4.2),M(0x7a6050,{map:T('tuiles',1)}),0,2.5,0,gr);rf.rotation.z=.12;mesh(new THREE.BoxGeometry(.1,1.6,4),wood,-1.6,.8,0,gr);
    S.garage={x:c.x+Math.cos(c.rot)*5.6+Math.sin(c.rot)*-.4,z:c.z-Math.sin(c.rot)*5.6+Math.cos(c.rot)*-.4,yaw:c.rot}}
  if(lv>=5){mesh(new THREE.CylinderGeometry(.06,.08,7,8),metal,-2,3.5,3.2,G);const fl=mesh(new THREE.PlaneGeometry(1.2,.8),M(0x2f6a3a,{side:THREE.DoubleSide}),-1.4,6.5,3.2,G);S.baseFlag=fl;
    mesh(new THREE.CylinderGeometry(.7,.7,1.5,14),M(0x4a6f8a,{metalness:.5,roughness:.4}),-3,.75,-1.6,G);S.baseWater={x:c.x+Math.cos(c.rot)*-3+Math.sin(c.rot)*-1.6,z:c.z-Math.sin(c.rot)*-3+Math.cos(c.rot)*-1.6,r:2.4};
    mesh(new THREE.BoxGeometry(.3,.5,.3),metal,1.4,3.2,-.6,G);mesh(new THREE.CylinderGeometry(.015,.015,1.4,4),metal,1.4,4,-.6,G);
    for(const sx of[-1,1])mesh(new THREE.BoxGeometry(1.6,.1,.4),wood,sx*2.2,.45,4,G);const fm=M(0xd04a7a);for(let i=0;i<10;i++)mesh(new THREE.SphereGeometry(.12,6,5),i%2?fm:M(0xf2c230),-1.2+i*.27,.15,4.6,G).castShadow=false}}
export function baseContext(P){const SV=S.SV,c=SV.cabin;if(!c||c.stage<3)return null;const d={x:c.x+Math.sin(c.rot)*2.6,z:c.z+Math.cos(c.rot)*2.6};const lv=SV.base||1;
  if(Math.hypot(P.pos.x-d.x,P.pos.z-d.z)<2.6||Math.hypot(P.pos.x-c.x,P.pos.z-c.z)>6)return null;
  if(lv<5){const n=LEVELS[lv+1];return{k:'upgrade',l:has(n.cost)?`Améliorer la base : ${n.name} — ${ct(n.cost)} (E)`:`Prochain niveau : ${n.name} — il faut ${ct(n.cost)}`}}return null}
export function baseUse(){const SV=S.SV,lv=SV.base||1,n=LEVELS[lv+1];if(!n||!has(n.cost)){toast(n?`Il te manque des matériaux : ${ct(n.cost)}.`:'Ta base est au niveau maximal.','warn');return null}
  return{hold:3,done(){for(const[k,v]of Object.entries(n.cost))SV.inv[k]-=v;SV.base=lv+1;drawBase();SND.chime();burst(V(SV.cabin.x,H(SV.cabin.x,SV.cabin.z)+1.5,SV.cabin.z),0xd8b98a,20,3,.4,.9);S.addXp(60+lv*30,`Base améliorée : ${n.name} !`);S.onBase&&S.onBase(SV.base)}}}
export function baseTick(dt){for(const m of lights)m.emissiveIntensity=.2+nightAmt()*1.6;if(S.baseFlag)S.baseFlag.rotation.y=Math.sin(S.time*2)*.3}
