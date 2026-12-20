// Modèles : loup détaillé (fourrure texturée + poils en couches), animaux sculptés et animés, oiseaux, fermiers.
// Tout modèle .glb déposé dans models/ remplace automatiquement la version sculptée (voir models/LISEZMOI.md).
import {THREE,S,V,clamp,lerp,damp,rnd,R,RR} from './core.js';
import {T,vc,H} from './world.js';
import {glowTex} from './fx.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/* ---------- aides ---------- */
const ni=g=>g.index?g.toNonIndexed():g;
export function ell(rx,ry,rz,ws=20,hs=14){const g=new THREE.SphereGeometry(1,ws,hs);g.scale(rx,ry,rz);return g}
function limb(a,b,r0,r1,seg=8){const d=V().subVectors(b,a),len=d.length();const g=new THREE.CylinderGeometry(r1,r0,len,seg,1);g.translate(0,len/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate(a.x,a.y,a.z);return g}
function tint(g,hex,j=.05){return vc(ni(g),hex,j)}
function bumpy(g,amt){const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const k=(Math.sin(p.getX(i)*23)*Math.cos(p.getZ(i)*19)*Math.sin(p.getY(i)*21))*amt;p.setXYZ(i,p.getX(i)+n.getX(i)*k,p.getY(i)+n.getY(i)*k,p.getZ(i)+n.getZ(i)*k)}g.computeVertexNormals();return g}
function at(g,x,y,z){g.translate(x,y,z);return g}
const plainMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});
const MATC={};
function texMat(name,rep=1){const k=name+rep;return MATC[k]||(MATC[k]=new THREE.MeshStandardMaterial({map:T(name,rep),vertexColors:true,roughness:.92}))}
function mergeTwo(texParts,plainParts){const A=texParts.length?mergeGeometries(texParts.map(ni)):null,B=plainParts.length?mergeGeometries(plainParts.map(ni)):null;if(A&&B)return mergeGeometries([A,B],true);const g=A||B;g.clearGroups();g.addGroup(0,g.attributes.position.count,A?0:1);return g}

/* ---------- modèles .glb ---------- */
const MODEL_DEF={loup:{h:1.45},mouton:{h:1.1},belier:{h:1.25},agneau:{h:.7},vache:{h:1.75},veau:{h:1.1},poule:{h:.5},coq:{h:.65},canard:{h:.5},chevre:{h:1},cheval:{h:2.1},cerf:{h:1.9},sanglier:{h:1},lapin:{h:.35},chien:{h:.85},ours:{h:1.6},fermier:{h:1.8}};
const MODELS={},MIX=[];
export async function loadModels(onStep){let cfg={};try{const r=await fetch('models/models.json',{cache:'no-store'});if(r.ok)cfg=await r.json()}catch(e){}
  let list=Object.keys(MODEL_DEF);try{const r=await fetch('models/liste.json',{cache:'no-store'});if(r.ok){const l=await r.json();if(Array.isArray(l))list=list.filter(k=>l.includes(k))}else list=[]}catch(e){list=[]}
  const L=new GLTFLoader();let done=0;
  await Promise.all(list.map(k=>new Promise(res=>L.load(`models/${k}.glb`,g=>{try{prep(k,g,{...MODEL_DEF[k],...(cfg[k]||{})})}catch(e){console.warn(k,e)}onStep&&onStep(++done,list.length);res()},undefined,()=>{onStep&&onStep(++done,list.length);res()}))))}
function prep(k,g,def){const o=g.scene;o.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true;c.frustumCulled=false}});const b=new THREE.Box3().setFromObject(o),sz=b.getSize(V());o.scale.multiplyScalar(def.h/(sz.y||1));o.updateMatrixWorld(true);const b2=new THREE.Box3().setFromObject(o),c=b2.getCenter(V());o.position.x-=c.x;o.position.z-=c.z;o.position.y-=b2.min.y;const w=new THREE.Group();w.add(o);MODELS[k]={w,clips:g.animations||[],yaw:(def.yaw||0)*Math.PI/180}}
// Noms d'animations reconnus (insensible à la casse). Ordre de repli géré par FALLBACK.
const CLIPS={idle:['idle','stand','breath','look','survey'],stalk:['stalk','sneak','crouch','creep'],walk:['walk'],trot:['trot','canter'],gallop:['gallop','run','sprint'],
  windup:['windup','prepare','anticip','charge_up','growl','snarl'],bite:['bite','attack'],lunge:['lunge','pounce','leap','jump'],hit:['hit','hurt','damage'],stagger:['stagger','stun','knock'],
  death:['death','die','dead'],eat:['eat','graze','peck'],howl:['howl'],sleep:['sleep','lie','rest'],sit:['sit']};
const FALLBACK={stalk:['walk'],trot:['walk','gallop'],gallop:['trot','walk'],windup:['idle'],bite:['lunge','idle'],lunge:['bite','gallop'],hit:['stagger','idle'],stagger:['hit','idle'],death:['sleep','idle'],eat:['idle'],howl:['sit','idle'],sleep:['idle'],sit:['idle'],walk:['trot','idle']};
const REF={walk:3.5,stalk:2.5,trot:7,gallop:13};
function inst(k){const M=MODELS[k];if(!M)return null;const root=new THREE.Group(),o=SkeletonUtils.clone(M.w);o.rotation.y=M.yaw;root.add(o);const mixer=new THREE.AnimationMixer(o),acts={};
  for(const[n,ws]of Object.entries(CLIPS)){const c=M.clips.find(c=>ws.some(w=>c.name.toLowerCase().includes(w)));if(c)acts[n]=mixer.clipAction(c)}if(!acts.idle&&M.clips[0])acts.idle=mixer.clipAction(M.clips[0]);const A={root,mixer,acts,cur:null};MIX.push(A);return A}
