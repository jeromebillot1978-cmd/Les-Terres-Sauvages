// Personnages : vétérinaire, mécanicien, marchande et collègue au poste ; fermiers qui reviennent dans les fermes rénovées ;
// randonneurs sur les chemins. Déplacements, animations, dialogues, échanges et missions.
import {THREE,S,toast,clamp,damp,angDiff,V,RR} from './core.js';
import {H,SITES,pushOut,WR,ENV,nightAmt} from './world.js';
import {SND} from './fx.js';
import {buildRanger,animRanger} from './ranger.js';
import {FARMS,farmDone} from './farms.js';

const $=id=>document.getElementById(id);
export const NPCS=[];export const GEAR={lance:0,tank:0};
const pick=a=>a[Math.floor(Math.random()*a.length)];
function spawn(kind,name,look,x,z,route,lines,opts={}){const v=buildRanger({tank:false,...look});const y=H(x,z);v.root.position.set(x,y,z);S.scene.add(v.root);
  const n={kind,name,v,pos:V(x,y,z),yaw:RR(0,6.28),route:route||[[x,z]],i:0,wait:RR(1,4),spd:0,lines,...opts};NPCS.push(n);return n}
const st=()=>SITES.station;
export function npcInit(){const s=st();
  spawn('vet','Docteure Lise',{shirt:'#e8e8e4',vest:'#d8dde0',pants:'#3a4a5a',hat:'none',hair:'#6a3a1a'},s.x+6,s.z+5,[[s.x+6,s.z+5],[s.x+9,s.z+2]],
    ['Les animaux de la vallée comptent sur toi. Si tu en trouves un blessé ou malade, une trousse suffit pour le soigner.','Un animal piégé ? Approche-toi doucement et libère-le.','Les petits restent toujours près de leur mère : ne les sépare pas.']);
  spawn('meca','Marco le mécanicien',{shirt:'#2f4a7a',vest:'#2a3f6a',pants:'#2a3f6a',hat:'none',hair:'#2a2420'},s.x-9,s.z+6,[[s.x-9,s.z+6],[s.x-6,s.z+9]],
    ['Le quad, c’est mon bébé. S’il tombe en panne, appelle-moi.','Avec un peu de bois et de pierres, je peux améliorer ton matériel contre le feu.']);
  spawn('marchand','Odile la marchande',{shirt:'#6a3a6a',vest:'#8a5a2a',pants:'#3a2a2a',hat:'#7a5a3a',hair:'#9a9a9a'},s.x+2,s.z+12,[[s.x+2,s.z+12],[s.x-2,s.z+13]],
    ['Je fais des échanges, rien de plus honnête qu’un bon troc !','Les baies se vendent bien en ce moment.']);
  const T=SITES.towers;
  spawn('garde','Paul, garde forestier',{shirt:'#4a5a2a'},T[0].x+3,T[0].z+3,[[T[0].x+3,T[0].z+3],[s.x+3,s.z-8],[T[1].x+3,T[1].z+3],[s.x+3,s.z-8]],[],{walker:1});
  // randonneurs : ils suivent les chemins de la vallée
  const loops=[[[s.x,s.z],[SITES.den.x,SITES.den.z],[T[0].x,T[0].z],[s.x,s.z]],[[SITES.pastB.x,SITES.pastB.z],[T[2].x,T[2].z],[SITES.pastA.x,SITES.pastA.z],[SITES.fold.x,SITES.fold.z]],[[SITES.farm.x-30,SITES.farm.z],[SITES.pond.x,SITES.pond.z+12],[T[1].x,T[1].z]]];
  const looks=[{shirt:'#d85a2a',vest:'#2a4a6a',hat:'none',hair:'#c8a060'},{shirt:'#2a8a8a',vest:'#3a3a3a',hat:'#d8c8a0'},{shirt:'#c83a5a',vest:'#5a5a2a',hat:'none',hair:'#1a1a1a'}];
  loops.forEach((r,i)=>spawn('rando',['Léa','Tom','Inès'][i]+', randonneu'+(i===1?'r':'se'),looks[i],r[0][0],r[0][1],r,['Quelle vue depuis les tours de guet !','J’ai croisé des cerfs ce matin près des pâturages.','Merci de garder les chemins propres, ça change tout.','On dit qu’un trésor dort près de la mare…'],{walker:1}));
  S.npcs=NPCS}
