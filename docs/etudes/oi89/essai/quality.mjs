// usage: node quality.mjs <model>  -> out/<model>/<cas>.png (RGBA pleine taille)
import {MODELS,makeSession,runModel} from './lib.mjs';
import sharp from 'sharp';import fs from 'fs';
export const CASES=['table','portrait','pied','cheveux','animal','plante','papier','tableau','verre','jouet','fruit','main'];
// points « garder » (fractions largeur, hauteur de l'image), posés à la main
export const POINTS={table:[0.33,0.60],portrait:[0.5,0.9],pied:[0.5,0.45],cheveux:[0.55,0.85],animal:[0.37,0.41],plante:[0.48,0.45],papier:[0.5,0.9],tableau:[0.67,0.6],verre:[0.26,0.55],jouet:[0.27,0.5],fruit:[0.43,0.51],main:[0.52,0.48]};
const mname=process.argv[2],cfg=MODELS[mname],th=4;
fs.mkdirSync(`out/${mname}`,{recursive:true});
let sess;
if(cfg.kind==='sam'){const a=await makeSession(cfg.enc,th),b=await makeSession(cfg.dec,th);sess={enc:a.s,dec:b.s}}else sess={s:(await makeSession(cfg.file,th)).s};
const log={};
for(const c of CASES){ if(process.argv[3]&&process.argv[3]!==c)continue;
 const {data,info}=await sharp(`../images/${c}.jpg`).rotate().ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const rgba=new Uint8ClampedArray(data.buffer.slice(data.byteOffset,data.byteOffset+data.length));
 const p=POINTS[c];
 const T=await runModel(cfg,sess,rgba,info.width,info.height,{points:[[p[0]*info.width,p[1]*info.height]]});
 await sharp(Buffer.from(rgba.buffer),{raw:{width:info.width,height:info.height,channels:4}}).png({compressionLevel:3}).toFile(`out/${mname}/${c}.png`);
 log[c]={w:info.width,h:info.height,total:Math.round(T.total),iou:T.iou};
 console.log(mname,c,Math.round(T.total),'ms',T.iou?T.iou.map(v=>v.toFixed(2)).join('/'):'');
}
fs.writeFileSync(`out/${mname}/log.json`,JSON.stringify(log));
process.exit(0);