function pickA(A,n){if(A.acts[n])return A.acts[n];for(const f of FALLBACK[n]||[])if(A.acts[f])return A.acts[f];return A.acts.idle}
function playA(A,n,rate=1,once=false){const a=pickA(A,n);if(!a)return;a.timeScale=rate;if(A.cur===a)return;a.reset();a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat);a.clampWhenFinished=once;a.enabled=true;a.setEffectiveWeight(1);a.play();if(A.cur)A.cur.crossFadeTo(a,.25,false);A.cur=a}
// état de jeu -> clip
function glbState(spd,o){if(o.down)return'death';if(o.stagger)return'stagger';if(o.hit)return'hit';const m=o.mode;if(m==='bite'||o.bite)return'bite';if(m==='pounce')return'lunge';if(m==='air'||o.air)return'lunge';if(m==='growl'||o.charge)return'windup';if(m==='eat'||o.eat||o.graze)return'eat';if(m==='howl')return'howl';if(m==='sleep')return'sleep';if(m==='crouch')return spd>.4?'stalk':'idle';return spd<.4?'idle':spd<5?'walk':spd<10?'trot':'gallop'}
export function updMixers(dt){for(const A of MIX)if(A.root.visible&&A.root.parent)A.mixer.update(dt)}
function glbVisual(k,scale=1){const A=inst(k);if(!A)return null;A.root.scale.setScalar(scale);const mats=[];A.root.traverse(c=>{if(c.isMesh&&c.material&&c.material.emissive){c.material=c.material.clone();mats.push(c.material)}});
  return{root:A.root,glb:true,flashT:0,anim(dt,spd,o){const n=glbState(spd,o);if(n==='death'&&!A.acts.death)A.root.rotation.z=damp(A.root.rotation.z,1.45,6,dt);else A.root.rotation.z=0;
    const ref=REF[n];playA(A,n,ref?clamp(spd/ref,.55,1.8):1,n==='death'||n==='lunge'||n==='hit');this.flashT-=dt;const f=Math.max(0,this.flashT)*2.3;for(const m of mats)m.emissive.setRGB(f*.35,0,0)}}}

/* ---------- le loup ---------- */
const furTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,128,128);const r=Math.random;for(let i=0;i<5200;i++){const v=Math.floor(90+r()*165);g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(Math.floor(r()*128),Math.floor(r()*128),1,1+Math.floor(r()*2))}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(10,10);return t})();
const furCache={};
function furMat(i,n,tintHex){const k=i+'/'+n+tintHex;if(furCache[k])return furCache[k];const b=1+.06*i;
  const m=new THREE.MeshStandardMaterial({map:T('loup_dos',2),vertexColors:true,roughness:1,color:new THREE.Color(tintHex).multiplyScalar(b*1.75),alphaMap:i?furTex:null,alphaTest:i?.2+.68*i/(n+1):0});
  m.onBeforeCompile=sh=>{sh.uniforms.map2={value:T('loup_ventre',2)};sh.vertexShader='attribute float aMix;varying float vMix;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMix=aMix;');
    sh.fragmentShader='uniform sampler2D map2;varying float vMix;\n'+sh.fragmentShader.replace('#include <map_fragment>','vec4 c1=texture2D(map,vMapUv);vec4 c2=texture2D(map2,vMapUv);diffuseColor*=mix(c1,c2,vMix);')};
  m.customProgramCacheKey=()=>'fur'+(i?'a':'');return furCache[k]=m}
// stops: [t, mélange ventre (0..1), teinte (multiplicateur)]
function furGrad(g,stops,axis='y'){g=g;const ai={x:0,y:1,z:2}[axis];g.computeBoundingBox();const bb=g.boundingBox,mn=bb.min.getComponent(ai),mx=bb.max.getComponent(ai),p=g.attributes.position,n=p.count,M=new Float32Array(n),C=new Float32Array(n*3);
  for(let i=0;i<n;i++){const t=(p.getComponent(i,ai)-mn)/(mx-mn||1);let k=0;while(k<stops.length-2&&t>stops[k+1][0])k++;const[t0,m0,s0]=stops[k],[t1,m1,s1]=stops[k+1];let u=clamp((t-t0)/(t1-t0||1),0,1);u=u*u*(3-2*u);M[i]=lerp(m0,m1,u);const s=lerp(s0,s1,u);C[i*3]=C[i*3+1]=C[i*3+2]=s}
  g.setAttribute('aMix',new THREE.BufferAttribute(M,1));g.setAttribute('color',new THREE.BufferAttribute(C,3));return g}
