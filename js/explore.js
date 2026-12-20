// Exploration : lieux à découvrir (grotte, cascade, mine, refuge, ruines, points de vue) avec une activité chacun,
// pistage d'animaux rares, tente de campement, expéditions et secrets (cerf blanc, arbre millénaire, grotte secrète, refuge oublié, trésor mystérieux).
import {THREE,S,toast,clamp,V,RR,mulberry32} from './core.js';
import {H,SITES,WR,ENV,nightAmt,pushOut,addCol,removeCol,T,zoneAt} from './world.js';
import {SND,burst} from './fx.js';
import {buildQuad} from './models.js';
import {stat} from './progress.js';
import {give} from './craft.js';

const $=id=>document.getElementById(id);
export const EX={found:[],res:{},frag:[],runes:[],tent:null,trails:0,rare:[],chest:false};
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.9,...o});
const DIRS=['au nord','au nord-est','à l’est','au sud-est','au sud','au sud-ouest','à l’ouest','au nord-ouest'];
const dirTo=(x,z)=>{const a=Math.atan2(x-S.P.pos.x,-(z-S.P.pos.z));return DIRS[(Math.round(a/(Math.PI/4))+8)%8]};
function mesh(geo,mat,x,y,z,p){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;(p||S.scene).add(m);return m}
function rock(p,x,y,z,s,mat){const g=new THREE.DodecahedronGeometry(s,1),pp=g.attributes.position;for(let i=0;i<pp.count;i++){const k=1+Math.sin(pp.getX(i)*3+pp.getZ(i)*2)*.15;pp.setXYZ(i,pp.getX(i)*k,pp.getY(i)*(.8+k*.2),pp.getZ(i)*k)}g.computeVertexNormals();return mesh(g,mat,x,y,z,p)}
function highest(cx,cz,R){let best=[cx,cz],bh=-1e9;for(let i=0;i<120;i++){const a=i*2.4,r=Math.sqrt(i/120)*R,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(Math.hypot(x,z)>WR-12)continue;const h=H(x,z);if(h>bh){bh=h;best=[x,z]}}return best}
export const PLACES=[];
function place(id,name,x,z,r,desc,secret=false){const p={id,name,x,z,r,desc,secret,y:H(x,z)};PLACES.push(p);return p}
let stoneM,crystalM,woodM;

