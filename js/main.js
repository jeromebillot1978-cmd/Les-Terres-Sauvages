// Les Terres Sauvages — démarrage, commandes (clavier/souris + tactile), boucle de jeu.
import {PF,onPlatform,loadingProgress,gameReady,showAd} from './platform.js';
import {THREE,S,MOBILE,loadQuality,saveQuality,QUALITY,toast,on,emit} from './core.js';
import {buildWorld,updateEnv,ENV,SITES} from './world.js';
import {initFx,updFx,audioInit,ambience,setMuted,setBlocked,muted,SND} from './fx.js';
import {newPlayer,initPlayer,updatePlayer,updateCamera,camInput,camZoom} from './ranger.js';
import {initGame,beginPlay,tickGame,hud,save,hasSave,useAction,stepPlayer} from './game.js';
import {openBuild,closeBuild,buildClick} from './survival.js';
import {openJournal,closeJournal,journalTab} from './progress.js';
import {closeTalk} from './npc.js';
import {closeCraft,craftClick,craftTab,toggleBinoc,toggleLamp,photo} from './craft.js';
const $=id=>document.getElementById(id);
if(MOBILE)document.body.classList.add('touch');

/* ---------- rendu ---------- */
loadQuality();
// création robuste du contexte WebGL : plusieurs essais, puis message clair si le navigateur l'a bloqué
const DOWN={high:'medium',medium:'mobile',mobile:'mobile'};
function glFail(msg){const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;background:#0b0d10;color:#e8e2d6;font:16px/1.5 system-ui;padding:24px;text-align:center';
  d.innerHTML='<div style="max-width:520px"><h2 style="color:#d23a2a;margin:0 0 12px">Affichage 3D indisponible</h2><p>'+msg+'</p><p style="opacity:.75;font-size:14px">Le jeu repassera automatiquement en qualité plus légère.</p><button style="margin-top:14px;padding:10px 18px;background:#7a1414;color:#fff;border:0;border-radius:8px;font-size:15px" onclick="location.reload()">Réessayer</button></div>';document.body.appendChild(d)}
function stepDown(){saveQuality(DOWN[S.qName]||'mobile')}
let renderer=null;
for(const o of[{antialias:!MOBILE&&S.qName==='high',powerPreference:'high-performance'},{antialias:false,powerPreference:'default'},{antialias:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:false}]){try{renderer=new THREE.WebGLRenderer({canvas:$('c'),...o});break}catch(e){console.warn('WebGL',e)}}
if(!renderer){stepDown();glFail('Le navigateur a bloqué WebGL pour cette page après un plantage de la carte graphique. Ferme <b>complètement</b> le navigateur (toutes les fenêtres) puis rouvre-le, ou vérifie que l’accélération matérielle est activée dans les paramètres.');throw new Error('WebGL indisponible')}
// perte de contexte (carte graphique saturée) : on baisse la qualité et on relance au lieu de rester bloqué
$('c').addEventListener('webglcontextlost',e=>{e.preventDefault();stepDown();try{save()}catch(_){}glFail('La carte graphique a été saturée. Ta partie est sauvegardée.');setTimeout(()=>location.reload(),2500)},false);
renderer.setPixelRatio(Math.min(devicePixelRatio,S.Q.pr));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;
renderer.shadowMap.enabled=S.Q.shadow;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
S.renderer=renderer;S.scene=new THREE.Scene();S.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.1,1500);
addEventListener('resize',()=>{S.camera.aspect=innerWidth/innerHeight;S.camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

/* ---------- commandes ---------- */
const inp={mx:0,mz:0,sprint:false,walk:false,spray:false,act:new Set()};S.input=inp;const keys=new Set();let sprintT=false,mouseSpray=false,padSpray=false,padUse=false;
addEventListener('keydown',e=>{if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();if(e.repeat)return;keys.add(e.code);
  if(S.state==='play'){if(e.code==='Space')inp.act.add('jump');if(e.code==='KeyE')useAction();if(e.code==='KeyB')openBuild();if(e.code==='KeyJ')openJournal();if(e.code==='KeyV')toggleBinoc();if(e.code==='KeyX')photo();if(e.code==='KeyL')toggleLamp();if(e.code==='KeyP')pause(true)}
  else if(S.state==='build'&&e.code==='KeyB')closeBuild()
  else if(S.state==='journal'&&e.code==='KeyJ')closeJournal()
  else if(S.state==='pause'&&e.code==='KeyP')pause(false)});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();mouseSpray=padSpray=false});
