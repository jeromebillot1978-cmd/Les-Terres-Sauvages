// Progression : expérience et grades, réputation de la vallée, missions du jour, journal.
import {S,toast,clamp} from './core.js';
import {ENV} from './world.js';
import {SND} from './fx.js';

const $=id=>document.getElementById(id);
export const GRADES=[[0,'Garde débutant'],[150,'Garde confirmé'],[400,'Protecteur de la forêt'],[850,'Ranger expert'],[1500,'Chef de secteur'],[2500,'Gardien des Terres Sauvages']];
// chaque grade débloque un avantage réel, appliqué par applyGrade()
export const UNLOCKS=['Missions du jour (2 par jour)','3e mission du jour','Citerne agrandie : 150 L au lieu de 100','Lance puissante : les feux s’éteignent 35 % plus vite','Moteur du quad gonflé : +15 % de vitesse','Provisions des fermes doublées chaque matin'];
export const STAGES=[[0,'Vallée abandonnée','Fermes dégradées, secteurs pollués, peu d’activité humaine.'],[21,'Premier renouveau','Les premières installations sont restaurées, la vallée se réveille.'],[41,'Vallée en reconstruction','Les fermes reprennent, la nature se répare.'],[61,'Vallée protégée','Les écosystèmes se rétablissent, les feux sont maîtrisés.'],[81,'Terres Sauvages restaurées','Vallée vivante, fermes actives, nature préservée.']];
export const PR={stats:{},daily:null,dailyDone:0,lastDay:null};
let G=null;
export function gradeOf(xp){let i=0;for(let k=0;k<GRADES.length;k++)if(xp>=GRADES[k][0])i=k;return i}
export function applyGrade(){const g=gradeOf(G.rep),P=S.P,gr=S.gear||{};P.waterMax=(g>=2?150:100)+(gr.tank?50:0);S.nozzle=(g>=3?1.35:1)*(gr.lance?1.25:1);S.quadBoost=g>=4?1.15:1;S.farmMult=g>=5?2:1}
export function addXp(n,why){if(n>0)n=Math.round(n*(S.xpMult||1));const g0=gradeOf(G.rep);G.rep=Math.max(0,G.rep+n);if(n>0&&why)toast(`${why} +${n} XP`,'gold');const g1=gradeOf(G.rep);
  if(g1>g0){toast(`Promotion : ${GRADES[g1][1]} ! Débloqué : ${UNLOCKS[g1]}.`,'gold');SND.chime();applyGrade();if(g1>=2&&S.P.water>=99)S.P.water=S.P.waterMax}}
// compteurs d'activité utilisés par les missions du jour
export function stat(k,n=1){PR.stats[k]=(PR.stats[k]||0)+n}

/* ---------- réputation de la vallée ---------- */
export function valley(){const d=S.vdata();const parts=[
  ['Déchets ramassés',25,d.litter],['Fermes rénovées',25,d.farms],['Forêt protégée',20,clamp(d.forest-d.fires*.15,0,1)],['Faune observée et secourue',10,d.species],['Missions de carrière',10,d.missions],['Entretien quotidien',10,clamp(PR.dailyDone/15,0,1)]];
  const pct=Math.round(parts.reduce((a,[_,w,v])=>a+w*v,0));let st=STAGES[0];for(const s of STAGES)if(pct>=s[0])st=s;return{pct,parts,stage:st}}