function shell(g,d){const s=g.clone(),p=s.attributes.position,nm=s.attributes.normal;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+nm.getX(i)*d,p.getY(i)+nm.getY(i)*d,p.getZ(i)+nm.getZ(i)*d);return s}
function fur(parent,g,S_,thick,tintHex,x=0,y=0,z=0){const grp=new THREE.Group();grp.position.set(x,y,z);const m=new THREE.Mesh(g,furMat(0,S_,tintHex));m.castShadow=true;grp.add(m);for(let i=1;i<=S_;i++)grp.add(new THREE.Mesh(shell(g,thick*i/S_),furMat(i,S_,tintHex)));parent.add(grp);return grp}
const BODY=[[0,1,1],[.35,.85,.95],[.6,.15,.8],[1,0,.5]];
export function buildWolf(tintHex='#ffffff',SH=S.Q?S.Q.fur:4){
  const root=new THREE.Group(),tilt=new THREE.Group(),body=new THREE.Group();root.add(tilt);tilt.add(body);const Tk=.07,ears=[];
  const torso=fur(body,furGrad(ell(.32,.36,.9),BODY),SH,Tk*1.2,tintHex,0,1.24,-.08);
  const chest=fur(body,furGrad(ell(.42,.54,.52),[[0,1,1],[.4,.75,.95],[.7,.1,.75],[1,0,.5]]),SH,Tk*1.4,tintHex,0,1.18,.48); // poitrail musclé
  for(const sx of[-1,1])fur(body,furGrad(ell(.16,.3,.26),[[0,.5,.9],[1,0,.7]]),SH,Tk,tintHex,sx*.27,1.22,.55);      // épaules
  fur(body,furGrad(ell(.36,.41,.44),[[0,1,1],[.4,.7,.95],[.75,.05,.7],[1,0,.5]]),SH,Tk*1.2,tintHex,0,1.25,-.72);
  fur(body,furGrad(ell(.5,.56,.44),[[0,.9,1],[.4,.4,.9],[.8,0,.6],[1,0,.45]]),SH,Tk*2,tintHex,0,1.38,.72);         // crinière
  const neck=new THREE.Group();neck.position.set(0,1.42,.86);body.add(neck);
  fur(neck,furGrad(ell(.28,.32,.42),[[0,.9,1],[.5,.3,.85],[1,0,.6]]),SH,Tk*1.5,tintHex,0,.02,.18).rotation.x=.35;
  const head=new THREE.Group();head.position.set(0,.02,.42);neck.add(head);
  fur(head,furGrad(ell(.31,.28,.33),[[0,.9,1],[.45,.25,.9],[.85,0,.65],[1,0,.5]]),SH,Tk*.9,tintHex,0,.03,0);
  for(const sx of[-1,1])fur(head,furGrad(ell(.19,.18,.17),[[0,1,1],[1,.5,.85]]),SH,Tk*1.7,tintHex,sx*.2,-.1,0);
  fur(head,furGrad(ell(.135,.12,.29),[[0,1,1.05],[.5,.8,1],[.75,.1,.7],[1,0,.45]]),Math.min(SH,3),Tk*.35,tintHex,0,-.07,.31);
  const dark=new THREE.MeshStandardMaterial({color:0x0c0c0e,roughness:.35}),toothM=new THREE.MeshStandardMaterial({color:0xf1eadb,roughness:.4}),gumM=new THREE.MeshStandardMaterial({color:0x5a1a1e,roughness:.6});
  const nose=new THREE.Mesh(ell(.075,.06,.06,12,8),dark);nose.position.set(0,-.03,.58);head.add(nose);
  const lip=new THREE.Mesh(ell(.12,.03,.22,12,6),gumM);lip.position.set(0,-.15,.36);head.add(lip);
  for(const sx of[-1,1]){const f=new THREE.Mesh(new THREE.ConeGeometry(.022,.1,6),toothM);f.rotation.x=Math.PI;f.position.set(sx*.07,-.17,.5);head.add(f)}
  const upTeeth=new THREE.Mesh(new THREE.BoxGeometry(.1,.025,.02),toothM);upTeeth.position.set(0,-.15,.56);head.add(upTeeth);
  const jaw=new THREE.Group();jaw.position.set(0,-.16,.1);head.add(jaw);
  const jm=new THREE.Mesh(furGrad(ell(.1,.05,.26,14,8),[[0,1,1],[1,.8,.9]]),furMat(0,SH,tintHex));jm.position.set(0,-.02,.2);jaw.add(jm);
  for(const sx of[-1,1]){const f=new THREE.Mesh(new THREE.ConeGeometry(.018,.08,6),toothM);f.position.set(sx*.055,.04,.38);jaw.add(f)}
  const eyeM=new THREE.MeshStandardMaterial({color:0xf6c21a,emissive:0xf2b40a,emissiveIntensity:1.4,roughness:.25}),pup=new THREE.MeshBasicMaterial({color:0x050505});const eyeGlow=[];
  for(const sx of[-1,1]){const e=new THREE.Mesh(ell(.048,.033,.03,12,8),eyeM);e.position.set(sx*.13,.07,.27);e.rotation.y=sx*.35;e.rotation.z=sx*.25;head.add(e);const p=new THREE.Mesh(ell(.014,.028,.012,8,6),pup);p.position.set(sx*.135,.07,.297);head.add(p);
    const brow=new THREE.Mesh(furGrad(ell(.09,.032,.06,10,6),[[0,0,.35],[1,0,.35]]),furMat(0,SH,tintHex));brow.position.set(sx*.12,.115,.27);brow.rotation.z=-sx*.4;head.add(brow);
    const gl=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffc830,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.5}));gl.scale.set(.32,.32,1);e.add(gl);eyeGlow.push(gl);
    const ear=new THREE.Group();ear.position.set(sx*.15,.23,-.06);ear.rotation.set(-.15,0,-sx*.25);head.add(ear);ears.push({g:ear,sx});const eg=new THREE.ConeGeometry(.12,.35,5,1);eg.translate(0,.17,0);eg.scale(1,1,.45);const em=new THREE.Mesh(furGrad(eg,[[0,.2,.8],[.7,0,.5],[1,0,.3]]),furMat(0,SH,tintHex));em.castShadow=true;ear.add(em)}
  const legs=[];const mk=(x,y,z,front)=>{const piv=new THREE.Group();piv.position.set(x,y,z);body.add(piv);
    fur(piv,furGrad(front?ell(.15,.3,.17):ell(.18,.36,.25),[[0,1,1],[1,.2,.8]]),SH,Tk,tintHex,0,front?-.1:-.13,front?0:-.02);
    const ug=new THREE.CylinderGeometry(front?.13:.14,.095,.52,10);ug.translate(0,-.26,0);fur(piv,furGrad(ug,[[0,1,1],[1,.6,.9]]),Math.min(SH,3),Tk*.6,tintHex);
    const kn=new THREE.Group();kn.position.y=-.52;piv.add(kn);const lg=new THREE.CylinderGeometry(.085,.065,.54,8);lg.translate(0,-.27,0);fur(kn,furGrad(lg,[[0,1,1],[1,1,1]]),2,Tk*.4,tintHex);
    const paw=new THREE.Mesh(furGrad(ell(.095,.06,.13,10,6),[[0,.4,.35],[1,1,1]]),furMat(0,SH,tintHex));paw.position.set(0,-.56,.04);paw.castShadow=true;kn.add(paw);
    for(let i=-1;i<=1;i++){const cl=new THREE.Mesh(new THREE.ConeGeometry(.012,.05,4),dark);cl.rotation.x=1.9;cl.position.set(i*.035,-.59,.16);kn.add(cl)}
    const l={piv,kn,front,walk:0,gal:0,bu:front?0:.35,bk:front?0:-.55};legs.push(l);return l};
  const FL=mk(-.21,1.08,.55,1),FR=mk(.21,1.08,.55,1),HL=mk(-.22,1.12,-.74,0),HR=mk(.22,1.12,-.74,0);
  FR.walk=HL.walk=Math.PI;FR.gal=.5;HL.gal=Math.PI;HR.gal=Math.PI+.5;
  const tail=new THREE.Group();tail.position.set(0,1.34,-1.02);body.add(tail);const tsegs=[];let par=tail;
  [[.1,.2,.8],[.14,.35,.85],[.17,.35,.8],[.18,.25,.7],[.17,0,.5],[.12,0,.25]].forEach(([r,mixv,sh],i)=>{const g=new THREE.Group();g.position.z=i?-.17:0;par.add(g);fur(g,furGrad(ell(r*1.1,r*1.1,.24),[[0,mixv,sh],[1,0,sh*.8]]),Math.min(SH,4),Tk*2.2,tintHex,0,0,-.1);tsegs.push(g);par=g});
  const mats=Object.keys(furCache).filter(k=>k.endsWith(tintHex)).map(k=>furCache[k]);
  return{root,tilt,body,torso,chest,neck,head,jaw,legs,tail,tsegs,ears,eyeGlow,mats,ph:0,t:0,shk:0,wolf:true,flashT:0,earT:0}}

