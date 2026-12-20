// Effets : particules, sang stylisé (gouttes + traces au sol temporaires), secousses de caméra, sons synthétisés.
import {THREE,S,V,clamp,RR,d2} from './core.js';
import {H,zoneAt,addRipple,SITES,ENV} from './world.js';

function ctex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export const dotTex=ctex(64,64,(g,w)=>{const r=w/2,gr=g.createRadialGradient(r,r,0,r,r,r);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.55,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,w)});
export const glowTex=ctex(128,128,(g,w)=>{const r=w/2,gr=g.createRadialGradient(r,r,0,r,r,r);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,w)});
const splatTex=ctex(128,128,(g,w)=>{g.fillStyle='rgba(120,8,10,.9)';const r=w/2;g.beginPath();g.arc(r,r,r*.32,0,7);g.fill();for(let i=0;i<14;i++){const a=Math.random()*6.28,d=r*(.3+Math.random()*.5),s=3+Math.random()*9;g.beginPath();g.arc(r+Math.cos(a)*d,r+Math.sin(a)*d,s,0,7);g.fill()}});

let PARTS=[],pi=0,DEC=[],di=0;
/* ---------- empreintes au sol (pool avec durée de vie) ---------- */
const pawTex=ctex(64,64,(g)=>{g.fillStyle='rgba(30,22,16,.85)';g.beginPath();g.ellipse(32,22,12,17,0,0,7);g.fill();g.beginPath();g.ellipse(32,50,9,11,0,0,7);g.fill();g.fillStyle='rgba(0,0,0,.25)';for(let y=10;y<60;y+=6)g.fillRect(20,y,24,2)});
let TRK=[],ti=0;const TRACKERS=new WeakMap();
function stamp(x,z,yaw,side,size,life){if(!TRK.length)return;const t=TRK[ti++%TRK.length],snow=zoneAt(x,z)==='montagnes'&&H(x,z)>38;const ox=Math.cos(yaw)*side*.16*size,oz=-Math.sin(yaw)*side*.16*size;
  t.m.position.set(x+ox,H(x+ox,z+oz)+.035,z+oz);t.m.rotation.y=yaw+Math.PI;t.m.scale.set(size*(snow?.4:.32),1,size*(snow?.55:.45));t.life=t.max=life*(snow?1.6:1);t.m.material.color.set(snow?0x8a96a8:ENV.wet>.3?0x3a2a1c:0x5a4a3a);t.op=snow?.75:.45+ENV.wet*.35;t.m.visible=true}
// suivi d'une entité : empreintes alternées + ondes sur l'eau
export function trackStep(e,pos,yaw,size=1,dt=.016){let st=TRACKERS.get(e);if(!st){st={x:pos.x,z:pos.z,side:1,rp:0};TRACKERS.set(e,st)}
  const d=Math.hypot(pos.x-st.x,pos.z-st.z);if(d>4){st.x=pos.x;st.z=pos.z;return}
  const p=SITES.pond,inPond=Math.hypot(pos.x-p.x,pos.z-p.z)<p.r;st.rp-=dt;
  if(inPond&&d>.02&&st.rp<=0){st.rp=.35;addRipple(pos.x,pos.z,.6+size*.4)}
  if(d>.75*size){st.side=-st.side;st.x=pos.x;st.z=pos.z;if(!inPond&&pos.y-H(pos.x,pos.z)<.4)stamp(pos.x,pos.z,yaw,st.side,size,S.Q.tracks>30?24:14)}}
