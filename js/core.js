// Noyau : outils mathématiques, bruit, état partagé, qualité graphique, bus d'événements.
import * as THREE from 'three';
import {sget,sset} from './platform.js';
export {THREE};

// type d'appareil donné par la plateforme (Bridge) ; sinon détection du navigateur
const DT=(()=>{try{return window.bridge&&window.bridge.device?window.bridge.device.type:null}catch(e){return null}})();
export const MOBILE = DT ? (DT==='mobile'||DT==='tablet') : (matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window));

export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const rnd = mulberry32(4242);            // aléatoire déterministe (monde)
export const R = (a,b)=>a+rnd()*(b-a);
export const RR = (a,b)=>a+Math.random()*(b-a); // aléatoire de jeu
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
export const smooth=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)};
export const angDiff=(a,b)=>{let d=b-a;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;return d};
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function hash2(x,z){const h=Math.sin(x*127.1+z*311.7)*43758.5453;return h-Math.floor(h)}
export function vnoise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz);const a=hash2(ix,iz),b=hash2(ix+1,iz),c=hash2(ix,iz+1),d=hash2(ix+1,iz+1);return a+(b-a)*ux+(c-a)*uz+(a-b-c+d)*ux*uz}
export function fbm(x,z,o=4){let s=0,a=1,f=1,n=0;for(let i=0;i<o;i++){s+=vnoise(x*f,z*f)*a;n+=a;a*=.5;f*=2.03}return s/n}
export function ridge(x,z){let s=0,a=1,f=1,n=0;for(let i=0;i<2;i++){s+=(1-Math.abs(vnoise(x*f,z*f)*2-1))*a;n+=a;a*=.5;f*=2.1}return s/n}

// Presets qualité : high (PC élevé), medium (PC moyen), mobile (téléphone)
export const QUALITY_PRESETS={
  high:  {label:'Élevé', pr:1.5,  shadow:true, map:2048,shadowDist:34,trees:1,  grass:1,  fur:6,far:340,res:220,maxTex:1024,particles:220,tracks:60,weatherFx:true, water:'high',ferns:1,  fogCards:24},
  medium:{label:'Moyen', pr:1.25,shadow:true, map:1024,shadowDist:28,trees:.75,grass:.65,fur:4,far:280,res:170,maxTex:1024,particles:140,tracks:36,weatherFx:true, water:'medium',ferns:.6,fogCards:14},
  mobile:{label:'Mobile',pr:1,   shadow:false,map:512, shadowDist:22,trees:.45,grass:.3, fur:2,far:210,res:120,maxTex:512, particles:80, tracks:18,weatherFx:false,water:'low',ferns:.3, fogCards:6},
};
export const QUALITY=QUALITY_PRESETS;
const OLD={bas:'mobile',moyen:'medium',eleve:'high'};
// détection prudente : « Élevé » seulement sur une vraie carte graphique dédiée, sinon « Moyen »
export function detectQuality(){if(MOBILE)return'mobile';const mem=navigator.deviceMemory||4,cores=navigator.hardwareConcurrency||4;if(mem<=4||cores<=4)return'mobile';
  let gpu='';try{const g=document.createElement('canvas').getContext('webgl'),x=g&&g.getExtension('WEBGL_debug_renderer_info');gpu=x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'';const l=g&&g.getExtension('WEBGL_lose_context');l&&l.loseContext()}catch(e){}
  return /nvidia|geforce|radeon rx|rtx|gtx|apple m[2-9]/i.test(gpu)&&mem>=8?'high':'medium'}

// État partagé entre tous les modules
export const S={
  scene:null,camera:null,renderer:null,
  time:0,state:'loading',qName:'moyen',Q:null,
  P:null,           // le loup du joueur
  animals:[],dogs:[],farmers:[],rivals:[],pack:[],
  threat:{ferme:0,paturages:0,elevage:0},
  alarm:{ferme:0,paturages:0,elevage:0},lastSeen:{},
  ui:{},input:null,
};
export function loadQuality(){let q=sget('ts_quality');if(OLD[q])q=OLD[q];if(!QUALITY_PRESETS[q])q=detectQuality();S.qName=q;S.Q=QUALITY_PRESETS[q]}
export function saveQuality(q){sset('ts_quality',q)}

// Bus d'événements (missions, défis, sons…)
const subs={};
export const on=(e,f)=>(subs[e]||(subs[e]=[])).push(f);
export const emit=(e,d)=>(subs[e]||[]).forEach(f=>f(d));
export const toast=(t,c='')=>emit('toast',{t,c});