/* ---------- construction des lieux ---------- */
function build(){stoneM=M(0x8a8680,{map:T('roche',1)});crystalM=new THREE.MeshStandardMaterial({color:0x8ad8ff,emissive:0x2a7aa8,emissiveIntensity:.8,roughness:.2,metalness:.1,transparent:true,opacity:.9});woodM=M(0x7a5a3a,{map:T('bois_grange',1)});
  // grotte des cristaux
  {const p=place('grotte','Grotte des cristaux',-120,-216,14,'Une grotte sombre aux cristaux bleus. Il faut une lampe pour les ramasser.');const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);
    for(let i=0;i<9;i++){const a=-Math.PI*.15+i/8*Math.PI*1.3;rock(g,Math.cos(a)*5,1.5+Math.sin(i)*1.2,Math.sin(a)*5,2.4,stoneM)}rock(g,0,4.8,0,4,stoneM);const dark=mesh(new THREE.CircleGeometry(2.2,16),new THREE.MeshBasicMaterial({color:0x050505}),0,1.6,3.8,g);dark.castShadow=false;
    p.nodes=[];for(let i=0;i<4;i++){const c=mesh(new THREE.OctahedronGeometry(.45,0),crystalM,-2+i*1.3,.5,(i%2?-1.5:-.4),g);c.scale.y=1.8;p.nodes.push({m:c,x:p.x-2+i*1.3,z:p.z+(i%2?-1.5:-.4)})}addCol(p.x,p.z-4.5,3)}
  // cascade et son bassin (lieu de pêche à truites)
  {const p=place('cascade','Cascade du Val',-150,-164,12,'Une cascade et son bassin : la pêche à la truite y est excellente.');const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);
    for(let i=0;i<7;i++)rock(g,-6+i*2,3+Math.abs(i-3)*.6,-6,3,stoneM);const fall=mesh(new THREE.PlaneGeometry(2.6,9,1,8),new THREE.MeshStandardMaterial({color:0xcfe8ff,transparent:true,opacity:.7,roughness:.1,emissive:0x2a4a5a}),0,4.4,-4.2,g);fall.castShadow=false;p.fall=fall;
    const pool=mesh(new THREE.CircleGeometry(4.5,24),new THREE.MeshStandardMaterial({color:0x2a5a6a,roughness:.05,metalness:.3,transparent:true,opacity:.85}),0,.12,0,g);pool.rotation.x=-Math.PI/2;pool.castShadow=false;
    S.fishSpots=(S.fishSpots||[]).concat([{x:p.x,z:p.z,r:4.5,trout:1,y:p.y+.05}]);p.water={x:p.x,z:p.z,r:6};
    place('secret_grotte','Grotte secrète (derrière la cascade)',p.x,p.z-7.5,3,'Un passage caché derrière la chute d’eau.',true)}
  // mine abandonnée
  {const p=place('mine','Mine abandonnée',206,-204,12,'Des galeries désertées. Avec une pioche, on y extrait encore de la pierre… et parfois une pépite.');const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);
    for(const sx of[-1.6,1.6])mesh(new THREE.BoxGeometry(.3,3.2,.3),woodM,sx,1.6,0,g);mesh(new THREE.BoxGeometry(3.8,.3,.4),woodM,0,3.2,0,g);rock(g,-4,2,-2,3,stoneM);rock(g,4,2,-2,3,stoneM);rock(g,0,4.5,-3,3.6,stoneM);mesh(new THREE.PlaneGeometry(3,3),new THREE.MeshBasicMaterial({color:0x050505}),0,1.5,-.4,g);
    for(const sx of[-.5,.5])mesh(new THREE.BoxGeometry(.08,.06,8),M(0x5a5a5a,{metalness:.6}),sx,.05,3.5,g);const cart=mesh(new THREE.BoxGeometry(1.2,.7,1.6),M(0x6a4a2a),0,.5,4.5,g);
    p.nodes=[];for(let i=0;i<3;i++){const x=p.x-4+i*4,z=p.z+3+(i%2)*2;const n=rock(S.scene,x,H(x,z)+.4,z,.7,M(0x6a6058,{metalness:.3}));const dots=mesh(new THREE.SphereGeometry(.12,6,5),M(0xe2b840,{metalness:.9,roughness:.3}),x+.3,H(x,z)+.7,z+.3);p.nodes.push({m:n,d:dots,x,z})}addCol(p.x,p.z-2,3)}
  // refuge des cimes
  {const p=place('refuge','Refuge des cimes',58,-242,10,'Un abri de montagne : repos, chaleur, eau et sauvegarde.');const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);mesh(new THREE.BoxGeometry(5,2.6,4),woodM,0,1.3,0,g);const r=new THREE.ConeGeometry(4,1.8,4);r.rotateY(Math.PI/4);mesh(r,M(0x6a5a4a,{map:T('tuiles',1)}),0,3.4,0,g);mesh(new THREE.BoxGeometry(1,1.8,.1),M(0x3a2616),0,.9,2.02,g);
    const w=mesh(new THREE.BoxGeometry(.8,.6,.08),new THREE.MeshStandardMaterial({color:0xffd590,emissive:0xffa040,emissiveIntensity:.6}),1.6,1.6,2.02,g);w.castShadow=false;addCol(p.x,p.z,2.8);p.door={x:p.x,z:p.z+3.2};p.water={x:p.x+3.5,z:p.z,r:2.5};mesh(new THREE.CylinderGeometry(.5,.5,1,12),M(0x4a6f8a,{metalness:.5}),3.5,.5,0,g)}
  // ruines et fragments de la légende
  {const p=place('ruines','Ruines de l’ancienne abbaye',-206,82,16,'Des murs écroulés. Trois fragments gravés racontent une légende.');const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);const rr=mulberry32(77);
    for(let w=0;w<5;w++){const a=w/5*6.28,len=3+rr()*3;for(let i=0;i<len;i++)for(let h=0;h<1+Math.floor(rr()*4);h++){const s=mesh(new THREE.BoxGeometry(.9,.6,.6),stoneM,Math.cos(a)*7+Math.sin(a)*i*.95,.3+h*.6,Math.sin(a)*7-Math.cos(a)*i*.95,g);s.rotation.y=-a}}
    for(let i=0;i<3;i++){const c=mesh(new THREE.CylinderGeometry(.4,.45,2.6+rr()*2,10),stoneM,-3+i*3,1.3,-2,g)}
    p.frags=[];for(let i=0;i<3;i++){const a=i*2.1+.5,x=p.x+Math.cos(a)*10,z=p.z+Math.sin(a)*10;const m=mesh(new THREE.BoxGeometry(.5,.7,.12),new THREE.MeshStandardMaterial({color:0xb8b0a0,emissive:0x3a3420,roughness:.8}),x,H(x,z)+.35,z);m.rotation.y=a;p.frags.push({m,x,z,i})}}
  // points de vue (au plus haut)
  [[0,-286,'Belvédère du Nord'],[176,-244,'Pic de l’Aigle'],[-236,-232,'Crête du Couchant']].forEach(([cx,cz,n],i)=>{const[x,z]=highest(cx,cz,30);const p=place('vue'+i,n,x,z,6,'Un panorama exceptionnel sur toute la vallée.');const g=new THREE.Group();g.position.set(x,p.y,z);S.scene.add(g);
    mesh(new THREE.BoxGeometry(1.8,.12,.5),woodM,0,.5,1.5,g);for(const sx of[-.7,.7])mesh(new THREE.BoxGeometry(.1,.5,.4),woodM,sx,.25,1.5,g);const tel=mesh(new THREE.CylinderGeometry(.06,.1,.7,8),M(0x8a7a3a,{metalness:.7,roughness:.3}),0,1.2,0,g);tel.rotation.x=1.2;mesh(new THREE.CylinderGeometry(.04,.04,1,6),M(0x3a3a3a),0,.6,0,g)});
  // secrets : arbre millénaire, refuge oublié
  {const p=place('arbre','Arbre millénaire',-238,18,8,'Un chêne immense, plus vieux que la vallée elle-même.',true);const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);mesh(new THREE.CylinderGeometry(1.1,1.9,10,12),M(0x5a4030),0,5,0,g);
    for(let i=0;i<14;i++){const a=i*2.4,r=2+i%3*1.5;mesh(new THREE.IcosahedronGeometry(3+i%3,1),new THREE.MeshStandardMaterial({color:0x3a6a2a,roughness:.9,flatShading:true}),Math.cos(a)*r,10+Math.sin(i)*2,Math.sin(a)*r,g)}addCol(p.x,p.z,2)}
  {const p=place('refuge_oublie','Refuge oublié',-262,-118,8,'Une cabane engloutie par la forêt, connue des seuls anciens.',true);const g=new THREE.Group();g.position.set(p.x,p.y,p.z);S.scene.add(g);const b=mesh(new THREE.BoxGeometry(3.4,2,2.8),M(0x5a4a3a,{map:T('bois_grange',1)}),0,1,0,g);b.rotation.z=.06;const r=new THREE.ConeGeometry(2.8,1.4,4);r.rotateY(Math.PI/4);mesh(r,M(0x3a5a2a),0,2.5,0,g).rotation.z=.1;addCol(p.x,p.z,2.2)}
  // dégage les arbres (et leurs collisions) autour des lieux pour qu'on les voie
  const mat=new THREE.Matrix4(),pos=new THREE.Vector3(),zero=new THREE.Matrix4().makeScale(0,0,0);for(const im of[...(S.treeAll||[]),...(S.cliffMesh?[S.cliffMesh]:[])]){let ch=false;for(let i=0;i<im.count;i++){im.getMatrixAt(i,mat);pos.setFromMatrixPosition(mat);for(const p of PLACES){if(p.id==='arbre'||p.id==='refuge_oublie')continue;if(Math.hypot(pos.x-p.x,pos.z-p.z)<p.r+6){im.setMatrixAt(i,zero);removeCol(pos.x,pos.z);ch=true;break}}}if(ch)im.instanceMatrix.needsUpdate=true}}