/* ---------- missions du jour ---------- */
const POOL=[
  {k:'litter',min:5,max:12,t:n=>`Ramasser ${n} déchets`,xp:6,ok:d=>d.litterLeft>=5},
  {k:'fire',min:1,max:2,t:n=>`Éteindre ${n} feu${n>1?'x':''}`,xp:45,ok:d=>d.firesOn},
  {k:'bois',min:6,max:14,t:n=>`Récolter ${n} bois`,xp:3},
  {k:'pierre',min:4,max:10,t:n=>`Récolter ${n} pierres`,xp:4},
  {k:'baie',min:4,max:9,t:n=>`Cueillir ${n} baies`,xp:4},
  {k:'approach',min:3,max:6,t:n=>`Observer ${n} animaux de près`,xp:8},
  {k:'farmTask',min:1,max:2,t:n=>`Réaliser ${n} chantier${n>1?'s':''} de ferme`,xp:30,ok:d=>d.farmLeft>0},
  {k:'race',min:1,max:1,t:()=>'Terminer une course de quad',xp:50,ok:d=>d.quad},
  {k:'event',min:1,max:1,t:()=>'Régler un événement (🚨)',xp:40,ok:d=>d.mission>=3},
  {k:'harvest',min:3,max:8,t:n=>`Récolter ${n} légumes ou céréales`,xp:8,ok:d=>d.plots>0},
  {k:'feed',min:1,max:2,t:n=>`Nourrir les animaux de ${n} ferme${n>1?'s':''}`,xp:30,ok:d=>d.feeders>=1},
  {k:'fish',min:1,max:3,t:n=>`Pêcher ${n} poisson${n>1?'s':''}`,xp:25,ok:d=>d.canne},
  {k:'cook',min:1,max:2,t:n=>`Cuisiner ${n} plat${n>1?'s':''}`,xp:25,ok:d=>d.cookable},
  {k:'photo',min:2,max:4,t:n=>`Photographier ${n} animaux`,xp:12,ok:d=>d.appareil},
  {k:'clue',min:2,max:4,t:n=>`Examiner ${n} indices de piste`,xp:15,ok:d=>d.trail},
  {k:'view',min:1,max:1,t:()=>'Admirer un panorama depuis un point de vue',xp:40,ok:d=>d.views},
  {k:'plantTree',min:2,max:4,t:n=>`Planter ${n} arbres`,xp:15,ok:d=>d.plants},
  {k:'tower',min:1,max:1,t:()=>'Guetter depuis une tour de guet',xp:20},
  {k:'treasure',min:1,max:1,t:()=>'Déterrer un trésor',xp:50,ok:d=>d.treasureLeft>0&&d.mission>=4},
];
function newDaily(){const d=S.vdata(),n=gradeOf(G.rep)>=1?3:2,pool=POOL.filter(p=>!p.ok||p.ok(d)),list=[];
  while(list.length<n&&pool.length){const p=pool.splice(Math.floor(Math.random()*pool.length),1)[0],m=p.min+Math.floor(Math.random()*(p.max-p.min+1));list.push({k:p.k,n:m,base:PR.stats[p.k]||0,xp:p.xp*m+20,done:false,t:p.t(m)})}
  PR.daily={day:ENV.nights,list};toast('Nouvelles missions du jour dans le journal (J).','gold')}
export function progressTick(){const d=ENV.day;if(!PR.daily||(PR.lastDay!=null&&d<PR.lastDay))newDaily();PR.lastDay=d;
  for(const m of PR.daily.list){if(m.done)continue;if((PR.stats[m.k]||0)-m.base>=m.n){m.done=true;PR.dailyDone++;addXp(m.xp,`Mission du jour : ${m.t} !`);S.SV.inv.bois+=2;S.SV.inv.pierre+=1;SND.chime()}}}
const dprog=m=>Math.min(m.n,(PR.stats[m.k]||0)-m.base);