export function waterSplash(x,z,a=1.5){addRipple(x,z,a)}
export function initFx(){
  for(let i=0;i<160;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,transparent:true,depthWrite:false}));s.visible=false;S.scene.add(s);PARTS.push({s,v:V(),life:0,max:1,sz:1,g:3})}
  const dg=new THREE.PlaneGeometry(1,1);dg.rotateX(-Math.PI/2);
  for(let i=0;i<(S.Q.tracks||30);i++){const m=new THREE.Mesh(dg,new THREE.MeshBasicMaterial({map:pawTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,opacity:0}));m.visible=false;S.scene.add(m);TRK.push({m,life:0,max:1,op:.5})}
  for(let i=0;i<28;i++){const m=new THREE.Mesh(dg,new THREE.MeshStandardMaterial({map:splatTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,roughness:.4}));m.visible=false;S.scene.add(m);DEC.push({m,life:0})}
}
export function burst(pos,col,n,spd,sz,life=1,grav=3){for(let i=0;i<n;i++){const p=PARTS[pi++%PARTS.length];p.s.visible=true;p.s.material.color.set(col);p.s.position.copy(pos);p.v.set(RR(-1,1),RR(.2,1.3),RR(-1,1)).normalize().multiplyScalar(spd*RR(.4,1));p.life=p.max=life*RR(.6,1.2);p.sz=sz*RR(.6,1.3);p.g=grav}}
// Sang stylisé : petites gouttes sombres + tache au sol qui s'efface. Pas de mutilation.
export function blood(pos,amount=1){burst(pos,0x7a0a0c,Math.round(8*amount),4.5,.22,.7,12);burst(pos,0xa01216,Math.round(4*amount),3,.14,.5,14)}
export function splat(x,z,size=1){const d=DEC[di++%DEC.length];d.m.visible=true;d.m.position.set(x,H(x,z)+.04,z);d.m.rotation.y=Math.random()*6.28;d.m.scale.setScalar(size*RR(.8,1.3));d.life=25;d.m.material.opacity=.85}
export function updFx(dt){for(const p of PARTS){if(p.life<=0)continue;p.life-=dt;if(p.life<=0){p.s.visible=false;continue}p.v.y-=p.g*dt;p.v.multiplyScalar(1-1.6*dt);p.s.position.addScaledVector(p.v,dt);const k=p.life/p.max;p.s.material.opacity=k;p.s.scale.setScalar(p.sz*(1.3-k*.3))}
  for(const t of TRK){if(t.life<=0)continue;t.life-=dt;t.m.material.opacity=t.op*clamp(t.life/(t.max*.4),0,1);if(t.life<=0)t.m.visible=false}
  // empreintes du loup, de la meute et des bêtes proches ; ondes dans la mare
  if(S.P){if(!S.P.quad)trackStep(S.P,S.P.pos,S.P.yaw||0,1,dt);const near=e=>e&&e.pos&&Math.abs(e.pos.x-S.P.pos.x)+Math.abs(e.pos.z-S.P.pos.z)<40;
    for(const a of S.animals)if(a.state!=='gone'&&a.state!=='hidden'&&near(a))trackStep(a,a.pos,a.yaw||0,a.s&&a.s.vis==='bird'?.45:.9,dt);
    for(const d of S.dogs)if(near(d))trackStep(d,d.pos,d.yaw||0,.85,dt);for(const w of S.pack||[])if(near(w))trackStep(w,w.pos,w.yaw||0,.95,dt)}
  for(const d of DEC){if(d.life<=0)continue;d.life-=dt;d.m.material.opacity=clamp(d.life/6,0,.85);if(d.life<=0)d.m.visible=false}
  shakeT=Math.max(0,shakeT-dt*2.5)}
let shakeT=0;export const shake=a=>shakeT=Math.min(1.2,Math.max(shakeT,a));
export const shakeOffset=()=>shakeT>0?V(RR(-1,1),RR(-1,1),RR(-1,1)).multiplyScalar(shakeT*.35):V();