/* ---------- pistage ---------- */
const RARE={lynx:{name:'Lynx',xp:120},loup:{name:'Loup gris',xp:150},cerfblanc:{name:'Cerf blanc',xp:300}};
const CLUES=[['empreintes','Empreintes fraîches'],['branches','Branches cassées'],['poils','Touffe de poils'],['crottes','Crottes encore tièdes'],['couche','Herbe couchée : une couche de repos'],['repas','Restes d’un repas']];
let trail=null,rareA=null;
function clueMesh(type,x,z){const g=new THREE.Group(),y=H(x,z);g.position.set(x,y,z);S.scene.add(g);const brown=M(0x4a3626),
  mk={empreintes:()=>{for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.CircleGeometry(.12,8),new THREE.MeshBasicMaterial({color:0x2a1e14,transparent:true,opacity:.8}));m.rotation.x=-Math.PI/2;m.position.set(i*.35,.03,(i%2)*.25);g.add(m)}},
  branches:()=>{for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(.03,.04,.8,5),brown);m.rotation.set(Math.PI/2,i,0.3);m.position.set(i*.2,.05,0);g.add(m)}},
  poils:()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.15,6,5),M(0x9a8a7a));m.position.y=.1;m.scale.set(1.4,.5,1);g.add(m)},
  crottes:()=>{for(let i=0;i<4;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.05,5,4),M(0x2a2014));m.position.set(i*.08,.04,(i%2)*.06);g.add(m)}},
  couche:()=>{const m=new THREE.Mesh(new THREE.CircleGeometry(.9,12),new THREE.MeshBasicMaterial({color:0x8a8a4a,transparent:true,opacity:.6}));m.rotation.x=-Math.PI/2;m.position.y=.04;g.add(m)},
  repas:()=>{for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.3,5),M(0xe8e0d0));m.rotation.set(Math.PI/2,i*1.2,0);m.position.set(i*.12,.04,0);g.add(m)}}};mk[type]();
  const glow=new THREE.Mesh(new THREE.RingGeometry(.9,1.1,20),new THREE.MeshBasicMaterial({color:0xf2c230,transparent:true,opacity:.0,side:THREE.DoubleSide}));glow.rotation.x=-Math.PI/2;glow.position.y=.06;g.add(glow);return{g,glow}}
