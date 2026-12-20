// Succès : conditions vérifiées régulièrement, récompenses, liste dans le journal.
import {S,toast} from './core.js';
import {SND} from './fx.js';

export const ACH={got:[]};
// a : données fournies par le jeu (S.adata)
export const LIST=[
  ['feu1','Premier incendie maîtrisé','Éteindre un feu.',a=>a.fires>=1],
  ['feu25','Pompier aguerri','Éteindre 25 feux.',a=>a.fires>=25],
  ['ferme1','Première ferme rénovée','Rénover entièrement une ferme.',a=>a.farms>=1],
  ['ferme5','Toutes les fermes restaurées','Rénover les 5 fermes.',a=>a.farms>=5],
  ['soin1','Premier animal soigné','Secourir un animal.',a=>a.rescued>=1],
  ['soin10','Ami des bêtes','Secourir 10 animaux.',a=>a.rescued>=10],
  ['cabane','Construction terminée','Terminer ta cabane.',a=>a.cabin>=3],
  ['base5','Poste forestier complet','Améliorer ta base au niveau 5.',a=>a.base>=5],
  ['tresor1','Chasseur de trésors','Déterrer un premier trésor.',a=>a.found>=1],
  ['tresor12','Tous les trésors découverts','Déterrer les 12 trésors.',a=>a.found>=12],
  ['propre','Vallée propre','Ramasser tous les déchets.',a=>a.litterLeft<=0],
  ['faune','Naturaliste','Observer les 11 espèces de la vallée.',a=>a.species>=11],
  ['peche10','Pêcheur','Attraper 10 poissons.',a=>a.fish>=10],
  ['carpe','La carpe dorée','Attraper le poisson légendaire.',a=>a.carpeor],
  ['recolte','Cultivateur','Récolter 50 légumes ou céréales.',a=>a.harvest>=50],
  ['cuisine','Cuisinier','Cuisiner 10 plats.',a=>a.cook>=10],
  ['lieux','Explorateur','Découvrir tous les lieux de la vallée (hors secrets).',a=>a.places>=a.placesTotal],
  ['secrets','Gardien des secrets','Trouver les 3 lieux secrets et voir le cerf blanc.',a=>a.secrets>=3&&a.cerfblanc],
  ['piste','Pisteur','Suivre 3 pistes jusqu’au bout.',a=>a.trails>=3],
  ['or3','Pilote d’or','Décrocher l’or sur les 3 circuits de quad.',a=>a.gold>=3],
  ['meca','Mécanicien','Installer toutes les améliorations du quad.',a=>a.quadUp>=6],
  ['reboise','Reboiseur','Faire repousser une zone brûlée.',a=>a.regrow>=1],
  ['vallee','Terres Sauvages restaurées','Atteindre 81 % de réputation de la vallée.',a=>a.valley>=81],
  ['grade','Gardien des Terres Sauvages','Atteindre le grade le plus élevé.',a=>a.grade>=5],
];
let t=0;
export function achTick(dt){t-=dt;if(t>0||!S.adata)return;t=2;const a=S.adata();for(const[k,n,,f]of LIST){if(ACH.got.includes(k))continue;let ok=false;try{ok=f(a)}catch(e){}if(ok){ACH.got.push(k);if(S.loaded){toast(`🏆 Succès débloqué : ${n} !`,'gold');SND.chime();S.addXp(30)}}}}
export const achList=()=>LIST.map(([k,n,d])=>({name:n,desc:d,got:ACH.got.includes(k)}));
export function achSave(){return ACH.got.slice()}
export function achLoad(d){ACH.got=Array.isArray(d)?d:[]}
