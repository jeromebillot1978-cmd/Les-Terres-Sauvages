// Objets, capacité d'inventaire, fabrication d'équipements, cuisine et repas, effets des équipements (jumelles, appareil photo, lampe).
import {THREE,S,toast,clamp,V} from './core.js';
import {ENV,nightAmt} from './world.js';
import {SND} from './fx.js';
import {stat} from './progress.js';

const $=id=>document.getElementById(id);
export const ITEMS={bois:'Bois',pierre:'Pierres',baie:'Baies',trousse:'Trousses vétérinaires',laine:'Laine',oeuf:'Œufs',lait:'Lait',
  ble:'Blé',carotte:'Carottes',patate:'Pommes de terre',mais:'Maïs',tomate:'Tomates',
  g_ble:'Graines de blé',g_carotte:'Graines de carottes',g_patate:'Plants de pommes de terre',g_mais:'Graines de maïs',g_tomate:'Graines de tomates',
  cristal:'Cristaux bleus',pepite:'Pépites d’or',plant:'Plants d’arbres',
  perche:'Perches',gardon:'Gardons',truite:'Truites',carpe:'Carpes',brochet:'Brochets',carpeor:'Carpe dorée',
  pain:'Pain',soupe:'Soupe',omelette:'Omelette',grille:'Poisson grillé',ragout:'Ragoût',tarte:'Tarte aux baies'};
export const FISH=['perche','gardon','truite','carpe','brochet','carpeor'];
const MATS=['bois','pierre','baie'];
export function cap(){const SV=S.SV;return 30+(SV.eq.sac?50:0)+((SV.base||0)>=2?50:0)+(S.QD&&S.QD.up.coffre?30:0)}
// ajoute en respectant la capacité pour les matériaux ; renvoie la quantité réellement ajoutée
export function give(k,n){const I=S.SV.inv;if(MATS.includes(k)){const room=Math.max(0,cap()-(I[k]||0));n=Math.min(n,room)}I[k]=(I[k]||0)+n;return n}
const fmt=c=>Object.entries(c).map(([k,v])=>`${v} ${(ITEMS[k]||k).toLowerCase()}`).join(', ');
const has=c=>Object.entries(c).every(([k,v])=>(S.SV.inv[k]||0)>=v);
const pay=c=>{for(const[k,v]of Object.entries(c))S.SV.inv[k]-=v};

/* ---------- équipements ---------- */
export const EQUIP=[
  {k:'hache',name:'Hache',cost:{bois:6,pierre:4},grade:0,desc:'Double le bois récolté, dégage les arbres tombés plus vite.'},
  {k:'canne',name:'Canne à pêche',cost:{bois:5,laine:1},grade:0,desc:'Permet de pêcher au bord de la mare (E au bord de l’eau).',alt:{bois:8}},
  {k:'gourde',name:'Gourde',cost:{bois:2,pierre:2},grade:0,desc:'L’endurance remonte 40 % plus vite.'},
  {k:'tente',name:'Tente de campement',cost:{laine:6,bois:6},grade:1,desc:'Un campement temporaire où tu veux (menu B) : abri chaud, repos, sauvegarde.'},
  {k:'pioche',name:'Pioche',cost:{bois:6,pierre:8},grade:1,desc:'Double les pierres récoltées.'},
  {k:'sac',name:'Sac à dos',cost:{laine:4,bois:4},grade:1,desc:'+50 de capacité pour le bois, les pierres et les baies.',workshop:1},
  {k:'lampe',name:'Lampe torche',cost:{bois:3,pierre:3,laine:1},grade:1,desc:'Éclaire devant toi la nuit (touche L ou bouton Lampe).',workshop:1},
  {k:'jumelles',name:'Jumelles',cost:{pierre:10,bois:4},grade:2,desc:'Zoom (touche V ou bouton) : observe la faune et repère les fumées de loin.',workshop:1},
  {k:'appareil',name:'Appareil photo',cost:{pierre:12,bois:6,lait:1},grade:2,desc:'Photographie les animaux (touche X ou bouton) : XP pour chaque espèce.',workshop:1},
];
const KITR={baie:3,bois:1},PLANTR={baie:2,bois:1};
/* ---------- cuisine ---------- */
export const RECIPES=[
  {k:'pain',cost:{ble:3},food:45,start:1},
  {k:'omelette',cost:{oeuf:2},food:35,buff:['endu',120],start:1},
  {k:'grille',cost:{fish:1},food:40,start:1},
  {k:'soupe',cost:{carotte:1,patate:1,tomate:1},food:50,heat:40,start:1},
  {k:'ragout',cost:{patate:1,carotte:1,lait:1},food:70,heat:60,buff:['chaud',240]},
  {k:'tarte',cost:{baie:5,ble:2,oeuf:1,lait:1},food:60,buff:['xp',300]},
];
const BUFFN={endu:'Endurance infatigable',chaud:'Bien au chaud',xp:'Inspiré (+20 % d’XP)'};
export function learn(k){const SV=S.SV;if(SV.recipes.includes(k))return false;SV.recipes.push(k);toast(`Nouvelle recette apprise : ${ITEMS[k]} !`,'gold');SND.chime();return true}
function fishCount(){return FISH.reduce((a,f)=>a+(S.SV.inv[f]||0),0)}
function payFish(){for(const f of FISH)if(S.SV.inv[f]>0&&f!=='carpeor'){S.SV.inv[f]--;return true}if(S.SV.inv.carpeor>0){S.SV.inv.carpeor--;return true}return false}
const rHas=r=>Object.entries(r.cost).every(([k,v])=>k==='fish'?fishCount()>=v:(S.SV.inv[k]||0)>=v);
export const canCook=()=>{const P=S.P,SV=S.SV;if((SV.base||0)>=2&&SV.cabin&&Math.hypot(P.pos.x-SV.cabin.x,P.pos.z-SV.cabin.z)<8)return true;return SV.camps.some(c=>c.fuel>0&&Math.hypot(P.pos.x-c.x,P.pos.z-c.z)<5)};
const atWorkshop=()=>{const SV=S.SV,P=S.P;return(SV.base||0)>=3&&SV.cabin&&Math.hypot(P.pos.x-SV.cabin.x,P.pos.z-SV.cabin.z)<12};