export function startTrail(k){if(trail)return false;k=k||(Math.random()<.5?'lynx':'loup');const P=S.P;let x=P.pos.x,z=P.pos.z;const a0=Math.random()*6.28,pts=[];
  for(let i=0;i<5;i++){const a=a0+RR(-.6,.6);x+=Math.sin(a)*RR(22,34);z+=Math.cos(a)*RR(22,34);const r=Math.hypot(x,z);if(r>WR-20){x*=(WR-20)/r;z*=(WR-20)/r}const v=V(x,0,z);pushOut(v,1);x=v.x;z=v.z;const c=CLUES[(i+Math.floor(Math.random()*6))%6];pts.push({x,z,type:c[0],label:c[1],...clueMesh(c[0],x,z)})}
  trail={k,pts,i:0};toast(`Une piste de ${RARE[k].name.toLowerCase()} a été repérée ${dirTo(pts[0].x,pts[0].z)}. Cherche les indices au sol.`,'gold');SND.chime();return true}
function endTrail(){if(!trail)return;for(const p of trail.pts)S.scene.remove(p.g);trail=null}
function spawnRare(k,x,z){if(rareA){S.scene.remove(rareA.v.root)}const v=buildQuad(k,k==='cerfblanc'?1.1:1);v.root.position.set(x,H(x,z),z);S.scene.add(v.root);rareA={k,v,pos:V(x,H(x,z),z),yaw:RR(0,6),t:90,spd:0}}
function rareTick(dt){const a=rareA;if(!a)return;const P=S.P,dx=a.pos.x-P.pos.x,dz=a.pos.z-P.pos.z,d=Math.hypot(dx,dz);a.t-=dt;
  let obs=d<25;if(!obs&&S.binoc&&d<100){const f=S.camFwd();obs=(dx*f.x+dz*f.z)/d>.97}
  if(obs&&!EX.rare.includes(a.k)){EX.rare.push(a.k);S.addXp(RARE[a.k].xp,`Observation rare : ${RARE[a.k].name} !`);SND.chime();stat('rare');S.onRare&&S.onRare(a.k)}
  if(d<12||a.t<=0){a.yaw=Math.atan2(dx,dz);a.spd=Math.min(9,a.spd+dt*6)}else{a.yaw+=Math.sin(S.time*.4)*dt*.4;a.spd=Math.max(0,a.spd-dt*2)}
  a.pos.x+=Math.sin(a.yaw)*a.spd*dt;a.pos.z+=Math.cos(a.yaw)*a.spd*dt;a.pos.y=H(a.pos.x,a.pos.z);a.v.root.position.copy(a.pos);a.v.root.rotation.y=a.yaw;a.v.anim(dt,a.spd,{graze:a.spd<.3,flee:a.spd>4});
  if(a.t<-15||d>220){S.scene.remove(a.v.root);rareA=null}}

