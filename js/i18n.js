// Localisation : le français est la langue source ; toute autre langue de la plateforme → anglais.
import {PF} from './platform.js';
import {EN_EXACT,EN_PATTERNS} from './lang-en.js';
import {MOBILE} from './core.js';

export const isFR=()=>PF.lang==='fr';
const PATS=Object.entries(EN_PATTERNS).map(([fr,en])=>{
  const names=[];let lit=0;
  const parts=fr.split(/(\{\d\})/);
  const src=parts.map((p,i)=>{const m=/^\{(\d)\}$/.exec(p);if(m){names.push(m[1]);const prev=parts[i-1]||'';return /[+\-]$/.test(prev)?'([\\d.,]+)':'([\\s\\S]*?)'}lit+=p.length;return p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('');
  return{re:new RegExp('^'+src+'$'),names,en,lit}}).sort((a,b)=>b.lit-a.lit);
const memo=new Map(),done=new Set();
const HAS_WORD=/[A-Za-zÀ-ÿ]/;
function core(s,depth){
  if(EN_EXACT[s]!==undefined)return EN_EXACT[s];
  if(depth>10||!HAS_WORD.test(s))return s;
  for(const p of PATS){const m=p.re.exec(s);if(!m)continue;
    const v={};p.names.forEach((n,i)=>v[n]=m[i+1]);
    return p.en.replace(/\{(\d)\}/g,(_,n)=>v[n]===undefined?'':trI(v[n],depth+1))}
  // listes et quantités : « 3 blé », « trésors 0/1 », « a, b », « ✓ x »
  let m;
  if((m=/^(.+?), (.+)$/.exec(s)))return trI(m[1],depth+1)+', '+trI(m[2],depth+1);
  if((m=/^([\d+×x.,%]+) (.+)$/.exec(s)))return m[1]+' '+trI(m[2],depth+1);
  if((m=/^(.+?) ([\d.,/%]+)$/.exec(s)))return trI(m[1],depth+1)+' '+m[2];
  if((m=/^([✓✔•·★☆🔒,;—–] ?)(.+)$/u.exec(s)))return m[1]+trI(m[2],depth+1);
  return s}
function trI(s,depth){
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s);if(!m[2])return s;
  let r=core(m[2],depth);
  if(depth===0&&r!==m[2]&&/^[A-ZÀ-Ý]/.test(m[2]))r=r.charAt(0).toUpperCase()+r.slice(1);
  return m[1]+r+m[3]}
// Sur mobile : pas d’indications de touches clavier (règle Playgama 1.4.7).
const KEYS=[[/\s?\((?:E|B|J|L|V|X|F|P)\)/g,''],[/\(touche [A-Z] ou bouton( [^)]+)?\)/g,'(bouton$1)'],[/\([A-Z] key or( [^)]+?)? button\)/g,(m,a)=>'('+(a?a.trim()+' ':'')+'button)'],
  [/maintiens le clic gauche \(ou F\)/g,'maintiens le bouton bleu'],[/hold left click \(or F\)/g,'hold the blue button'],
  [/Maintiens E \(ou Action\)/g,'Maintiens Action'],[/Hold E \(or Action\)/g,'Hold Action'],
  [/\b(avec|sur|with|press|Maintiens|maintiens|Hold|hold) E\b/g,'$1 Action'],[/\(E /g,'(Action ']];
function noKeys(s){if(!MOBILE||typeof s!=='string')return s;for(const[a,b]of KEYS)s=s.replace(a,b);return s.replace(/menu B\b/g,isFR()?'menu Construire':'Build menu')}
// Traduit une chaîne affichée (retourne la chaîne telle quelle en français).
export function tr(s){
  if(typeof s!=='string'||!s)return s;
  if(isFR())return noKeys(s);
  if(done.has(s))return s;
  let r=memo.get(s);if(r!==undefined)return r;
  r=trI(s,0);
  if(memo.size>4000)memo.clear();if(done.size>4000)done.clear();
  r=noKeys(r);memo.set(s,r);done.add(r);return r}
// Liste des textes restés en français (outil de test : window.__untr)
const FRW=/[éèêàùçôîœ’«»]|\b(le|la|les|des|du|une|pour|avec|dans|sur|ta|ton|tes)\b/i;
function note(s,r){if(!isFR()&&r===s&&s.trim()!=='Les Terres Sauvages'&&FRW.test(s)){const u=(window.__untr||(window.__untr=new Set()));if(u.size<500)u.add(s)}}
const ATTRS=['title','aria-label','placeholder'];
function trNode(n){
  if(n.nodeType===3){const p=n.parentNode;if(p&&(p.nodeName==='SCRIPT'||p.nodeName==='STYLE'))return;
    const v=n.nodeValue,r=tr(v);note(v,r);if(r!==v)n.nodeValue=r;return}
  if(n.nodeType!==1)return;
  for(const a of ATTRS){if(n.hasAttribute(a)){const v=n.getAttribute(a),r=tr(v);if(r!==v)n.setAttribute(a,r)}}
  for(const c of n.childNodes)trNode(c)}
// Traduit le document et toutes ses mises à jour futures.
export function startI18n(){
  document.documentElement.lang=isFR()?'fr':'en';
  if(MOBILE)for(const e of document.querySelectorAll('[data-touch]'))e.textContent=e.dataset.touch;
  if(isFR()&&!MOBILE)return;
  trNode(document.body);
  new MutationObserver(list=>{for(const m of list){
    if(m.type==='characterData')trNode(m.target);
    else if(m.type==='attributes')trNode(m.target);
    else for(const n of m.addedNodes)trNode(n)}})
    .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS})}
