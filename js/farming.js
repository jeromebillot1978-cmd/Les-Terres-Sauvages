// Exploitation des fermes rénovées : parcelles cultivées (blé, carottes, pommes de terre, maïs, tomates) et élevage (nourrir, récolter œufs, lait, laine).
import {THREE,S,toast,clamp,V} from './core.js';
import {H,ENV,nightAmt,pushOut} from './world.js';
import {SND,burst} from './fx.js';
import {FARMS,farmDone} from './farms.js';
import {stat} from './progress.js';
import {ITEMS,give} from './craft.js';

export const CROPS={
  ble:{name:'Blé',time:360,yield:4,col:0xd8b850,likes:'pluie'},
  carotte:{name:'Carottes',time:300,yield:3,col:0x4a8a3a},
  patate:{name:'Pommes de terre',time:420,yield:4,col:0x3a7a32},
  mais:{name:'Maïs',time:480,yield:3,col:0x5a9a3a,likes:'clair'},
  tomate:{name:'Tomates',time:360,yield:3,col:0x3a7a2a,likes:'clair',thirsty:1},
};
const SEEDS={poule:{g_ble:3},ferme:{g_patate:3,g_carotte:3},chevre:{g_tomate:3},berger:{g_mais:3},elevage:{g_ble:3,g_mais:2}};
const STOCK={poule:['oeuf',3,'les poules','Œufs'],chevre:['lait',2,'les chèvres','Lait'],berger:['laine',2,'les moutons','Laine'],ferme:['lait',2,'les vaches','Lait'],elevage:['lait',3,'les vaches','Lait']};
export const FM={plots:[],feeders:{},seeded:[]};
const soilDry=new THREE.MeshStandardMaterial({color:0x6a5034,roughness:1}),soilWet=new THREE.MeshStandardMaterial({color:0x3a2a1a,roughness:.6});
function plotMesh(p){if(p.g)S.scene.remove(p.g);const g=new THREE.Group(),y=H(p.x,p.z);g.position.set(p.x,y,p.z);S.scene.add(g);p.g=g;
  const s=new THREE.Mesh(new THREE.BoxGeometry(2,.18,2),p.water>0?soilWet:soilDry);s.position.y=.09;s.receiveShadow=true;g.add(s);p.soil=s;
  if(p.crop){const c=CROPS[p.crop],k=.25+p.gr*.75,leaf=new THREE.MeshStandardMaterial({color:c.col,roughness:.85});const ripe=p.gr>=1;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){const x=-.6+i*.6,z=-.6+j*.6;let m;
      if(p.crop==='ble'){m=new THREE.Mesh(new THREE.ConeGeometry(.08,.9,5),new THREE.MeshStandardMaterial({color:ripe?0xe0c060:0x7aa040}));m.position.set(x,.18+.45*k,z);m.scale.setScalar(k)}
      else if(p.crop==='mais'){m=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,1.8,5),leaf);m.position.set(x,.18+.9*k,z);m.scale.set(1,k,1);if(ripe){const cob=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.25,6),new THREE.MeshStandardMaterial({color:0xf2c230}));cob.position.set(x+.07,1.1,z);g.add(cob)}}
      else{m=new THREE.Mesh(new THREE.SphereGeometry(.2,7,5),leaf);m.position.set(x,.25*k+.18,z);m.scale.set(k,k*.8,k);
        if(ripe&&p.crop==='tomate'){const t=new THREE.Mesh(new THREE.SphereGeometry(.07,6,5),new THREE.MeshStandardMaterial({color:0xd8301e,roughness:.4}));t.position.set(x+.1,.42,z);g.add(t)}
        if(ripe&&p.crop==='carotte'){const t=new THREE.Mesh(new THREE.ConeGeometry(.05,.15,5),new THREE.MeshStandardMaterial({color:0xe8701e}));t.position.set(x,.22,z);t.rotation.x=Math.PI;g.add(t)}}
      m.castShadow=true;g.add(m)}}
  p.vis={gr:Math.round(p.gr*10),wet:p.water>0,crop:p.crop}}