// Poses : normal / crouch / air / pounce / bite / growl / howl / eat / sleep
export function animWolf(W,dt,spd,o={}){
  if(W.glb){W.anim(dt,spd,o);return}
  // ancrage au relief : inclinaison du corps selon la pente, pattes ajustées
  if(o.ground!==false&&W.tilt){const r=W.root,s=r.scale.x,yw=r.rotation.y,fx=Math.sin(yw),fz=Math.cos(yw),x=r.position.x,z=r.position.z;
    const hf=H(x+fx*.65*s,z+fz*.65*s),hb=H(x-fx*.7*s,z-fz*.7*s),hl=H(x+fz*.25*s,z-fx*.25*s),hr=H(x-fz*.25*s,z+fx*.25*s);
    W.tilt.rotation.x=damp(W.tilt.rotation.x,clamp(-Math.atan2(hf-hb,1.35*s),-.45,.45),10,dt);W.tilt.rotation.z=damp(W.tilt.rotation.z,clamp(Math.atan2(hl-hr,.5*s)*.5,-.25,.25),10,dt);
    W.tilt.position.y=damp(W.tilt.position.y,Math.min(hf,hb,hl,hr)-r.position.y,10,dt)*.0+Math.min(0,(Math.min(hf,hb)-r.position.y))*.5;W.legTilt=(hf-hb)/s}
  // flash d'impact discret (les yeux ont leur propre matériau et ne sont pas touchés)
  if(W.mats){W.flashT-=dt;const f=Math.max(0,W.flashT)*2.3;if(f>0||W.flashOn){for(const mt of W.mats)mt.emissive.setRGB(f*.32,f*.02,f*.02);W.flashOn=f>0}}
  W.t+=dt;const m=o.mode||'normal',run=spd>8.5,sprint=spd>14;W.ph+=dt*spd*(run?(sprint?1.05:.95):1.55);const A=m==='normal'||m==='crouch'?clamp(spd/6,0,1)*(run?1:.6):0;const k=dt;
  for(const l of W.legs){const off=run?l.gal:l.walk,s=Math.sin(W.ph+off);let up=l.bu-s*A,kn=l.bk+Math.max(0,Math.sin(W.ph+off+(l.front?1.3:-1.3)))*A*1.3*(l.front?1:-1);
    if(m==='crouch'){up+=l.front?-.3:.4;kn+=l.front?.65:-.7}
    else if(m==='air'){up=l.front?-.9:.9;kn=l.front?.5:-.6}
    else if(m==='pounce'){up=l.front?-1.35:1.2;kn=l.front?.1:-.2}
    else if(m==='eat'&&l.front){up=-.35;kn=.2}
    else if(m==='growl'){up+=l.front?-.15:.25;kn+=l.front?.3:-.4}
    else if(m==='sleep'){up=l.front?-1.45:-1.2;kn=l.front?.15:1.7}
    else if(m==='howl'){if(l.front){up=.45;kn=0}else{up=-1.1;kn=2}}
    l.piv.rotation.x=damp(l.piv.rotation.x,up,m==='sleep'||m==='howl'?5:20,k);l.kn.rotation.x=damp(l.kn.rotation.x,kn,m==='sleep'||m==='howl'?5:20,k)}
  const bob=Math.abs(Math.sin(W.ph))*.08*A;
  const by={crouch:-.28,eat:-.14,growl:-.12,sleep:-.78,howl:-.3}[m]||0,bp={eat:.12,howl:-.55,pounce:-.12,air:-.18}[m]||(run?Math.sin(W.ph)*.08:0);
  W.body.position.y=damp(W.body.position.y,by+bob,m==='sleep'||m==='howl'?4:14,k);W.body.rotation.x=damp(W.body.rotation.x,bp,m==='howl'?5:10,k);W.body.rotation.z=damp(W.body.rotation.z,m==='sleep'?.18:0,4,k);
  W.shk=m==='growl'?Math.sin(W.t*40)*.03:0;
  W.neck.rotation.x=damp(W.neck.rotation.x,{eat:.85,crouch:.38,growl:.4,sleep:.95,howl:-1.0,bite:-.15}[m]??(run?-.05:.2),8,k);
  W.head.rotation.x=damp(W.head.rotation.x,{eat:.3,howl:-.55,bite:-.2,sleep:.3}[m]??.05,10,k);W.head.rotation.y=damp(W.head.rotation.y,m==='bite'?(o.side||0)*.35:0,14,k);W.head.position.x=W.shk;
  W.jaw.rotation.x=m==='bite'||m==='eat'?.4*Math.abs(Math.sin(W.t*16)):m==='howl'?.4+Math.sin(W.t*3)*.08:m==='growl'?.3:damp(W.jaw.rotation.x,o.snarl?.1:.02,10,k);
  W.tail.rotation.x=damp(W.tail.rotation.x,{crouch:-1.3,sleep:-1.5,howl:-1.4,growl:-.6}[m]??(run?-.45:-1.0),6,k);
  W.tsegs.forEach((s,i)=>{s.rotation.y=Math.sin(W.t*(run?6:2)+i*.7)*(run?.08:m==='sleep'?.02:m==='crouch'?.04:.13)+(m==='sleep'?.3:0);if(i)s.rotation.x=m==='growl'||m==='bite'?.06:-.1});
  // respiration au repos (plus lente en dormant, plus rapide après l'effort)
  if(W.chest){const calm=spd<.6&&(m==='normal'||m==='sleep'||m==='crouch'||m==='growl');W.breath=(W.breath||0)+dt*(m==='sleep'?1.4:o.tired?4.2:2.3);const b=calm?Math.sin(W.breath)*(m==='sleep'?.035:.025):0;
    W.chest.scale.set(1+b*.6,1+b,1+b*.4);W.torso.scale.set(1+b*.4,1+b*.7,1)}
  // oreilles : couchées en combat, dressées à l'affût, frémissements au repos
  if(W.ears){const back=m==='growl'||m==='bite'||m==='pounce'||o.snarl||o.stagger?.75:sprint?.45:run?.25:m==='crouch'?-.25:m==='sleep'?.5:0;W.earT-=dt;let tw=0;if(W.earT<0){W.earT=1.5+Math.random()*4}if(W.earT<.18&&m==='normal')tw=Math.sin(W.earT*35)*.3;
    for(const e of W.ears){e.g.rotation.x=damp(e.g.rotation.x,-.15+back+(e.sx>0?tw:0),12,dt);e.g.rotation.z=damp(e.g.rotation.z,-e.sx*(.25+back*.35),12,dt)}}
  // vacillement et coup reçu
  if(o.stagger){W.body.rotation.z=Math.sin(W.t*13)*.14;W.neck.rotation.x=damp(W.neck.rotation.x,.6,10,dt)}
  if(o.hit){W.body.rotation.x-=.15}
  // pattes : flexion selon la pente
  if(W.legTilt!==undefined&&m!=='sleep'&&m!=='howl'){const lt=clamp(W.legTilt,-.8,.8);for(const l of W.legs){const adj=l.front?Math.max(0,lt)*.5:Math.max(0,-lt)*.5;l.kn.rotation.x+=(l.front?1:-1)*adj*dt*8;}}}