/* ---------- fenêtre fabrication / cuisine ---------- */
let tab='fab';
export function openCraft(t){if(S.state!=='play'&&S.state!=='build')return;$('build').classList.add('hide');S.state='craft';if(t)tab=t;renderCraft();$('craft').classList.remove('hide')}
export function closeCraft(){$('craft').classList.add('hide');if(S.state==='craft')S.state='play'}
export function craftTab(t){tab=t;renderCraft()}
function row(title,sub,btn,ok,data){return `<div class="opt"><div><h3>${title}</h3><small>${sub}</small></div><button data-c="${data}" ${ok?'':'disabled'}>${btn}</button></div>`}
function renderCraft(){document.querySelectorAll('#cTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));const SV=S.SV,g=S.grade(),I=SV.inv;let h='';
  if(tab==='fab'){h+=`<p class="jnote">Atelier : ${atWorkshop()?'oui, tu es à ton atelier':'non — certains objets demandent l’atelier de ta base (niveau 3)'} · Capacité : ${cap()} par matériau</p>`;
    for(const e of EQUIP){const own=SV.eq[e.k],lock=g<e.grade,ws=e.workshop&&!atWorkshop(),c=!has(e.cost)&&e.alt&&has(e.alt)?e.alt:e.cost;
      h+=row(`${own?'✓ ':''}${e.name}`,`${e.desc}<br>${own?'Déjà fabriqué.':lock?`Grade requis : ${S.gradeName(e.grade)}.`:ws?'Nécessite l’atelier.':'Coût : '+fmt(c)+(e.alt?` (ou ${fmt(e.alt)})`:'')}`,own?'Possédé':'Fabriquer',!own&&!lock&&!ws&&has(c),'eq:'+e.k)}
    h+=row('Plants d’arbres (×2)',`Pour replanter les zones brûlées. Coût : ${fmt(PLANTR)}. Tu en as ${I.plant||0}.`,'Fabriquer',has(PLANTR),'plant');
    h+=row('Trousse vétérinaire',`Pour soigner un animal. Coût : ${fmt(KITR)}. Tu en as ${I.trousse||0}.`,'Fabriquer',has(KITR),'kit')}
  else if(tab==='cuisine'){const ok=canCook();h+=`<p class="jnote">${ok?'Tu peux cuisiner ici.':'Pour cuisiner : approche-toi d’un feu de camp allumé, ou de ta cabane avec cheminée (niveau 2).'}</p>`;
    for(const r of RECIPES){const known=r.start||SV.recipes.includes(r.k);if(!known){h+=row('??? Recette inconnue','Les fermiers et la marchande connaissent des recettes.','—',false,'x');continue}
      const fx=[`+${r.food} faim`];if(r.heat)fx.push(`+${r.heat} chaleur`);if(r.buff)fx.push(BUFFN[r.buff[0]]);
      h+=row(ITEMS[r.k],`${fx.join(', ')} · Ingrédients : ${Object.entries(r.cost).map(([k,v])=>`${v} ${k==='fish'?'poisson':(ITEMS[k]||k).toLowerCase()}`).join(', ')} · En stock : ${I[r.k]||0}`,'Cuisiner',ok&&rHas(r),'cook:'+r.k)}
    h+='<h3 style="margin-top:10px">Manger</h3>';let any=false;for(const r of RECIPES)if(I[r.k]>0){any=true;h+=row(`${ITEMS[r.k]} (${I[r.k]})`,`+${r.food} faim${r.heat?`, +${r.heat} chaleur`:''}${r.buff?', '+BUFFN[r.buff[0]]:''}`,'Manger',true,'eat:'+r.k)}
    if(I.baie>0){any=true;h+=row(`Baies (${I.baie})`,'+22 faim','Manger',true,'eat:baie')}if(!any)h+='<p class="jnote">Rien à manger pour l’instant.</p>'}
  $('cBody').innerHTML=h}
export function craftClick(d){const SV=S.SV,I=SV.inv;
  if(d.startsWith('eq:')){const e=EQUIP.find(x=>x.k===d.slice(3)),c=!has(e.cost)&&e.alt&&has(e.alt)?e.alt:e.cost;if(!has(c))return;pay(c);SV.eq[e.k]=1;toast(`${e.name} fabriqué${e.k==='hache'||e.k==='sac'||e.k==='appareil'?'':'e'} !`,'gold');SND.chime();stat('craft');S.onCraft&&S.onCraft(e.k)}
  else if(d==='plant'){if(!has(PLANTR))return;pay(PLANTR);I.plant=(I.plant||0)+2;SND.pick();stat('craft')}
  else if(d==='kit'){if(!has(KITR))return;pay(KITR);I.trousse=(I.trousse||0)+1;SND.pick();stat('craft')}
  else if(d.startsWith('cook:')){const r=RECIPES.find(x=>x.k===d.slice(5));if(!rHas(r)||!canCook())return;for(const[k,v]of Object.entries(r.cost)){if(k==='fish'){for(let i=0;i<v;i++)payFish()}else I[k]-=v}I[r.k]=(I[r.k]||0)+1;SND.crackle();stat('cook');toast(`${ITEMS[r.k]} prêt !`)}
  else if(d.startsWith('eat:')){const k=d.slice(4);if(!(I[k]>0))return;I[k]--;if(k==='baie')SV.food=Math.min(100,SV.food+22);else{const r=RECIPES.find(x=>x.k===k);SV.food=Math.min(100,SV.food+r.food);if(r.heat)SV.heat=Math.min(100,SV.heat+r.heat);if(r.buff){SV.buff={k:r.buff[0],t:r.buff[1]};toast(`Bonus : ${BUFFN[r.buff[0]]} (${Math.round(r.buff[1]/60)} min)`,'gold')}}SND.pick()}
  renderCraft()}

/* ---------- jumelles, appareil photo, lampe ---------- */
let lamp=null;
export function toggleLamp(){if(!S.SV.eq.lampe){toast('Fabrique d’abord une lampe torche.','warn');return}S.lampOn=!S.lampOn;SND.beep(S.lampOn?900:500)}
export function toggleBinoc(){if(!S.SV.eq.jumelles){toast('Fabrique d’abord des jumelles.','warn');return}if(S.P.quad)return;S.binoc=!S.binoc;$('binoc').classList.toggle('hide',!S.binoc)}
export function photo(){if(!S.SV.eq.appareil){toast('Fabrique d’abord un appareil photo.','warn');return}const P=S.P,f=S.camFwd(),SV=S.SV;$('shot').classList.remove('hide');setTimeout(()=>$('shot').classList.add('hide'),180);SND.beep(1800);
  const range=S.binoc?90:40;let got=null,best=0;for(const a of S.animals||[]){if(a.hidden)continue;const dx=a.pos.x-P.pos.x,dz=a.pos.z-P.pos.z,d=Math.hypot(dx,dz);if(d>range||d<1)continue;const dot=(dx*f.x+dz*f.z)/d;if(dot>(S.binoc?.985:.9)&&dot>best){best=dot;got=a}}
  if(!got){toast('Aucun animal dans le cadre.');return}stat('photo');if(!SV.photos.includes(got.k)){SV.photos.push(got.k);S.addXp(25,`Photo : ${got.s.name} !`)}else toast(`Belle photo de ${got.s.name.toLowerCase()} !`)}
export function equipTick(dt){const P=S.P,SV=S.SV;
  if(SV.buff){SV.buff.t-=dt;if(SV.buff.t<=0){SV.buff=null;toast('Le bonus du repas est terminé.')}}
  S.xpMult=SV.buff&&SV.buff.k==='xp'?1.2:1;S.staMult=(SV.eq.gourde?1.4:1)*(SV.buff&&SV.buff.k==='endu'?2:1);S.heatBuff=SV.buff&&SV.buff.k==='chaud';
  if(S.binoc&&P.quad){S.binoc=false;$('binoc').classList.add('hide')}
  if(!lamp){lamp=new THREE.SpotLight(0xfff0d0,0,40,.45,.5,1.2);lamp.castShadow=false;S.scene.add(lamp,lamp.target)}
  if(S.lampOn){const f=S.camFwd();lamp.position.set(P.pos.x+f.x*.3,P.pos.y+1.5,P.pos.z+f.z*.3);lamp.target.position.set(P.pos.x+f.x*12,P.pos.y,P.pos.z+f.z*12);lamp.intensity=20+nightAmt()*60}else lamp.intensity=0;
  // boutons tactiles visibles seulement si l'objet est fabriqué
  for(const[k,id]of[['lampe','pLamp'],['jumelles','pBinoc'],['appareil','pPhoto']]){const b=$(id);if(b)b.classList.toggle('hide',!SV.eq[k])}}
export function craftInit(){const SV=S.SV;SV.eq=SV.eq||{};SV.recipes=SV.recipes||[];SV.photos=SV.photos||[]}