function feederMesh(f){const g=new THREE.Group(),y=H(f.x,f.z);g.position.set(f.x,y,f.z);S.scene.add(g);const w=new THREE.MeshStandardMaterial({color:0x8a6a48,roughness:.9});
  const t=new THREE.Mesh(new THREE.BoxGeometry(1.6,.35,.6),w);t.position.y=.4;t.castShadow=true;g.add(t);for(const s of[-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(.1,.4,.5),w);l.position.set(s*.7,.2,0);g.add(l)}
  const basket=new THREE.Mesh(new THREE.CylinderGeometry(.3,.22,.3,10),new THREE.MeshStandardMaterial({color:0xb08a4a}));basket.position.set(1.2,.15,0);g.add(basket);const fill=new THREE.Mesh(new THREE.SphereGeometry(.24,8,6),new THREE.MeshStandardMaterial({color:0xf2ead8}));fill.position.set(1.2,.3,0);fill.scale.y=.5;g.add(fill);
  const food=new THREE.Mesh(new THREE.BoxGeometry(1.4,.06,.45),new THREE.MeshStandardMaterial({color:0xd8b850}));food.position.y=.55;g.add(food);f.g=g;f.fill=fill;f.food=food}
function setup(){for(const f of FARMS){if(!farmDone(f))continue;
  if(!FM.seeded.includes(f.id)){FM.seeded.push(f.id);const sd=SEEDS[f.id];for(const[k,v]of Object.entries(sd))give(k,v);if(S.loaded)toast(`Le fermier de ${f.name.toLowerCase()} t’offre des semences : ${Object.entries(sd).map(([k,v])=>v+' '+ITEMS[k].toLowerCase()).join(', ')}. Les parcelles sont prêtes !`,'gold')}
  if(!FM.plots.some(p=>p.farm===f.id)){const gt=f.tasks.find(t=>t.k==='garden')||f.tasks[0];for(let i=0;i<4;i++){const a=gt.rot+(i%2)*Math.PI/2+(i>1?Math.PI:0),x=gt.x+Math.cos(a)*3.4,z=gt.z+Math.sin(a)*3.4,v=V(x,0,z);pushOut(v,1.2);FM.plots.push({farm:f.id,x:v.x,z:v.z,crop:null,gr:0,water:0})}}
  if(!FM.feeders[f.id]){const x=f.site.x+(f.id==='ferme'?22:4),z=f.site.z+(f.id==='ferme'?18:-4),v=V(x,0,z);pushOut(v,1.2);FM.feeders[f.id]={x:v.x,z:v.z,fed:false,stock:0}}
  const fd=FM.feeders[f.id];if(!fd.g)feederMesh(fd)}
  for(const p of FM.plots)if(!p.g)plotMesh(p)}
let lastDay=null;
export function farmingTick(dt){setup();const P=S.P,rain=ENV.rain>.3,fwd=S.camFwd();
  for(const p of FM.plots){if(rain)p.water=1;else p.water=Math.max(0,p.water-dt/(p.crop&&CROPS[p.crop].thirsty?120:200));
    if(P.spray&&Math.hypot(p.x-P.pos.x,p.z-P.pos.z)<7){const dx=p.x-P.pos.x,dz=p.z-P.pos.z,d=Math.hypot(dx,dz)||1;if((dx*fwd.x+dz*fwd.z)/d>.6)p.water=1}
    if(p.crop&&p.gr<1&&p.water>0){const c=CROPS[p.crop];let m=1;if(c.likes==='pluie')m=rain?1.3:1;if(c.likes==='clair')m=ENV.weather==='clair'?1.3:rain?.8:1;if(p.crop==='tomate'&&nightAmt()>.5)m*=.6;if((S.G?.dry||0)>.7)m*=.7;m*=1-(ENV.snow||0)*.9;p.gr=Math.min(1,p.gr+dt*m/c.time);if(p.gr>=1)toast(`${c.name} prêt${p.crop==='mais'||p.crop==='ble'?'':'es'} à récolter !`,'gold')}
    const v=p.vis;if(!v||v.gr!==Math.round(p.gr*10)||v.wet!==(p.water>0)||v.crop!==p.crop)plotMesh(p)}
  const d=ENV.day;if(lastDay!=null&&d<lastDay){for(const[id,f]of Object.entries(FM.feeders)){if(f.fed){f.stock+=STOCK[id][1];f.fed=false}}}lastDay=d;
  for(const f of Object.values(FM.feeders)){if(f.fill){f.fill.visible=f.stock>0;f.food.visible=f.fed}}}