export function makeWolf(tintHex,SH){if(MODELS.loup){const v=glbVisual('loup');v.eyeGlow=[];return v}return buildWolf(tintHex,SH)}

/* ---------- quadrupèdes sculptés ---------- */
const QV={
  mouton:{h:.62,L:1.25,w:.43,bh:.42,tex:'laine',rep:2,wool:true,col:'#ffffff',head:'#efe4d2',leg:'#e6dccb',neck:[.28,.5],hd:[.16,.18,.25],sn:[.15,.1],ear:[.17,.06,1.35,'#e9b9a8'],tail:[.2,.07,1.2],lr:.065,hoof:'#2e2620',legTex:false},
  chevre:{h:.62,L:1.0,w:.27,bh:.3,tex:'loup_ventre',rep:1,col:'#f4ecdf',head:'#efe6d8',leg:'#e8decd',neck:[.38,.85],hd:[.12,.14,.22],sn:[.14,.08],ear:[.16,.05,1.4,'#d8c6b0'],tail:[.14,.05,-.6],horns:'goat',beard:true,lr:.05,hoof:'#3a3028'},
  vache:{h:.92,L:2.1,w:.56,bh:.56,tex:'vache',rep:1,col:'#ffffff',head:'#f2ece2',leg:'#ffffff',neck:[.45,.3],hd:[.24,.28,.36],sn:[.24,.2],ear:[.18,.08,1.5,'#c08a6a'],tail:[.95,.04,1.45],horns:'cow',udder:true,bell:true,lr:.12,hoof:'#2a2420',legTex:true},
  cheval:{h:1.15,L:1.95,w:.4,bh:.46,tex:'cheval',rep:1,col:'#ffffff',head:'#8a4a26',leg:'#ffffff',neck:[1.0,1.0],hd:[.17,.22,.4],sn:[.3,.14],ear:[.16,.05,.3,'#6a3a1e'],tail:[.9,.12,1.0,'#2a1a10'],mane:'#2a1a10',lr:.09,hoof:'#1e1814',legTex:true},
  cerf:{h:1.0,L:1.45,w:.3,bh:.36,tex:'cheval',rep:1,col:'#d0a070',head:'#a8784c',leg:'#c89a6a',neck:[.65,.95],hd:[.13,.16,.3],sn:[.2,.09],ear:[.2,.07,.6,'#8a6040'],tail:[.18,.07,.9,'#f4eee6'],horns:'deer',lr:.06,hoof:'#1e1814',legTex:true},
  sanglier:{h:.48,L:1.35,w:.36,bh:.42,tex:'loup_dos',rep:1,col:'#a07a5a',head:'#5a4232',leg:'#6a5040',neck:[.2,.1],hd:[.24,.26,.34],sn:[.28,.13],ear:[.14,.06,.8,'#3a2a20'],tail:[.25,.03,1.3],horns:'tusk',mane:'#2a1e16',lr:.07,hoof:'#1a1410',legTex:true},
  lapin:{h:.16,L:.4,w:.15,bh:.15,tex:'loup_ventre',rep:1,col:'#b0987a',head:'#a08a6c',leg:'#a08a6c',neck:[.06,.7],hd:[.09,.09,.12],sn:[.05,.05],ear:[.22,.045,.15,'#c8a890'],tail:[.06,.06,0,'#ffffff'],lr:.035,hoof:'#a08a6c',hop:true},
  chien:{h:.5,L:.92,w:.21,bh:.24,tex:'loup_dos',rep:1,col:'#ffffff',head:'#1a1a1c',leg:'#f2efe8',neck:[.28,.8],hd:[.15,.15,.19],sn:[.17,.08],ear:[.13,.06,.6,'#141416'],tail:[.4,.06,.9,'#161618'],lr:.05,hoof:'#f2efe8',bw:true},
  dogue:{h:.62,L:1.1,w:.28,bh:.3,tex:'loup_dos',rep:1,col:'#c08a5a',head:'#2a1c14',leg:'#8a5a3a',neck:[.3,.7],hd:[.19,.19,.22],sn:[.17,.12],ear:[.1,.07,.9,'#1a120c'],tail:[.3,.05,.5,'#2a1c14'],lr:.07,hoof:'#2a1c14',legTex:true},
  ours:{h:.85,L:1.9,w:.62,bh:.66,tex:'loup_dos',rep:1,col:'#b8885a',head:'#6a4630',leg:'#7a5236',neck:[.3,.25],hd:[.34,.32,.38],sn:[.22,.15],ear:[.1,.09,.4,'#4a3020'],tail:[.1,.08,1],lr:.17,hoof:'#2a1c12',legTex:true},
};
QV.belier={...QV.mouton,horns:'ram'};
QV.loup={...QV.chien,h:.55,L:1.05,w:.24,bh:.28,col:'#8a8a86',head:'#7a7a76',leg:'#6a6a66',ear:[.14,.06,.9,'#4a4a48'],tail:[.45,.1,.6,'#5a5a58']};
QV.cerfblanc={...QV.cerf,col:'#f4f2ee',head:'#ecebe6',leg:'#e8e6e0',tail:[.18,.07,.9,'#ffffff']};
QV.renard={...QV.chien,h:.36,L:.8,w:.17,bh:.2,col:'#c8642a',head:'#c0602a',leg:'#2a1e14',ear:[.14,.06,1.2,'#2a1e14'],tail:[.45,.09,.7,'#f2ece2']};
QV.lynx={h:.5,L:.95,w:.22,bh:.25,tex:'loup_ventre',rep:1,col:'#d0a070',head:'#b88a5a',leg:'#c89868',neck:[.2,.6],hd:[.15,.14,.16],sn:[.08,.07],ear:[.15,.05,1.3,'#2a1e14'],tail:[.15,.06,.6,'#2a1e14'],lr:.065,hoof:'#c89868',legTex:true};
const QCACHE={};
function quadGeo(k){if(QCACHE[k])return QCACHE[k];const v=QV[k],tp=[],pp=[];const T_=(g,hex=v.col)=>tp.push(tint(g,hex,.04)),P_=(g,hex)=>pp.push(tint(g,hex,.04));
  const by=v.h+v.bh*.7;let body=ell(v.w,v.bh,v.L/2,24,16);if(v.wool)body=bumpy(ni(body),.05);T_(at(body,0,by,0));
  T_(at(ell(v.w*1.02,v.bh*1.02,v.L*.24),0,by+v.bh*.05,v.L*.28));T_(at(ell(v.w*.98,v.bh*.98,v.L*.22),0,by,-v.L*.28));
  const n0=V(0,by+v.bh*.35,v.L*.42),nd=V(0,Math.sin(v.neck[1]),Math.cos(v.neck[1])),n1=n0.clone().addScaledVector(nd,v.neck[0]);
  const nk=limb(n0,n1,v.w*.62,v.hd[0]*1.05,12);v.wool?T_(nk):(v.bw?P_(nk,'#141416'):T_(nk));
  if(v.mane)P_(limb(n0.clone().add(V(0,v.bh*.45,-.05)),n1.clone().add(V(0,v.hd[1]*.9,-.05)),.06,.05,6),v.mane);
  const hc=n1.clone().add(V(0,0,v.hd[2]*.5));const hg=at(ell(v.hd[0],v.hd[1],v.hd[2],16,12),hc.x,hc.y,hc.z);v.bw||v.wool||k==='cheval'||k==='sanglier'||k==='ours'?P_(hg,v.head):T_(hg,v.head);
  const s0=hc.clone().add(V(0,-v.hd[1]*.25,v.hd[2]*.6)),s1=s0.clone().add(V(0,-v.sn[0]*.25,v.sn[0]));P_(limb(s0,s1,v.sn[1],v.sn[1]*.82,10),v.bw?'#f0ede6':v.head);P_(at(ell(v.sn[1]*.75,v.sn[1]*.55,v.sn[1]*.3,10,6),s1.x,s1.y,s1.z),k==='vache'?'#d8968c':'#151210');
  for(const sx of[-1,1]){P_(at(ell(.028*v.hd[0]/.15,.028*v.hd[0]/.15,.02,8,6),hc.x+sx*v.hd[0]*.78,hc.y+v.hd[1]*.25,hc.z+v.hd[2]*.45),'#0a0807');
    const e0=hc.clone().add(V(sx*v.hd[0]*.65,v.hd[1]*.65,-v.hd[2]*.2)),ea=v.ear[2],e1=e0.clone().add(V(sx*Math.cos(ea)*v.ear[0],Math.sin(ea)*v.ear[0],-.03));P_(limb(e0,e1,v.ear[1],v.ear[1]*.3,6),v.ear[3])}
  const hr=v.horns,hx=v.hd[0]*.55,hy=hc.y+v.hd[1]*.8,hz=hc.z-v.hd[2]*.15;
  for(const sx of[-1,1]){if(hr==='cow'){P_(limb(V(sx*hx,hy,hz),V(sx*(hx+.22),hy+.12,hz+.02),.05,.035,6),'#e8dcc0');P_(limb(V(sx*(hx+.22),hy+.12,hz+.02),V(sx*(hx+.3),hy+.3,hz-.02),.035,.01,6),'#d8c8a0')}
    if(hr==='goat'){P_(limb(V(sx*hx*.6,hy,hz),V(sx*hx*.8,hy+.18,hz-.1),.035,.025,6),'#8a7a62');P_(limb(V(sx*hx*.8,hy+.18,hz-.1),V(sx*hx,hy+.24,hz-.28),.025,.008,6),'#6a5a48')}
    if(hr==='ram'){const t=new THREE.TorusGeometry(.13,.05,6,14,Math.PI*1.7);t.rotateY(Math.PI/2);t.rotateX(sx*.4);P_(at(t,sx*(hx+.08),hy-.05,hz+.05),'#bfa77e')}
    if(hr==='deer'){const b0=V(sx*hx*.5,hy,hz),b1=V(sx*(hx+.25),hy+.45,hz-.15),b2=V(sx*(hx+.3),hy+.85,hz-.05);P_(limb(b0,b1,.03,.025,5),'#c8b090');P_(limb(b1,b2,.025,.012,5),'#c8b090');P_(limb(b1,b1.clone().add(V(sx*.05,.22,.18)),.018,.006,5),'#c8b090');P_(limb(b0.clone().lerp(b1,.4),b0.clone().lerp(b1,.4).add(V(sx*.02,.16,.2)),.018,.006,5),'#c8b090');P_(limb(b2.clone().lerp(b1,.4),b2.clone().lerp(b1,.4).add(V(sx*.12,.15,.1)),.015,.005,5),'#c8b090')}
    if(hr==='tusk')P_(limb(s1.clone().add(V(sx*v.sn[1]*.7,0,-.08)),s1.clone().add(V(sx*v.sn[1]*1.1,.12,-.02)),.02,.006,5),'#efe8d8')}
  if(v.beard)P_(limb(s1.clone().add(V(0,-.06,-.06)),s1.clone().add(V(0,-.2,-.1)),.03,.01,5),'#d8ccb8');
  if(v.udder)P_(at(ell(.2,.14,.24,12,8),0,v.h+.08,-v.L*.28),'#e8a6a0');if(v.bell){P_(at(new THREE.CylinderGeometry(.07,.1,.14,10),0,n0.y-v.bh*.55,n0.z+.06),'#c9a64a')}
  if(v.bw){P_(at(ell(v.w*1.03,v.bh*.8,v.L*.2),0,by-v.bh*.15,v.L*.32),'#f2efe8');P_(at(ell(v.w*1.04,v.bh*.75,v.L*.42),0,by+v.bh*.28,-.02),'#151517')}
  const t0=V(0,by+v.bh*.3,-v.L*.5),tl=v.tail,t1=t0.clone().add(V(0,-Math.sin(tl[2])*tl[0],-Math.cos(tl[2])*tl[0]));tl[3]?P_(limb(t0,t1,tl[1],tl[1]*.6,6),tl[3]):T_(limb(t0,t1,tl[1],tl[1]*.5,6));if(k==='vache')P_(at(ell(.06,.1,.06,8,6),t1.x,t1.y-.05,t1.z),'#3a2a1c');
  const body2=mergeTwo(tp,pp);
  const lg=new THREE.CylinderGeometry(v.lr,v.lr*.7,v.h,8);lg.translate(0,-v.h/2,0);const hf=new THREE.CylinderGeometry(v.lr*.8,v.lr*.85,v.h*.12,8);hf.translate(0,-v.h*.94,0);
  const leg=mergeGeometries([tint(lg,v.leg),tint(hf,v.hoof)]);const th=ell(v.lr*1.9,v.h*.32,v.lr*2.2,10,8);th.translate(0,-v.h*.12,0);const thigh=tint(th,v.leg);
  return QCACHE[k]={body:body2,leg:mergeGeometries([leg,thigh]),v}}
