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

/* ---------- audio ---------- */
let AC=null,master=null,noiseB=null,rainG=null,windG=null;export let muted=false;
export function audioInit(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=muted?0:.75;master.connect(AC.destination);noiseB=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=noiseB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const mk=(freq,type,gain)=>{const n=AC.createBufferSource();n.buffer=noiseB;n.loop=true;const f=AC.createBiquadFilter();f.type=type;f.frequency.value=freq;const g=AC.createGain();g.gain.value=gain;n.connect(f).connect(g).connect(master);n.start();return g};windG=mk(380,'lowpass',.05);rainG=mk(2500,'bandpass',0)}catch(e){AC=null}}
export function setMuted(m){muted=m;if(master)master.gain.value=m?0:.75}
export function ambience(rain,storm){if(!AC)return;rainG.gain.value=rain*.12;windG.gain.value=.04+storm*.08}
const vol=pos=>pos&&S.P?clamp(1-d2(pos,S.P.pos)/75,0,1):1;
function env(g,t,a,p,h,r){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(p,t+a);g.gain.setValueAtTime(p,t+a+h);g.gain.linearRampToValueAtTime(0,t+a+h+r)}
function osc(type,f0,f1,dur,v,t0=0,filt=0){if(!AC)return;const t=AC.currentTime+t0,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);env(g,t,.01,v,dur*.4,dur*.6);let n=o;if(filt){const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=filt;o.connect(f);n=f}n.connect(g).connect(master);o.start(t);o.stop(t+dur+.1)}
function noise(dur,v,freq,type='bandpass',t0=0,q=1){if(!AC)return;const t=AC.currentTime+t0,n=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();n.buffer=noiseB;f.type=type;f.frequency.value=freq;f.Q.value=q;env(g,t,.01,v,dur*.3,dur*.7);n.connect(f).connect(g).connect(master);n.start(t,Math.random(),dur+.1)}
export const SND={
  howl(power=1){if(!AC)return;const t=AC.currentTime,dl=AC.createDelay(1);dl.delayTime.value=.35;const fb=AC.createGain();fb.gain.value=.4;dl.connect(fb).connect(dl);dl.connect(master);
    for(const[m,v]of[[1,.24],[1.5,.07],[.5,.05]]){const o=AC.createOscillator(),g=AC.createGain(),l=AC.createOscillator(),lg=AC.createGain();o.frequency.setValueAtTime(280*m,t);o.frequency.linearRampToValueAtTime(520*m,t+.9);o.frequency.linearRampToValueAtTime(580*m,t+2.2+power*.4);o.frequency.linearRampToValueAtTime(380*m,t+3.3+power*.4);l.frequency.value=5;lg.gain.value=7*m;l.connect(lg).connect(o.frequency);env(g,t,.5,v,2+power*.4,.9);o.connect(g);g.connect(master);g.connect(dl);o.start(t);l.start(t);o.stop(t+4.2);l.stop(t+4.2)}},
  growl(){noise(1.1,.35,180,'lowpass');osc('sawtooth',90,70,1.1,.12,0,300)},
  bite(){noise(.1,.35,2200,'highpass');osc('sine',150,55,.14,.35)},
  hit(){noise(.18,.3,500,'lowpass');osc('sine',120,40,.2,.3)},
  hurt(){osc('triangle',700,240,.35,.2)},
  bleat(p){const v=vol(p);if(v>0)osc('sawtooth',440,380,.55,.12*v,0,1200)},
  moo(p){const v=vol(p);if(!AC||v<=0)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(118,t);o.frequency.linearRampToValueAtTime(150,t+.3);o.frequency.linearRampToValueAtTime(100,t+1.1);f.type='lowpass';f.frequency.setValueAtTime(380,t);f.frequency.linearRampToValueAtTime(900,t+.4);f.frequency.linearRampToValueAtTime(330,t+1.1);env(g,t,.15,.18*v,.6,.35);o.connect(f).connect(g).connect(master);o.start(t);o.stop(t+1.3)},
  cluck(p){const v=vol(p);if(v>0)for(let i=0;i<3;i++)osc('triangle',RR(850,1000),560,.08,.1*v,i*.11)},
  quack(p){const v=vol(p);if(v>0)for(let i=0;i<2;i++)osc('sawtooth',520,300,.14,.1*v,i*.18,900)},
  neigh(p){const v=vol(p);if(!AC||v<=0)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain(),l=AC.createOscillator(),lg=AC.createGain();o.type='sawtooth';o.frequency.setValueAtTime(700,t);o.frequency.linearRampToValueAtTime(420,t+1);l.frequency.value=18;lg.gain.value=60;l.connect(lg).connect(o.frequency);env(g,t,.05,.1*v,.6,.35);o.connect(g).connect(master);o.start(t);l.start(t);o.stop(t+1.1);l.stop(t+1.1)},
  grunt(p){const v=vol(p);if(v>0){osc('sawtooth',110,70,.3,.16*v,0,500);noise(.3,.1*v,300,'lowpass')}},
  bark(p){const v=vol(p);if(v>0)for(const t of[0,.2])osc('square',330,170,.13,.14*v,t,1400)},
  bigbark(p){const v=vol(p);if(v>0)for(const t of[0,.25])osc('square',240,120,.18,.18*v,t,1000)},
  roar(p){const v=vol(p);if(v>0){noise(1.4,.4*v,140,'lowpass');osc('sawtooth',90,55,1.4,.2*v,0,400)}},
  shout(p){const v=vol(p);if(v>0)osc('sawtooth',260,200,.5,.08*v,0,1500)},
  bell(){for(let i=0;i<4;i++){osc('sine',1320,1300,.6,.1,i*.35);osc('sine',880,870,.8,.08,i*.35)}},
  thunder(){noise(2.8,.55,90,'lowpass');noise(1.2,.3,400,'lowpass',.1)},
  chime(){[523,659,784,1046].forEach((f,i)=>osc('sine',f,f,.5,.12,i*.09))},
  beep(f=880){osc('sine',f,f,.07,.08)},
  spray(){noise(.22,.09,2600,'highpass')},
  steam(){noise(.9,.18,3200,'highpass');noise(.5,.12,800,'bandpass',.05)},
  crackle(p){const v=vol(p);if(v>0)for(let i=0;i<3;i++)noise(.04,.25*v,RR(1500,4000),'bandpass',i*RR(.03,.12),4)},
  pick(){osc('triangle',660,990,.12,.12);osc('sine',1320,1320,.15,.06,.08)},
  dig(){noise(.25,.25,500,'lowpass')},
  step(){noise(.05,.05,700,'lowpass')},
  engine(v){osc('sawtooth',38+v*4.5,34+v*4.2,.11,.035,0,500+v*30)},
};
export function animalSnd(k,p){(SND[k]||SND.bleat)(p)}