function readKeys(){let x=0,z=0;if(keys.has('KeyW')||keys.has('KeyZ')||keys.has('ArrowUp'))z+=1;if(keys.has('KeyS')||keys.has('ArrowDown'))z-=1;if(keys.has('KeyA')||keys.has('KeyQ')||keys.has('ArrowLeft'))x-=1;if(keys.has('KeyD')||keys.has('ArrowRight'))x+=1;
  if(joy.id!==null){x+=joy.vx;z-=joy.vy}inp.mx=x;inp.mz=z;inp.sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||sprintT;inp.walk=keys.has('AltLeft');inp.spray=keys.has('KeyF')||mouseSpray||padSpray;inp.useHeld=keys.has('KeyE')||padUse}
const canvas=$('c'),joy={id:null,x:0,y:0,vx:0,vy:0},look={id:null};let sprayTimer=null;
canvas.addEventListener('pointerdown',e=>{if(S.state!=='play')return;audioInit();
  if(e.pointerType==='touch'&&e.clientX<innerWidth*.45&&joy.id===null){joy.id=e.pointerId;joy.x=e.clientX;joy.y=e.clientY;joy.vx=joy.vy=0;const j=$('joy');j.classList.remove('hide');j.style.left=e.clientX+'px';j.style.top=e.clientY+'px';$('knob').style.transform='';return}
  if(look.id===null){Object.assign(look,{id:e.pointerId,x:e.clientX,y:e.clientY,moved:0,btn:e.button,touch:e.pointerType==='touch'});
    // clic gauche maintenu sans glisser = arroser
    if(e.button===0&&!look.touch){clearTimeout(sprayTimer);sprayTimer=setTimeout(()=>{if(look.id===e.pointerId&&look.moved<=8)mouseSpray=true},120)}}});
addEventListener('pointermove',e=>{if(e.pointerId===joy.id){let dx=e.clientX-joy.x,dy=e.clientY-joy.y;const l=Math.hypot(dx,dy),m=52;if(l>m){dx*=m/l;dy*=m/l}joy.vx=dx/m;joy.vy=dy/m;$('knob').style.transform=`translate(${dx}px,${dy}px)`;return}
  if(e.pointerId===look.id){const dx=e.clientX-look.x,dy=e.clientY-look.y;look.x=e.clientX;look.y=e.clientY;look.moved+=Math.abs(dx)+Math.abs(dy);if(look.moved>8||mouseSpray)camInput(dx,dy,look.touch)}});
const endP=e=>{if(e.pointerId===joy.id){joy.id=null;joy.vx=joy.vy=0;$('joy').classList.add('hide')}if(e.pointerId===look.id){look.id=null;mouseSpray=false;clearTimeout(sprayTimer)}};
addEventListener('pointerup',endP);addEventListener('pointercancel',endP);
canvas.addEventListener('wheel',e=>camZoom(e.deltaY*.01),{passive:true});canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.querySelectorAll('#pads [data-a]').forEach(b=>{const a=b.dataset.a;
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();audioInit();if(a==='sprint'){sprintT=!sprintT;b.classList.toggle('on',sprintT)}else if(a==='spray'){padSpray=true;b.classList.add('on')}else if(a==='use'){padUse=true;useAction()}else if(a==='build')openBuild();else if(a==='lamp')toggleLamp();else if(a==='binoc')toggleBinoc();else if(a==='photo')photo();else inp.act.add(a)});
  if(a==='use')for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>padUse=false);
  if(a==='spray')for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>{padSpray=false;b.classList.remove('on')})});
$('prompt').addEventListener('click',()=>useAction());
$('build').addEventListener('click',e=>{const b=e.target.closest('button[data-b]');if(b&&!b.disabled)buildClick(b.dataset.b)});
on('toast',({t,c})=>{const box=$('toast'),d=document.createElement('div');d.textContent=t;if(c)d.className=c;box.appendChild(d);while(box.children.length>3)box.firstChild.remove();setTimeout(()=>d.remove(),c?5200:3600)});