const GLB_ALIAS={belier:'mouton',dogue:'chien',chevre:'mouton',sanglier:'cochon'};
export function buildQuad(k,scale=1){const gk=MODELS[k]?k:MODELS[GLB_ALIAS[k]]?GLB_ALIAS[k]:null;if(gk){const g=glbVisual(gk,gk===k?1:scale);if(g)return g}
  const G=quadGeo(k),v=G.v,root=new THREE.Group(),body=new THREE.Group();root.add(body);root.scale.setScalar(scale);
  const tm=texMat(v.tex,v.rep),bm=new THREE.Mesh(G.body,[tm,plainMat]);bm.castShadow=true;body.add(bm);
  const lm=v.legTex?tm:plainMat,legs=[];for(const[x,z,f]of[[-v.w*.62,v.L*.36,1],[v.w*.62,v.L*.36,1],[-v.w*.62,-v.L*.34,0],[v.w*.62,-v.L*.34,0]]){const piv=new THREE.Group();piv.position.set(x,v.h+v.bh*.25,z);const m=new THREE.Mesh(G.leg,lm);m.castShadow=true;m.position.y=v.bh*.25;piv.add(m);body.add(piv);legs.push({piv,front:f,off:0})}
  legs[1].off=legs[2].off=Math.PI;
  return{root,body,legs,v,ph:Math.random()*6,t:0,anim(dt,spd,o){animQuad(this,dt,spd,o)}}}