// un fermier revient dans chaque ferme rénovée
function farmers(){for(const f of FARMS)if(farmDone(f)&&!NPCS.some(n=>n.farm===f)){const x=f.site.x+6,z=f.site.z+6;const r=f.tasks.map(t=>[t.x+1.5,t.z+1.5]);
  spawn('fermier',['Jules','Martine','Yves','Rose','Gaston'][FARMS.indexOf(f)]+' ('+f.name.toLowerCase()+')',{shirt:pick(['#8a2a2a','#3a5a8a','#6a6a2a']),vest:'#5a4a3a',pants:'#3a4a6a',hat:'#d8c08a'},x,z,r,
    [`Grâce à toi, ${f.name.toLowerCase()} revit ! Je suis revenu m’en occuper.`,'Si une de mes bêtes s’égare, je compte sur toi.','Tiens, des provisions chaque matin, c’est la moindre des choses.'],{farm:f});if(S.loaded)toast(`Un fermier est revenu à ${f.name.toLowerCase()} !`,'gold')}}
export function npcTick(dt){farmers();const P=S.P;
  for(const n of NPCS){const d=Math.hypot(P.pos.x-n.pos.x,P.pos.z-n.pos.z);n.v.root.visible=d<160&&!n.hidden;if(d>160&&!n.follow)continue;
    let tgt=0;
    if(n.follow){const dx=P.pos.x-n.pos.x,dz=P.pos.z-n.pos.z,dd=Math.hypot(dx,dz);n.yaw+=angDiff(n.yaw,Math.atan2(dx,dz))*Math.min(1,dt*5);tgt=dd>2.5?Math.min(6.5,dd):0;n.onFollow&&n.onFollow(n)}
    else if(n.lost){tgt=0;n.yaw+=dt*.3}
    else if(d<3.5&&!n.walker){n.yaw+=angDiff(n.yaw,Math.atan2(P.pos.x-n.pos.x,P.pos.z-n.pos.z))*Math.min(1,dt*4)}
    else if(n.wait>0){n.wait-=dt;if(d<4)n.yaw+=angDiff(n.yaw,Math.atan2(P.pos.x-n.pos.x,P.pos.z-n.pos.z))*Math.min(1,dt*3)}
    else{const p=n.route[n.i],dx=p[0]-n.pos.x,dz=p[1]-n.pos.z,dd=Math.hypot(dx,dz);if(dd<1.2){n.i=(n.i+1)%n.route.length;n.wait=n.walker?RR(2,6):RR(4,10)}else{n.yaw+=angDiff(n.yaw,Math.atan2(dx,dz))*Math.min(1,dt*3);tgt=n.walker?1.4:1.1}}
    if(n.walker&&d<3&&!n.follow)tgt=0;
    n.spd=damp(n.spd,tgt,5,dt);n.pos.x+=Math.sin(n.yaw)*n.spd*dt;n.pos.z+=Math.cos(n.yaw)*n.spd*dt;pushOut(n.pos,.35);n.pos.y=damp(n.pos.y,H(n.pos.x,n.pos.z),20,dt);
    n.v.root.position.copy(n.pos);n.v.root.rotation.y=n.yaw;animRanger(n.v,dt,n.spd,{crouch:n.lost&&!n.follow,look:0})}}