/* ---------- menus ---------- */
function pause(on){if(!on&&S.state==='pause')showAd('pause_break');if(on&&S.state==='play'){S.state='pause';$('pause').classList.remove('hide');renderQ();mouseSpray=padSpray=false;save()}else if(!on&&S.state==='pause'){S.state='play';$('pause').classList.add('hide')}}
$('resume').onclick=()=>pause(false);
$('craft').addEventListener('click',e=>{const t=e.target.closest('#cTabs button');if(t)craftTab(t.dataset.t);const b=e.target.closest('button[data-c]');if(b&&!b.disabled){if(b.dataset.c==='close')closeCraft();else craftClick(b.dataset.c)}if(e.target.id==='craft')closeCraft()});$('bJournal').onclick=()=>openJournal();
$('journal').addEventListener('click',e=>{const t=e.target.closest('#jTabs button');if(t)journalTab(t.dataset.t);if(e.target.closest('[data-j=close]')||e.target.id==='journal')closeJournal()});$('bPause').onclick=()=>pause(true);$('bMute').onclick=()=>{setMuted(!muted);$('bMute').style.opacity=muted?.4:1};
function renderQ(){document.querySelectorAll('.qbtn').forEach(b=>b.classList.toggle('on',b.dataset.q===S.qName))}
document.querySelectorAll('.qbtn').forEach(b=>b.onclick=()=>{if(b.dataset.q===S.qName)return;saveQuality(b.dataset.q);if(S.P&&S.state!=='title')save();location.reload()});
addEventListener('pagehide',()=>{if(S.state==='play'||S.state==='pause')save()});
// son et pause : onglet caché, publicité ou demande de la plateforme
let hiddenTab=false;const applySound=()=>setBlocked(hiddenTab||!PF.audio||PF.paused);
document.addEventListener('visibilitychange',()=>{hiddenTab=document.hidden;if(document.hidden)pause(true);applySound()});
onPlatform(p=>{if(p)pause(true);applySound()},()=>applySound());applySound();

/* ---------- boucle ---------- */
let last=performance.now(),saveT=60,fpsN=0,fpsT=0,fpsWarn=false;
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000;let dt=Math.min(.05,raw);last=now;S.time+=dt;
  // surveillance de la fluidité : conseil de qualité si le jeu rame durablement
  if(S.state==='play'&&!fpsWarn){fpsN++;fpsT+=raw;if(fpsT>12){const fps=fpsN/fpsT;fpsN=0;fpsT=0;if(fps<22&&S.qName!=='mobile'){fpsWarn=true;toast(`Le jeu manque de fluidité (${Math.round(fps)} images/s). Dans la pause (II), choisis une qualité plus légère.`,'warn')}}}
  if(S.state==='play'&&!PF.paused){readKeys();const spd=stepPlayer(dt,inp);inp.act.clear();updateEnv(dt,S.P.pos);updFx(dt);tickGame(dt);hud(dt);ambience(ENV.rain,ENV.storm);updateCamera(dt,spd);if((saveT-=dt)<=0){saveT=60;save()}}
  else if(S.state==='title'||S.state==='pause'||S.state==='build'||S.state==='journal'||S.state==='talk'||S.state==='craft'){updateEnv(S.state==='title'?dt:0,S.P.pos);if(S.state==='title'){const t=SITES.towers[0];S.camera.position.set(S.P.pos.x+Math.sin(S.time*.05)*16,S.P.pos.y+6,S.P.pos.z+Math.cos(S.time*.05)*16);S.camera.lookAt(S.P.pos.x,S.P.pos.y+2,S.P.pos.z)}}
  renderer.render(S.scene,S.camera)}
async function boot(){const status=t=>$('play').textContent=t;status('Création de la vallée…');loadingProgress(30);await new Promise(r=>setTimeout(r,30));
  buildWorld();loadingProgress(70);await new Promise(r=>setTimeout(r,10));initFx();S.P=newPlayer();initPlayer();initGame();loadingProgress(95);S.state='title';requestAnimationFrame(frame);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{loadingProgress(100);gameReady()}));
  if(hasSave()){$('newGame').classList.remove('hide');status('Reprendre la patrouille')}else status('Commencer');$('play').disabled=false;
  $('play').onclick=()=>start(false);$('newGame').onclick=()=>start(true);renderQ()}
function start(fresh){beginPlay(fresh||!hasSave());$('title').classList.add('hide');$('hud').classList.remove('hide');if(MOBILE)$('touch').classList.remove('hide');S.state='play';audioInit();
  setTimeout(()=>toast(MOBILE?'Joystick à gauche, glisse à droite pour tourner la caméra, bouton bleu pour arroser.':'ZQSD pour bouger, glisser la souris pour la caméra, clic gauche maintenu pour arroser, E pour agir.'),1200)}
window.__TS=S;S.ENV=ENV;boot();