/* ---------- audio : sons enregistrés (fichiers .ogg du dossier audio/), musique et ambiances en boucle ---------- */
let AC=null,master=null,sfxG=null,musG=null,ambG={};const BUF={};export let muted=false;let blocked=false;
const FILES=['chime','pick','beep','dig','spray','steam','bell','engine','thunder','step','hurt','bleat','moo','cluck','quack','neigh','grunt','roar','bark','crackle0','crackle1','crackle2','wind','rain','birds','music'];
function gainNow(){return muted||blocked?0:1}
export function audioInit(){if(AC){if(AC.state==='suspended')AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=gainNow();master.connect(AC.destination);sfxG=AC.createGain();sfxG.gain.value=.9;sfxG.connect(master);musG=AC.createGain();musG.gain.value=.32;musG.connect(master);
  for(const f of FILES)fetch('audio/'+f+'.ogg').then(r=>r.arrayBuffer()).then(d=>AC.decodeAudioData(d)).then(buf=>{BUF[f]=buf;if(f==='music')loop('music',musG,1);if(f==='wind'||f==='rain'||f==='birds'){const g=AC.createGain();g.gain.value=0;g.connect(master);ambG[f]=g;loop(f,g,1)}}).catch(()=>{})}catch(e){AC=null}}
function loop(k,dest,vol){const s=AC.createBufferSource();s.buffer=BUF[k];s.loop=true;const g=AC.createGain();g.gain.value=vol;s.connect(g).connect(dest);s.start()}
// muet par le joueur (bouton) ou par la plateforme (onglet caché, publicité) : les deux coupent le son
export function setMuted(m){muted=m;if(master)master.gain.value=gainNow()}
export function setBlocked(b){blocked=b;if(master)master.gain.value=gainNow();if(AC){if(b&&AC.state==='running')AC.suspend();else if(!b&&AC.state==='suspended')AC.resume()}}
export function ambience(rain,storm){if(!AC)return;if(ambG.rain)ambG.rain.gain.value=rain*.5;if(ambG.wind)ambG.wind.gain.value=.12+storm*.35;if(ambG.birds)ambG.birds.gain.value=S.ENV&&S.ENV.day!=null?Math.max(0,.35-rain*.35-(S.ENV.night||0)*.35):.25}
const vol=pos=>pos&&S.P&&pos.x!==undefined?clamp(1-d2(pos,S.P.pos)/75,0,1):1;
function play(k,v=1,rate=1){if(!AC||!BUF[k]||v<=0)return;const s=AC.createBufferSource();s.buffer=BUF[k];s.playbackRate.value=rate;const g=AC.createGain();g.gain.value=v;s.connect(g).connect(sfxG);s.start()}
export const SND={
  chime(){play('chime',.8)},pick(){play('pick',.7,RR(.95,1.08))},beep(f=880){play('beep',.5,f/880)},dig(){play('dig',.7,RR(.9,1.1))},spray(){play('spray',.45,RR(.95,1.05))},steam(){play('steam',.7)},
  bell(){play('bell',.7)},engine(v){play('engine',.35,clamp(.6+v/18,.6,1.9))},thunder(){play('thunder',.9,RR(.85,1.1))},step(){play('step',.35,RR(.85,1.15))},hurt(){play('hurt',.7)},
  crackle(p){play('crackle'+Math.floor(Math.random()*3),.5*vol(p),RR(.9,1.15))},
  bleat(p){play('bleat',.7*vol(p),RR(.92,1.1))},moo(p){play('moo',.8*vol(p),RR(.92,1.05))},cluck(p){play('cluck',.6*vol(p),RR(.95,1.15))},quack(p){play('quack',.6*vol(p),RR(.95,1.1))},
  neigh(p){play('neigh',.7*vol(p))},grunt(p){play('grunt',.7*vol(p),RR(.9,1.1))},roar(p){play('roar',.8*vol(p))},bark(p){play('bark',.7*vol(p))},bigbark(p){play('bark',.8*vol(p),.8)},
  howl(){play('roar',.6,1.3)},growl(p){play('grunt',.7*vol(p),.7)},bite(){play('dig',.6,1.4)},hit(){play('dig',.7,.8)},shout(p){play('bark',.5*vol(p),1.3)},
};
export function animalSnd(k,p){(SND[k]||SND.bleat)(p)}
