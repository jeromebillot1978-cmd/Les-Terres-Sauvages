// Pêche à la mare : lancer, attendre une touche, ferrer, puis remonter le poisson en gérant la tension de la ligne.
import {THREE,S,toast,clamp,V,RR} from './core.js';
import {H,SITES,ENV,nightAmt,addRipple} from './world.js';
import {SND} from './fx.js';
import {stat} from './progress.js';
import {ITEMS,give} from './craft.js';

const $=id=>document.getElementById(id);
const SPECIES=[['perche',40,'commun'],['gardon',35,'commun'],['truite',14,'peu commun'],['carpe',8,'peu commun'],['brochet',3,'rare'],['carpeor',.6,'légendaire']];
export const FI={caught:{},st:null};
let bob=null,line=null;
function spots(){return[{x:SITES.pond.x,z:SITES.pond.z,r:SITES.pond.r},...(S.fishSpots||[])]}
function nearWater(P){for(const p of spots()){const d=Math.hypot(P.pos.x-p.x,P.pos.z-p.z);if(d>p.r-1.5&&d<p.r+3)return p}return null}
export function fishContext(P){if(FI.st)return{k:'fishing',l:FI.st.phase==='bite'?'TOUCHE ! Ferre (E) !':FI.st.phase==='reel'?'Maintiens E (ou Action) pour remonter, relâche si la ligne se tend':'Attends une touche… (E pour relever la ligne)'};
  if(!S.SV.eq.canne||P.quad||P.tower)return null;if(nearWater(P))return{k:'cast',l:'Lancer la ligne (E)'};return null}
function pickFish(sp){const n=nightAmt(),rain=ENV.rain>.3,cas=sp&&sp.trout;let tot=0;const w=SPECIES.map(([k,p])=>{let x=p;if(k==='brochet'&&n>.5)x*=2.5;if(k==='truite'&&rain)x*=1.8;if(k==='truite'&&cas)x*=4;if((k==='perche'||k==='carpe')&&cas)x*=.5;if(k==='carpeor'&&n>.5&&rain)x*=3;tot+=x;return[k,x]});let r=Math.random()*tot;for(const[k,x]of w){r-=x;if(r<=0)return k}return'perche'}
export function fishUse(c){const P=S.P;
  if(c.k==='cast'){const p=nearWater(P),dx=p.x-P.pos.x,dz=p.z-P.pos.z,d=Math.hypot(dx,dz),tx=P.pos.x+dx/d*Math.min(5,d),tz=P.pos.z+dz/d*Math.min(5,d);P.yaw=Math.atan2(dx,dz);
    if(!bob){bob=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),new THREE.MeshStandardMaterial({color:0xe03a2a,emissive:0x400000}));S.scene.add(bob);line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(),V()]),new THREE.LineBasicMaterial({color:0xdddddd}));S.scene.add(line)}
    bob.visible=line.visible=true;FI.st={phase:'wait',spot:p,t:RR(3,9)*(ENV.rain>.3?.7:1),x:tx,z:tz,y:(p.y??H(p.x,p.z))+.12,fish:null,prog:0,ten:0};addRipple(tx,tz,1);SND.beep(400);return true}
  if(c.k==='fishing'){const st=FI.st;if(st.phase==='bite'){st.phase='reel';st.fish=pickFish(st.spot);st.hard=st.fish==='brochet'||st.fish==='carpeor'?1.6:st.fish==='carpe'||st.fish==='truite'?1.25:1;st.t=0;SND.beep(1200);$('reel').classList.remove('hide')}
    else if(st.phase==='wait'){stop('Tu relèves ta ligne.')}return true}return false}
function stop(msg){FI.st=null;if(bob){bob.visible=line.visible=false}$('reel').classList.add('hide');if(msg)toast(msg)}
export function fishTick(dt,held){const st=FI.st;if(!st)return;const P=S.P;if(!nearWater(P)||P.quad){stop('La ligne a été relevée.');return}
  const rod=V(P.pos.x+Math.sin(P.yaw)*.6,P.pos.y+1.6,P.pos.z+Math.cos(P.yaw)*.6);let by=st.y;
  if(st.phase==='wait'){st.t-=dt;by+=Math.sin(S.time*2)*.02;if(st.t<=0){st.phase='bite';st.t=1.3;addRipple(st.x,st.z,1.5);SND.beep(1500)}}
  else if(st.phase==='bite'){st.t-=dt;by-=.12+Math.sin(S.time*30)*.05;if(st.t<=0){st.phase='wait';st.t=RR(4,9);toast('Raté… le poisson a filé.')}}
  else if(st.phase==='reel'){st.t+=dt;const pull=(Math.sin(st.t*2.3)*.5+.6)*st.hard;
    if(held){st.prog+=dt*.22/st.hard;st.ten+=dt*(.45*pull)}else{st.ten=Math.max(0,st.ten-dt*.7);st.prog=Math.max(0,st.prog-dt*.03)}
    by-=.06+Math.sin(S.time*18)*.04;if(Math.random()<dt*4)addRipple(st.x,st.z,.6);
    $('reelP').style.width=Math.round(st.prog*100)+'%';$('reelT').style.width=Math.round(clamp(st.ten,0,1)*100)+'%';$('reelT').style.background=st.ten>.75?'#ff4a3a':'#f2c230';
    if(st.ten>=1){stop('La ligne a cassé ! Relâche quand elle se tend.');SND.hurt();return}
    if(st.prog>=1){const k=st.fish,sp=SPECIES.find(s=>s[0]===k);give(k,1);FI.caught[k]=(FI.caught[k]||0)+1;stat('fish');const first=FI.caught[k]===1;stop();SND.chime();
      toast(`${first?'Nouvelle prise : ':''}${ITEMS[k].replace(/s$/,'')} (${sp[2]}) !`,'gold');if(first)S.addXp(k==='carpeor'?150:k==='brochet'?60:20,`Carnet de pêche : ${ITEMS[k].replace(/s$/,'')}`);return}}
  bob.position.set(st.x,by,st.z);const pos=line.geometry.attributes.position;pos.setXYZ(0,rod.x,rod.y,rod.z);pos.setXYZ(1,st.x,by,st.z);pos.needsUpdate=true}
export const fishList=()=>SPECIES.map(([k,,r])=>({name:ITEMS[k].replace(/s$/,''),rare:r,n:FI.caught[k]||0}));
export function fishSave(){return{caught:FI.caught}}
export function fishLoad(d){if(d)FI.caught=d.caught||{}}