/* ---------- journal ---------- */
let tab='missions';
export function openJournal(t){if(S.state!=='play')return;S.state='journal';if(t)tab=t;renderJournal();$('journal').classList.remove('hide')}
export function closeJournal(){$('journal').classList.add('hide');if(S.state==='journal')S.state='play'}
export function journalTab(t){tab=t;renderJournal()}
const bar=(v,c='#58c374')=>`<div class="jbar"><i style="width:${Math.round(clamp(v,0,1)*100)}%;background:${c}"></i></div>`;
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function renderJournal(){document.querySelectorAll('#jTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));const J=S.jdata(),body=$('jBody');let h='';
  if(S.jtabs&&S.jtabs[tab]){h=S.jtabs[tab]()}
  else if(tab==='missions'){h+=`<h3>Mission de carrière</h3>${J.mission?`<div class="jrow"><b>${esc(J.mission.t)}</b><small>${esc(J.mission.d)}</small>${J.mission.p?`<em>${esc(J.mission.p)}</em>`:''}</div>`:'<p>Toutes les missions de carrière sont terminées.</p>'}`;
    h+=`<h3>Missions du jour</h3>`;for(const m of PR.daily?PR.daily.list:[])h+=`<div class="jrow${m.done?' ok':''}"><b>${m.done?'✓ ':''}${esc(m.t)}</b>${bar(dprog(m)/m.n)}<small>${dprog(m)}/${m.n} · récompense ${m.xp} XP, 2 bois, 1 pierre</small></div>`;
    h+=`<p class="jnote">De nouvelles missions arrivent à chaque lever du soleil.</p>`}
  else if(tab==='vallee'){const v=valley();h+=`<div class="jbig">${v.pct}%<span>${esc(v.stage[1])}</span></div>${bar(v.pct/100,'#f2c230')}<p>${esc(v.stage[2])}</p><h3>Ce qui compte</h3>`;
    for(const[n,w,val]of v.parts)h+=`<div class="jrow"><b>${esc(n)}</b>${bar(val)}<small>${Math.round(val*w)} / ${w} points</small></div>`;
    h+=`<h3>Paliers</h3>`;for(const s of STAGES)h+=`<div class="jrow${v.pct>=s[0]?' ok':''}"><b>${s[0]} % — ${esc(s[1])}</b><small>${esc(s[2])}</small></div>`}
  else if(tab==='carriere'){const g=gradeOf(J.xp),nx=GRADES[g+1];h+=`<div class="jbig">${esc(GRADES[g][1])}<span>${J.xp} XP${nx?` · prochain grade à ${nx[0]} XP`:' · grade maximal'}</span></div>${nx?bar((J.xp-GRADES[g][0])/(nx[0]-GRADES[g][0]),'#f2c230'):''}<h3>Grades et avantages</h3>`;
    GRADES.forEach(([x,n],i)=>h+=`<div class="jrow${g>=i?' ok':''}"><b>${g>=i?'✓ ':''}${esc(n)} <span class="jx">${x} XP</span></b><small>${esc(UNLOCKS[i])}</small></div>`);
    h+=`<h3>Bilan</h3><div class="jgrid"><span>Feux éteints</span><b>${J.fires}</b><span>Déchets ramassés</span><b>${J.litter}</b><span>Trésors</span><b>${J.found}</b><span>Fermes rénovées</span><b>${J.farms}/5</b><span>Animaux secourus</span><b>${J.rescued}</b><span>Missions du jour réussies</span><b>${PR.dailyDone}</b></div>`}
  else if(tab==='faune'){h+=`<h3>Carnet de faune (${J.fauna.filter(f=>f.seen).length}/${J.fauna.length})</h3><div class="jgrid">`;for(const f of J.fauna)h+=`<span>${f.seen?esc(f.name):'???'}</span><b>${f.seen?'Observé':'—'}</b>`;h+=`</div><p class="jnote">Approche-toi d’un animal sans courir (ou observe-le aux jumelles) pour le noter. Photos d’espèces : ${J.photos}.</p><h3>Carnet de pêche</h3><div class="jgrid">`;for(const f of J.fish)h+=`<span>${f.n?esc(f.name):'???'} <span class="jx">${esc(f.rare)}</span></span><b>${f.n||'—'}</b>`;h+='</div>'}
  else if(tab==='inventaire'){const I=J.inv;h+=`<div class="jgrid"><span>Eau de la citerne</span><b>${Math.round(J.water)} / ${J.waterMax} L</b>`;for(const[k,n]of Object.entries(J.items))if((I[k]||0)>0)h+=`<span>${esc(n)}</span><b>${I[k]}</b>`;h+='</div>';
    h+=`<h3>Équipement</h3><p>${J.eq.length?esc(J.eq.join(', ')):'Aucun pour l’instant (menu B → Fabrication).'}</p><h3>Base</h3><p>${J.base?`Niveau : ${esc(J.base.name)}`:'Pas encore de cabane.'}</p>`;
    h+=`<h3>Trésors (${J.treasures.length}/12)</h3>`+(J.treasures.length?`<div class="jgrid">${J.treasures.map(t=>`<span>${esc(t)}</span><b>✓</b>`).join('')}</div>`:'<p>Aucun trésor pour l’instant.</p>')}
  body.innerHTML=h}
export function progressInit(g){G=g}
export function progressSave(){return{stats:PR.stats,daily:PR.daily,dailyDone:PR.dailyDone}}
export function progressLoad(d){if(!d)return;PR.stats=d.stats||{};PR.daily=d.daily||null;PR.dailyDone=d.dailyDone||0}
