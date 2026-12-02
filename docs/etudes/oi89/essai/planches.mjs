import sharp from 'sharp';import fs from 'fs';
const CASES=['table','portrait','pied','cheveux','animal','plante','papier','tableau','verre','jouet','fruit','main'];
const LAB={table:'objet sur table',portrait:'portrait',pied:'personne en pied',cheveux:'cheveux longs',animal:'animal',plante:'plante en pot',papier:'dessin sur papier',tableau:'tableau blanc',verre:'bouteille / verre',jouet:'jouet, fond chargé',fruit:'fruit, fond texturé',main:'main + objet'};
const MOD={u2netp:'u2netp',modnet:'modnet',slimsam:'slimsam',isnet:'isnet'};
const checker=async(w,h,s)=>{const sq=Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/>`+Array.from({length:Math.ceil(w/s)*Math.ceil(h/s)},(_,i)=>{const cx=i%Math.ceil(w/s),cy=Math.floor(i/Math.ceil(w/s));return (cx+cy)%2?`<rect x="${cx*s}" y="${cy*s}" width="${s}" height="${s}" fill="#d8d8d8"/>`:''}).join('')+'</svg>');return sharp(sq).png().toBuffer()};
async function cell(c,m,H){ // renvoie {orig,res,w}
 const o=sharp(`../images/${c}.jpg`).rotate();
 const orig=await o.clone().resize({height:H}).jpeg({quality:90}).toBuffer();
 const meta=await sharp(orig).metadata();const w=meta.width;
 const cut=await sharp(`out/${m}/${c}.png`).resize({height:H,width:w}).png().toBuffer();
 const bg=await checker(w,H,Math.max(6,Math.round(H/22)));
 const res=await sharp(bg).composite([{input:cut}]).jpeg({quality:90}).toBuffer();
 return {orig,res,w};
}
const esc=s=>s.replace(/&/g,'&amp;');
for(const m of Object.keys(MOD)){
 const H=220,LW=120,rows=[];let maxw=0;
 for(const c of CASES){const x=await cell(c,m,H);rows.push(x);maxw=Math.max(maxw,x.w)}
 const W=LW+2*maxw+6,tot=CASES.length*H;
 const comp=[];
 for(let i=0;i<CASES.length;i++){
  comp.push({input:Buffer.from(`<svg width="${LW}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#222"/><text x="6" y="22" font-family="DejaVu Sans,Arial" font-size="13" fill="#fff">${esc(LAB[CASES[i]])}</text></svg>`),left:0,top:i*H});
  comp.push({input:rows[i].orig,left:LW,top:i*H});comp.push({input:rows[i].res,left:LW+maxw+6,top:i*H});
 }
 await sharp({create:{width:W,height:tot,channels:3,background:'#222'}}).composite(comp).jpeg({quality:78}).toFile(`../planche-${m}.jpg`);
}
// aperçu : 12 lignes, 4 colonnes de modèles (+ original en première colonne)
{const H=140,cw=180,lw=0,comp=[];const mods=Object.keys(MOD);
 for(let i=0;i<CASES.length;i++){const c=CASES[i];
  const o=await sharp(`../images/${c}.jpg`).rotate().resize(cw,H,{fit:'contain',background:'#222'}).jpeg({quality:85}).toBuffer();comp.push({input:o,left:0,top:i*H});
  for(let j=0;j<mods.length;j++){const cut=await sharp(`out/${mods[j]}/${c}.png`).resize(cw,H,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
   const bg=await checker(cw,H,7);comp.push({input:await sharp(bg).composite([{input:cut}]).jpeg({quality:85}).toBuffer(),left:(j+1)*cw,top:i*H});}}
 await sharp({create:{width:cw*5,height:H*CASES.length,channels:3,background:'#222'}}).composite(comp).jpeg({quality:70}).toFile('../apercu.jpg');}