/* ---------- tente ---------- */
let tentG=null;
export function pitchTent(){const P=S.P;if(!S.SV.eq.tente){toast('Fabrique d’abord une tente (Fabrication).','warn');return}const x=P.pos.x+Math.sin(P.yaw)*2.5,z=P.pos.z+Math.cos(P.yaw)*2.5;EX.tent={x,z,yaw:P.yaw};drawTent();toast('Tente montée : abri chaud, repos et sauvegarde.','gold');SND.pick()}
function drawTent(){if(tentG)S.scene.remove(tentG);const t=EX.tent;if(!t)return;tentG=new THREE.Group();tentG.position.set(t.x,H(t.x,t.z),t.z);tentG.rotation.y=t.yaw;S.scene.add(tentG);
  const g=new THREE.ConeGeometry(1.4,1.5,4,1,true);g.rotateY(Math.PI/4);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xd8702a,roughness:.8,side:THREE.DoubleSide}));m.position.y=.75;m.scale.z=1.4;m.castShadow=true;tentG.add(m)}
export const nearTent=(x,z,r=3)=>EX.tent&&Math.hypot(x-EX.tent.x,z-EX.tent.z)<r;

/* ---------- interactions ---------- */
export function exploreContext(P){
  if(trail){const c=trail.pts[trail.i];if(Math.hypot(P.pos.x-c.x,P.pos.z-c.z)<2.6)return{k:'clue',l:`Examiner : ${c.label.toLowerCase()} (E)`}}
  if(EX.tent&&nearTent(P.pos.x,P.pos.z,2.6))return{k:'tent',l:nightAmt()>.3?'Dormir sous la tente jusqu’au matin (E)':'Se reposer sous la tente (E)'};
  for(const p of PLACES){if(!EX.found.includes(p.id))continue;const d=Math.hypot(P.pos.x-p.x,P.pos.z-p.z);if(d>p.r+8)continue;
    if(p.nodes&&p.id==='grotte')for(const n of p.nodes)if(n.m.visible&&Math.hypot(P.pos.x-n.x,P.pos.z-n.z)<2)return{k:'crystal',n,l:S.SV.eq.lampe&&S.lampOn?'Ramasser le cristal (E)':'Trop sombre : allume ta lampe (L) pour ramasser le cristal'};
    if(p.nodes&&p.id==='mine')for(const n of p.nodes)if(n.m.visible&&Math.hypot(P.pos.x-n.x,P.pos.z-n.z)<2.2)return{k:'ore',n,l:S.SV.eq.pioche?'Extraire le filon (E)':'Il faut une pioche pour extraire le filon'};
    if(p.frags)for(const f of p.frags)if(!EX.frag.includes(f.i)&&Math.hypot(P.pos.x-f.x,P.pos.z-f.z)<2)return{k:'frag',f,l:'Lire le fragment gravé (E)'};
    if(p.id.startsWith('vue')&&d<4)return{k:'view',p,l:'Admirer le panorama (E)'};
    if(p.door&&Math.hypot(P.pos.x-p.door.x,P.pos.z-p.door.z)<2.4)return{k:'refuge',l:'Se reposer au refuge (E)'};
    if(p.water&&P.water<(P.waterMax||100)-1&&Math.hypot(P.pos.x-p.water.x,P.pos.z-p.water.z)<p.water.r)return{k:'water',l:'Remplir la citerne (E)'}}
  if(EX.chest===1&&Math.hypot(P.pos.x-PLACES.find(p=>p.id==='ruines').x,P.pos.z-PLACES.find(p=>p.id==='ruines').z)<3)return{k:'mystery',l:'Ouvrir le coffre mystérieux (E)'};
  return null}