/* ---------- dialogues ---------- */
let cur=null;
export function npcContext(P){for(const n of NPCS){if(n.hidden)continue;if(Math.hypot(P.pos.x-n.pos.x,P.pos.z-n.pos.z)<2.6){if(n.follow)return null;return{k:'talk',n,l:`Parler à ${n.name} (E)`}}}return null}
const has=c=>Object.entries(c).every(([k,v])=>(S.SV.inv[k]||0)>=v);
const pay=c=>{for(const[k,v]of Object.entries(c))S.SV.inv[k]-=v};
const NM={bois:'bois',pierre:'pierres',baie:'baies',trousse:'trousse',laine:'laine',cristal:'cristal',pepite:'pépite'};
const ct=c=>Object.entries(c).map(([k,v])=>`${v} ${NM[k]||k}`).join(' + ');
function options(n){const o=[],I=S.SV.inv;
  if(n.kind==='vet'){const need=3-(I.trousse||0);o.push({l:need>0?`Prendre ${need} trousse${need>1?'s':''} vétérinaire${need>1?'s':''}`:'Tes trousses sont pleines (3)',ok:need>0,f(){I.trousse=3;toast('Tu as 3 trousses vétérinaires.','gold');SND.pick()}})}
  if(n.kind==='meca'){o.push({l:'Faire venir le quad ici',ok:!S.P.quad,f(){S.bringQuad&&S.bringQuad()}});
    if(S.QD&&S.QD.broken)o.push({l:'Réparer le quad en panne (gratuit)',ok:true,f(){S.QD.broken=false;toast('Marco a réparé le quad.','gold');S.onEvent&&S.onEvent('quadfix')}});
    const Q=S.QD;if(Q){o.push({l:`Réviser le quad (usure ${Math.round(Q.wear)} %) et faire le plein — gratuit`,ok:Q.wear>1||Q.fuel<99,f(){Q.wear=0;Q.fuel=100;toast('Quad révisé et plein fait.','gold')}});
      const U=Q.up,UP=[['moteur',U.moteur>=2?null:U.moteur?{bois:25,pierre:20,pepite:1}:{bois:15,pierre:10},`Moteur niveau ${U.moteur+1} (+10 % de vitesse)`],['pneus',U.pneus?null:{laine:3,pierre:8},'Pneus tout-terrain (neige, boue, eau)'],['phares',U.phares?null:{cristal:1,pierre:6},'Phares (rouler la nuit)'],['coffre',U.coffre?null:{bois:12},'Coffre de rangement (+30 de capacité)'],['remorque',U.remorque?null:{bois:20,pierre:6},'Remorque (missions de transport)']];
      for(const[k,c,l]of UP)if(c)o.push({l:`${l} — ${ct(c)}`,ok:has(c),f(){pay(c);U[k]++;S.drawUpgrades&&S.drawUpgrades();toast(`Quad amélioré : ${l.split(' (')[0]} !`,'gold');SND.chime();S.onQuadUp&&S.onQuadUp(k)}})}
    const L={bois:10,pierre:8},Tk={bois:15,pierre:10};
    o.push({l:GEAR.lance?'Lance améliorée : déjà installée':`Lance améliorée (+25 % d’efficacité) — ${ct(L)}`,ok:!GEAR.lance&&has(L),f(){pay(L);GEAR.lance=1;S.applyGrade&&S.applyGrade();toast('Lance améliorée installée !','gold');SND.chime()}});
    o.push({l:GEAR.tank?'Réservoir renforcé : déjà installé':`Réservoir renforcé (+50 L) — ${ct(Tk)}`,ok:!GEAR.tank&&has(Tk),f(){pay(Tk);GEAR.tank=1;S.applyGrade&&S.applyGrade();S.P.water=S.P.waterMax;toast('Réservoir renforcé installé !','gold');SND.chime()}})}
  if(n.kind==='marchand'){const T=[[{cristal:1},{trousse:2,baie:4}],[{pepite:1},{laine:3,pierre:6}],[{baie:6},{trousse:1}],[{bois:8},{pierre:4}],[{pierre:6},{bois:8}],[{bois:5,pierre:3},{baie:5}]];
    o.push({l:'Semences au hasard — 4 baies contre 3 semences',ok:has({baie:4}),f(){pay({baie:4});const k=['g_ble','g_carotte','g_patate','g_mais','g_tomate'][Math.floor(Math.random()*5)];I[k]=(I[k]||0)+3;toast(`+3 ${S.itemName(k).toLowerCase()}`,'gold');SND.pick()}});
    if(!(S.SV.recipes||[]).includes('tarte'))o.push({l:'Acheter la recette de la tarte aux baies — 8 baies',ok:has({baie:8}),f(){pay({baie:8});S.learn('tarte')}});
    for(const[a,b]of T)o.push({l:`Échanger ${ct(a)} contre ${ct(b)}`,ok:has(a),f(){pay(a);for(const[k,v]of Object.entries(b))I[k]=(I[k]||0)+v;toast('Échange conclu.','gold');SND.pick()}})}
  if(n.kind==='garde'){o.push({l:'Des nouvelles de la vallée ?',ok:true,f(){say(n,S.gardeTip?S.gardeTip():'Tout est calme.');return true}})}
  if(n.kind==='fermier'&&!(S.SV.recipes||[]).includes('ragout'))o.push({l:'Tu connais une bonne recette ?',ok:true,f(){S.learn('ragout');say(n,'Mon ragoût ! Des pommes de terre, des carottes et un peu de lait, rien de tel pour se réchauffer.');return true}});
  if(n.kind==='fermier'){o.push({l:'Une de tes bêtes s’est égarée ?',ok:true,f(){if(S.onEvent&&S.onEvent('lostRequest',n))say(n,'Oui ! Elle s’est sauvée, tu peux la ramener ? (marqueur doré sur la carte)');else say(n,'Non, tout le monde est là aujourd’hui, merci !');return true}})}
  if(n.lost&&!n.follow)o.unshift({l:'Je vous raccompagne au poste',ok:true,f(){n.follow=true;n.lost=false;toast(`${n.name} te suit. Ramène-le au poste de garde.`,'gold')}});
  return o}