const seedsOwned=()=>Object.keys(CROPS).filter(k=>(S.SV.inv['g_'+k]||0)>0);
export function farmingContext(P){for(const p of FM.plots){if(Math.hypot(P.pos.x-p.x,P.pos.z-p.z)>1.9)continue;
    if(!p.crop){const s=seedsOwned();if(!s.length)return{k:'plot',p,l:'Parcelle libre : il faut des semences (marchande, fermiers)'};const pick=s.sort((a,b)=>(S.SV.inv['g_'+b]||0)-(S.SV.inv['g_'+a]||0))[0];return{k:'plant',p,crop:pick,l:`Planter : ${CROPS[pick].name.toLowerCase()} (E)`}}
    if(p.gr>=1)return{k:'harvest',p,l:`Récolter : ${CROPS[p.crop].name.toLowerCase()} (E)`};
    return{k:'waterplot',p,l:`${CROPS[p.crop].name} : ${Math.round(p.gr*100)} %${p.water>0?' · arrosé':' · à arroser'}${p.water>0?'':' — arroser (5 L) (E)'}`}}
  for(const[id,f]of Object.entries(FM.feeders)){if(Math.hypot(P.pos.x-f.x,P.pos.z-f.z)>2.4)continue;const s=STOCK[id];
    if(f.stock>0)return{k:'collect',id,f,l:`Récolter : ${f.stock} ${s[3].toLowerCase()} (E)`};
    if(!f.fed)return{k:'feed',id,f,l:`Nourrir ${s[2]} — 2 baies, 2 blé ou 1 maïs (E)`};return{k:'fed',l:`${s[2][0].toUpperCase()+s[2].slice(1)} sont nourri${s[2].includes('poules')||s[2].includes('chèvres')||s[2].includes('vaches')?'e':''}s : production demain matin`}}return null}
export function farmingUse(c){const I=S.SV.inv,P=S.P;
  if(c.k==='plant'){return{hold:1.2,done(){I['g_'+c.crop]--;c.p.crop=c.crop;c.p.gr=0;plotMesh(c.p);SND.dig();stat('plant')}}}
  if(c.k==='waterplot'&&c.p.water<=0){if(P.water<5){toast('Ta citerne est vide.','warn');return null}return{hold:.8,done(){P.water-=5;c.p.water=1;plotMesh(c.p);SND.spray()}}}
  if(c.k==='harvest'){return{hold:1.5,done(){const cr=c.p.crop,n=CROPS[cr].yield;give(cr,n);give('g_'+cr,1+(Math.random()<.4?1:0));c.p.crop=null;c.p.gr=0;plotMesh(c.p);SND.pick();stat('harvest',n);burst(V(c.p.x,H(c.p.x,c.p.z)+.5,c.p.z),0x8ac050,10,2,.3,.6);toast(`+${n} ${CROPS[cr].name.toLowerCase()} et des semences.`)}}}
  if(c.k==='feed'){const opt=I.mais>=1?['mais',1]:I.ble>=2?['ble',2]:I.baie>=2?['baie',2]:null;if(!opt){toast('Il faut 2 baies, 2 blé ou 1 maïs.','warn');return null}return{hold:1,done(){I[opt[0]]-=opt[1];c.f.fed=true;SND.pick();stat('feed');toast('Les animaux sont nourris. Reviens demain matin pour la production.')}}}
  if(c.k==='collect'){return{hold:.8,done(){const s=STOCK[c.id];give(s[0],c.f.stock);toast(`+${c.f.stock} ${s[3].toLowerCase()}`,'gold');stat('produce',c.f.stock);c.f.stock=0;SND.pick()}}}
  return null}
export function farmingMap(g,edge){for(const p of FM.plots){const[x,y]=edge(p.x,p.z);g.fillStyle=p.gr>=1?'#f2c230':p.crop?'#8ac050':'#6a5034';g.fillRect(x-2,y-2,4,4)}}
export function farmingSave(){return{plots:FM.plots.map(p=>({farm:p.farm,x:p.x,z:p.z,crop:p.crop,gr:p.gr,water:p.water})),feeders:Object.fromEntries(Object.entries(FM.feeders).map(([k,f])=>[k,{x:f.x,z:f.z,fed:f.fed,stock:f.stock}])),seeded:FM.seeded}}
export function farmingLoad(d){if(!d)return;FM.plots=(d.plots||[]).map(p=>({...p}));FM.feeders=d.feeders||{};FM.seeded=d.seeded||[]}