export function exploreUse(c){const P=S.P,I=S.SV.inv;
  if(c.k==='clue'){const t=trail,cl=t.pts[t.i];return{hold:1.2,done(){stat('clue');t.i++;SND.pick();if(t.i>=t.pts.length){const l=t.pts[t.pts.length-1],a=Math.random()*6.28;spawnRare(t.k,l.x+Math.cos(a)*18,l.z+Math.sin(a)*18);toast(`Le ${RARE[t.k].name.toLowerCase()} est tout près ! Approche doucement ou sors tes jumelles.`,'gold');EX.trails++;stat('trail');endTrail()}
    else{const n=t.pts[t.i];toast(`${cl.label}. La piste continue ${dirTo(n.x,n.z)}.`)}}}}
  if(c.k==='tent'){S.ad&&S.ad('rest');if(nightAmt()>.3){ENV.day=.02;toast('Nuit au calme sous la tente. Le jour se lève.','gold')}else toast('Tu reprends des forces sous la tente.','gold');P.hp=100;P.st=100;S.SV.heat=100;S.save&&S.save();return{hold:0,done(){}}}
  if(c.k==='crystal'){if(!(S.SV.eq.lampe&&S.lampOn))return null;return{hold:1.5,done(){c.n.m.visible=false;give('cristal',1);stat('cristal');SND.chime();toast('+1 cristal bleu (la marchande en raffole).','gold')}}}
  if(c.k==='ore'){if(!S.SV.eq.pioche)return null;return{hold:2.5,done(){c.n.m.visible=c.n.d.visible=false;const n=give('pierre',6);stat('pierre',n);burst(V(c.n.x,H(c.n.x,c.n.z)+.6,c.n.z),0x8a8680,12,3,.3,.6);if(Math.random()<.25){give('pepite',1);toast('+6 pierres… et une pépite d’or !','gold')}else toast(`+${n} pierres.`)}}}
  if(c.k==='frag'){return{hold:1.5,done(){EX.frag.push(c.f.i);c.f.m.visible=false;SND.chime();const L=['« Quand l’aube rosit les pâturages… »','« …la bête blanche descend boire… »','« …et seul un cœur patient la verra. »'];toast(`Fragment ${EX.frag.length}/3 : ${L[c.f.i]}`,'gold');
    if(EX.frag.length>=3){toast('La légende du cerf blanc ! Il apparaît parfois à l’aube dans les pâturages.','gold');S.addXp(80,'Légende déchiffrée')}}}}
  if(c.k==='view'){G_reveal();if(!EX.views)EX.views=[];if(!EX.views.includes(c.p.id)){EX.views.push(c.p.id);S.addXp(40,`Panorama : ${c.p.name}`)}else toast('Quelle vue ! Les feux et les animaux en détresse apparaissent sur ta carte.');stat('view');return{hold:0,done(){}}}
  if(c.k==='refuge'){P.hp=100;P.st=100;S.SV.heat=100;S.SV.food=Math.max(S.SV.food,60);if(nightAmt()>.3)ENV.day=.02;toast('Repos au refuge : forces, chaleur et sauvegarde.','gold');S.save&&S.save();return{hold:0,done(){}}}
  if(c.k==='water'){P.water=P.waterMax||100;SND.spray();toast('Citerne remplie.');return{hold:0,done(){}}}
  if(c.k==='mystery'){return{hold:2,done(){EX.chest=2;give('pepite',3);give('cristal',2);S.addXp(400,'Trésor mystérieux ouvert : la couronne des Terres Sauvages !');SND.chime();stat('mystery')}}}
  return null}
function G_reveal(){S.revealAll&&S.revealAll(60)}