function say(n,text){$('tName').textContent=n.name;$('tLine').textContent=text;const box=$('tOpts');box.innerHTML='';const opts=options(n);
  for(const o of opts){const b=document.createElement('button');b.textContent=o.l;b.disabled=!o.ok;b.onclick=()=>{const keep=o.f();if(!keep)closeTalk();else{}};box.appendChild(b)}
  const c=document.createElement('button');c.textContent='Au revoir';c.className='bye';c.onclick=closeTalk;box.appendChild(c)}
export function talk(n){if(S.state!=='play')return;cur=n;S.state='talk';$('talk').classList.remove('hide');SND.beep(520);say(n,n.lost?'Oh merci ! Je suis perdu depuis des heures, je ne retrouve plus le chemin…':pick(n.lines.length?n.lines:['Bonjour !']))}
export function closeTalk(){$('talk').classList.add('hide');if(S.state==='talk')S.state='play';cur=null}

/* ---------- randonneur perdu (événement) ---------- */
export function lostHiker(){const P=S.P;for(let t=0;t<60;t++){const a=Math.random()*6.28,r=RR(90,170),x=P.pos.x+Math.cos(a)*r,z=P.pos.z+Math.sin(a)*r;if(Math.hypot(x,z)>WR-20||Math.hypot(x-SITES.station.x,z-SITES.station.z)<60)continue;
  const n=spawn('perdu','Hugo, randonneur égaré',{shirt:'#e0a020',vest:'#3a3a5a',hat:'none',hair:'#5a3a1a'},x,z,[[x,z]],[],{lost:true});
  n.onFollow=m=>{if(Math.hypot(m.pos.x-SITES.station.x,m.pos.z-SITES.station.z)<14){m.follow=false;m.hidden=true;m.v.root.visible=false;NPCS.splice(NPCS.indexOf(m),1);S.scene.remove(m.v.root);S.onEvent&&S.onEvent('hikerSaved')}};return n}return null}
export function moreHikers(k){const s=SITES.station,T=SITES.towers;for(let i=0;i<k;i++){const r=[[SITES.farm.x-20,SITES.farm.z+30],[SITES.pastA.x,SITES.pastA.z-30],[T[2].x,T[2].z],[SITES.pond.x,SITES.pond.z+14]];
  spawn('rando',['Chloé','Malik','Sam','Nora'][(NPCS.length+i)%4]+', promeneu'+(i%2?'r':'se'),{shirt:['#e0702a','#3a8ac8','#a83ac8'][i%3],vest:'#3a3a3a',hat:'none',hair:'#6a4a2a'},r[0][0],r[0][1],r,['La vallée est de plus en plus belle !','On a vu une harde de cerfs près des pâturages.','Merci pour tout ce travail, les gardes !'],{walker:1})}}
export function npcMap(g,edge){for(const n of NPCS){if(n.hidden)continue;const[x,y]=edge(n.pos.x,n.pos.z);g.fillStyle=n.lost||n.follow?'#ff4a3a':'#9ad0ff';g.beginPath();g.arc(x,y,n.lost?5:3,0,7);g.fill()}}
export function npcSave(){return{gear:GEAR}}
export function npcLoad(d){if(d&&d.gear)Object.assign(GEAR,d.gear)}