function animQuad(Qd,dt,spd,o){Qd.t+=dt;if(o.rear!==undefined){const k=o.rear?1:0,v=Qd.v;Qd.body.rotation.x=damp(Qd.body.rotation.x,-1.05*k,o.rear?9:12,dt);Qd.body.position.y=damp(Qd.body.position.y,v.L*.42*k,9,dt);Qd.body.position.z=damp(Qd.body.position.z,-v.L*.3*k,9,dt);if(o.rear){for(const l of Qd.legs)l.piv.rotation.x=damp(l.piv.rotation.x,l.front?(o.swipe?-2.1+Math.sin(Qd.t*22+(l.off?1.6:0))*1.3:-1.1+Math.sin(Qd.t*6+(l.off?1:0))*.35):1.05,o.swipe?22:10,dt);return}}if(o.down){Qd.root.rotation.z=damp(Qd.root.rotation.z,1.4,7,dt);Qd.body.position.y=damp(Qd.body.position.y,-Qd.v.h*.6+Qd.v.w*.6,7,dt);for(const l of Qd.legs)l.piv.rotation.x=damp(l.piv.rotation.x,l.front?-.3:.3,6,dt);return}
  Qd.root.rotation.z=damp(Qd.root.rotation.z,o.stagger?Math.sin(Qd.t*30)*.15:0,10,dt);const run=spd>6,hop=Qd.v.hop;Qd.ph+=dt*spd*(hop?2.2:run?1.3/Math.max(Qd.v.h,.3)*.5+.6:2/Math.max(Qd.v.h*1.4,.4));const A=clamp(spd/4,0,1)*(run?.8:.5);
  for(const l of Qd.legs){const off=hop?(l.front?0:Math.PI*.6):run?(l.front?0:Math.PI)+(l.off?.4:0):l.off+(l.front?0:Math.PI*.5);l.piv.rotation.x=damp(l.piv.rotation.x,-Math.sin(Qd.ph+off)*A,18,dt)}
  Qd.body.position.y=hop?Math.max(0,Math.sin(Qd.ph))*.12*A*3:Math.abs(Math.sin(Qd.ph))*.05*A;Qd.body.rotation.x=damp(Qd.body.rotation.x,(o.graze?.1:o.charge?.12:run?Math.sin(Qd.ph)*.05:0)+(o.alert?-.09:0)+(o.flee?.05:0),o.alert?3:6,dt);
  // posture : tête haute et corps raidi en alerte, frisson quand l'animal est blessé
  if(o.alert&&spd<.5)Qd.body.position.y+=.03+Math.sin(Qd.t*2.1)*.005;if(o.hurt)Qd.root.rotation.z+=Math.sin(Qd.t*40)*.02}

/* ---------- oiseaux ---------- */
const BV={poule:{s:1,tex:'plumes_poule',head:'#a5582a',comb:'#d11a1a',tail:'#5a2a12',leg:'#e8b030'},coq:{s:1.3,tex:'plumes_coq',head:'#c86a24',comb:'#e01a1a',tail:'#0f2a22',leg:'#e8b030',big:1},canard:{s:1.05,tex:null,body:'#f2efe8',head:'#f2efe8',comb:null,tail:'#e8e4da',leg:'#f08a20',bill:'#f0a020',duck:1}};
const BCACHE={};
function birdGeo(k){if(BCACHE[k])return BCACHE[k];const v=BV[k],tp=[],pp=[],Tp=(g,h='#ffffff')=>tp.push(tint(g,h)),Pp=(g,h)=>pp.push(tint(g,h));
  const b=ell(.22,.21,.3,14,10);v.tex?Tp(at(b,0,.42,0)):Pp(at(b,0,.4,0),v.body);
  if(v.duck){Pp(at(ell(.11,.11,.13,10,8),0,.62,.24),v.head);Pp(at(ell(.05,.025,.1,8,6),0,.6,.38),v.bill);Pp(at(ell(.15,.08,.1,8,6),0,.45,-.32),v.tail)}
  else{Pp(at(ell(.11,.12,.11,10,8),0,.66,.2),v.head);Pp(at(new THREE.BoxGeometry(.03,v.big?.14:.09,.15),0,.81,.2),v.comb);Pp(at(ell(.03,.045,.03,6,5),0,.55,.3),v.comb);const bk=new THREE.ConeGeometry(.032,.1,5);bk.rotateX(Math.PI/2);Pp(at(bk,0,.65,.33),'#e8b030');
    for(let i=0;i<(v.big?7:5);i++){const t=new THREE.ConeGeometry(.05,v.big?.6:.38,4);t.translate(0,(v.big?.3:.19),0);t.rotateX(-.35-i*.07);t.rotateZ((i-(v.big?3:2))*.22);Pp(at(t,0,.5,-.24),i%2?v.tail:'#2a4a3a')}}
  for(const sx of[-1,1])Pp(at(ell(.02,.02,.02,5,4),sx*.075,.69,.28),'#050505');
  const body=mergeTwo(tp,pp);const lg=new THREE.CylinderGeometry(.016,.016,.26,5);lg.translate(0,-.13,0);const ft=new THREE.BoxGeometry(.08,.015,.1);ft.translate(0,-.26,.03);const leg=mergeGeometries([tint(lg,v.leg),tint(ft,v.leg)]);
  const wg=ell(.03,.14,.22,8,6);wg.translate(0,-.06,0);const wing=v.tex?tint(wg,'#ffffff'):tint(wg,v.body);return BCACHE[k]={body,leg,wing,v}}
