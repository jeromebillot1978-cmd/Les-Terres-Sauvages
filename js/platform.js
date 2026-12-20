// Intégration Playgama Bridge : initialisation, langue, sauvegarde (stockage de la plateforme), son et pause, publicité, signal de fin de chargement.
const B=()=>window.bridge;
export const PF={ok:false,lang:'en',store:{},audio:true,paused:false};
const KEYS=['ts_save1','ts_quality'];
export async function platformInit(){const b=B();if(!b)return;
  try{await b.initialize();PF.ok=true}catch(e){console.warn('Bridge',e)}
  try{const l=String(b.platform.language||'en').toLowerCase();PF.lang=l.startsWith('fr')?'fr':'en'}catch(e){}
  try{const d=await b.storage.get(KEYS);KEYS.forEach((k,i)=>{if(d&&d[i]!=null)PF.store[k]=typeof d[i]==='string'?d[i]:JSON.stringify(d[i])})}catch(e){}
  try{PF.audio=b.platform.isAudioEnabled!==false}catch(e){}
  try{if(b.advertisement.interstitialState==='opened')PF.paused=true}catch(e){}}
// lecture / écriture : uniquement via le stockage de la plateforme (jamais localStorage)
export const sget=k=>PF.store[k]??null;
export function sset(k,v){PF.store[k]=v;try{if(PF.ok)B().storage.set([k],[v]).catch(()=>{})}catch(e){}}
export function sdel(k){delete PF.store[k];try{if(PF.ok)B().storage.delete([k]).catch(()=>{})}catch(e){}}
export function loadingProgress(p){try{if(PF.ok)B().setGameLoadingProgress(Math.round(p))}catch(e){}}
export function gameReady(){try{if(PF.ok)B().platform.sendMessage('game_ready')}catch(e){}}
export function showAd(placement){try{if(PF.ok&&B().advertisement.isInterstitialSupported)B().advertisement.showInterstitial(placement)}catch(e){}}
export function onPlatform(onPause,onAudio){const b=B();if(!PF.ok)return;try{b.platform.on(b.EVENT_NAME.PAUSE_STATE_CHANGED,p=>{PF.paused=!!p;onPause(PF.paused)})}catch(e){}
  try{b.platform.on(b.EVENT_NAME.AUDIO_STATE_CHANGED,a=>{PF.audio=!!a;onAudio(PF.audio)})}catch(e){}}
export function deviceType(){try{return PF.ok?B().device.type:null}catch(e){return null}}