/* ---------- découverte, secrets, réapparition des ressources ---------- */
let lastDay=null;
export function exploreTick(dt){const P=S.P;
  for(const p of PLACES){if(EX.found.includes(p.id))continue;const d=Math.hypot(P.pos.x-p.x,P.pos.z-p.z);if(d<p.r){EX.found.push(p.id);stat('place');SND.chime();S.addXp(p.secret?120:40,`${p.secret?'Secret découvert':'Lieu découvert'} : ${p.name} !`);toast(p.desc);
    if(['arbre','secret_grotte','refuge_oublie'].includes(p.id)&&!EX.runes.includes(p.id)){EX.runes.push(p.id);toast(`Une rune gravée (${EX.runes.length}/3)…${EX.runes.length>=3?' Les trois runes désignent les ruines de l’abbaye !':''}`,'gold');if(EX.runes.length>=3&&!EX.chest){EX.chest=1;spawnChest()}}}}
  const c=PLACES.find(p=>p.id==='cascade');if(c&&c.fall)c.fall.material.emissiveIntensity=.6+Math.sin(S.time*8)*.1;
  // ressources de la grotte et de la mine : elles reviennent chaque matin
  const d=ENV.day;if(lastDay!=null&&d<lastDay){for(const p of PLACES)if(p.nodes)for(const n of p.nodes){n.m.visible=true;if(n.d)n.d.visible=true}}lastDay=d;
  // le cerf blanc : à l'aube, dans les pâturages, une fois la légende connue
  if(EX.frag.length>=3&&!EX.rare.includes('cerfblanc')&&!rareA&&(d>.97||d<.06)&&Math.random()<dt*.02){const x=RR(-40,60),z=RR(130,190);spawnRare('cerfblanc',x,z);toast('Une silhouette blanche est apparue dans les pâturages…','gold')}
  if(trail){const c=trail.pts[trail.i];c.glow.material.opacity=.35+Math.sin(S.time*4)*.25}
  rareTick(dt)}
let chestM=null;function spawnChest(){const r=PLACES.find(p=>p.id==='ruines');chestM=mesh(new THREE.BoxGeometry(.9,.6,.6),new THREE.MeshStandardMaterial({color:0x6a4424,emissive:0x2a1a00}),r.x,H(r.x,r.z)+.3,r.z)}
export function exploreMap(g,edge){const P=S.P;for(const p of PLACES){const found=EX.found.includes(p.id);if(!found&&(p.secret||Math.hypot(P.pos.x-p.x,P.pos.z-p.z)>90))continue;const[x,y]=edge(p.x,p.z);g.fillStyle=found?'#d8b0ff':'rgba(216,176,255,.5)';g.beginPath();g.moveTo(x,y-7);g.lineTo(x+6,y);g.lineTo(x,y+7);g.lineTo(x-6,y);g.fill();if(!found){g.fillStyle='#fff';g.font='bold 12px Figtree,sans-serif';g.textAlign='center';g.fillText('?',x,y+4)}}
  if(trail){const c=trail.pts[trail.i],[x,y]=edge(c.x,c.z);g.strokeStyle='#f2c230';g.setLineDash([3,3]);g.lineWidth=2;g.beginPath();g.arc(x,y,9,0,7);g.stroke();g.setLineDash([])}
  if(rareA){const[x,y]=edge(rareA.pos.x,rareA.pos.z);g.fillStyle='#ffffff';g.beginPath();g.arc(x,y,4,0,7);g.fill()}}
export const placeList=()=>PLACES.map(p=>({name:EX.found.includes(p.id)?p.name:'???',found:EX.found.includes(p.id),secret:p.secret,desc:p.desc}));
export const rareList=()=>Object.entries(RARE).map(([k,r])=>({name:EX.rare.includes(k)?r.name:'???',seen:EX.rare.includes(k)}));
export const hasTrail=()=>!!trail;
export function exploreInit(){build();S.startTrail=k=>startTrail(k);S.trailPos=()=>trail?trail.pts[trail.i]:null;S.endTrail=endTrail;S.nearTent=nearTent;S.pitchTent=pitchTent}
export function exploreSave(){return{found:EX.found,frag:EX.frag,runes:EX.runes,tent:EX.tent,trails:EX.trails,rare:EX.rare,chest:EX.chest,views:EX.views||[]}}
export function exploreLoad(d){if(!d)return;Object.assign(EX,{found:d.found||[],frag:d.frag||[],runes:d.runes||[],tent:d.tent||null,trails:d.trails||0,rare:d.rare||[],chest:d.chest||false,views:d.views||[]});drawTent();
  const r=PLACES.find(p=>p.id==='ruines');for(const f of r.frags)if(EX.frag.includes(f.i))f.m.visible=false;if(EX.chest===1)spawnChest()}