export function buildBird(k){const MK=MODELS[k];if(MK)return glbVisual(k);const G=birdGeo(k),v=G.v,root=new THREE.Group(),body=new THREE.Group();root.add(body);root.scale.setScalar(v.s);const tm=v.tex?texMat(v.tex,1):plainMat;
  const bm=new THREE.Mesh(G.body,[tm,plainMat]);bm.castShadow=true;body.add(bm);const legs=[],wings=[];for(const sx of[-1,1]){const p=new THREE.Group();p.position.set(sx*.07,.26,0);p.add(new THREE.Mesh(G.leg,plainMat));body.add(p);legs.push(p);const w=new THREE.Group();w.position.set(sx*.2,.5,0);const wm=new THREE.Mesh(G.wing,tm);w.add(wm);body.add(w);wings.push({w,sx})}
  return{root,body,legs,wings,v,ph:Math.random()*6,t:0,anim(dt,spd,o){this.t+=dt;if(o.down){root.rotation.z=damp(root.rotation.z,1.4,8,dt);return}root.rotation.z=0;this.ph+=dt*spd*4;const A=clamp(spd/3,0,1)*.7;legs.forEach((l,i)=>l.rotation.x=Math.sin(this.ph+i*Math.PI)*A);
    const flap=spd>5||o.air;wings.forEach(({w,sx})=>w.rotation.z=flap?sx*(.3+Math.sin(this.t*28)*.9):damp(w.rotation.z,0,8,dt));body.rotation.x=damp(body.rotation.x,o.graze?.5*Math.max(0,Math.sin(this.t*3)):flap?-.2:0,8,dt);body.position.y=flap?Math.abs(Math.sin(this.t*14))*.12:0}}}

/* ---------- fermiers ---------- */
const flameMat=new THREE.MeshStandardMaterial({color:0xff7a1a,emissive:0xff6a10,emissiveIntensity:2.4});
export function buildFarmer(i=0){if(MODELS.fermier){const g=glbVisual('fermier');g.isGlb=true;g.tool=addTool(g.root,true);return g}
  const shirt=['#7a2620','#2f4a6a','#5a5a2a','#6a3a5a'][i%4],root=new THREE.Group(),body=new THREE.Group();root.add(body);const pp=[],P_=(g,h)=>pp.push(tint(g,h));
  P_(at(new THREE.CapsuleGeometry(.24,.5,4,10),0,1.28,0),shirt);P_(at(new THREE.BoxGeometry(.5,.1,.3),0,.96,0),'#3a2a1a');P_(at(ell(.15,.17,.15,12,10),0,1.78,.02),'#d8a27a');P_(at(ell(.05,.03,.03,6,5),0,1.76,.17),'#c89070');
  P_(at(new THREE.CylinderGeometry(.33,.33,.04,16),0,1.92,0),'#b8963e');P_(at(new THREE.CylinderGeometry(.16,.18,.18,14),0,2.02,0),'#b8963e');P_(at(ell(.16,.06,.12,10,6),0,1.7,.08),'#6a4a2a');
  const bm=new THREE.Mesh(mergeGeometries(pp.map(ni)),plainMat);bm.castShadow=true;body.add(bm);
  const lg=new THREE.CapsuleGeometry(.1,.62,3,8);lg.translate(0,-.42,0);const legG=mergeGeometries([tint(lg,'#2f3f62'),tint(at(new THREE.BoxGeometry(.16,.12,.28),0,-.86,.05),'#2a1c12')]);
  const armG=tint((()=>{const g=new THREE.CapsuleGeometry(.07,.5,3,8);g.translate(0,-.3,0);return g})(),shirt);
  const legs=[],arms=[];for(const sx of[-1,1]){const p=new THREE.Group();p.position.set(sx*.13,.92,0);const m=new THREE.Mesh(legG,plainMat);m.castShadow=true;p.add(m);body.add(p);legs.push(p);const a=new THREE.Group();a.position.set(sx*.32,1.55,0);const am=new THREE.Mesh(armG,plainMat);am.castShadow=true;a.add(am);body.add(a);arms.push(a)}
  const tool=addTool(arms[1],false);
  return{root,body,legs,arms,tool,ph:Math.random()*6,t:0,anim(dt,spd,o){this.t+=dt;if(o.down){root.rotation.x=damp(root.rotation.x,-1.4,6,dt);return}this.ph+=dt*spd*2.2;const A=clamp(spd/3,0,1)*.7;legs.forEach((l,i)=>l.rotation.x=Math.sin(this.ph+i*Math.PI)*A);arms[0].rotation.x=-Math.sin(this.ph)*A*.8;
    arms[1].rotation.x=o.attack?-1.6+Math.sin(this.t*12)*.9:o.alert?-1.1+Math.sin(this.t*6)*.3:-.35;body.position.y=Math.abs(Math.sin(this.ph))*.04*A}}}
function addTool(parent,glb){const g=new THREE.Group();if(glb){g.position.set(.35,1.3,.3)}else g.position.set(0,-.55,.08);parent.add(g);
  const stick=new THREE.Mesh(new THREE.CylinderGeometry(.03,.035,1.3,6),new THREE.MeshStandardMaterial({color:0x5a3c22,roughness:.9}));stick.rotation.x=1.25;stick.position.set(0,0,.25);g.add(stick);
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.11,.36,7),flameMat);flame.position.set(0,.2,.85);g.add(flame);const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xff9a40,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.9}));glow.scale.set(3,3,1);glow.position.copy(flame.position);g.add(glow);
  const fork=new THREE.Group();for(let i=-1;i<=1;i++){const t=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.35,4),new THREE.MeshStandardMaterial({color:0x9aa0a6,metalness:.7,roughness:.4}));t.rotation.x=1.25;t.position.set(i*.07,.24,.92);fork.add(t)}g.add(fork);
  return{g,flame,glow,fork,set(torch){flame.visible=glow.visible=torch;fork.visible=!torch}}}
