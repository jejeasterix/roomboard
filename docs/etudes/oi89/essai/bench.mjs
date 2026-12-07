// usage: node bench.mjs <model> <WxH> <threads> [image]
import {ort,MODELS,makeSession,runModel,med} from './lib.mjs';
import sharp from 'sharp';
const [,,mname,size,th,img='animal']=process.argv;
const [W,H]=size.split('x').map(Number),cfg=MODELS[mname];
const t0=performance.now();
const {data}=await sharp(new URL(`../images/${img}.jpg`,import.meta.url).pathname).rotate().resize(W,H,{fit:'cover'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const decode=performance.now()-t0;
let sess,load;
if(cfg.kind==='sam'){const a=await makeSession(cfg.enc,+th),b=await makeSession(cfg.dec,+th);sess={enc:a.s,dec:b.s};load=a.ms+b.ms}
else{const a=await makeSession(cfg.file,+th);sess={s:a.s};load=a.ms}
const runs=[];
const NP=+(process.env.PASSES||6);for(let i=0;i<NP;i++){const rgba=new Uint8ClampedArray(data.buffer.slice(data.byteOffset,data.byteOffset+data.length));
 const T=await runModel(cfg,sess,rgba,W,H,{points:[[W*0.37,H*0.41]]});runs.push(T)}
runs.shift();
const keys=['pre','enc','dec','inf','post','total'];const res={model:mname,size,threads:+th,load:Math.round(load),decodeResizeNode:Math.round(decode)};
for(const k of keys)if(runs[0][k]!==undefined)res[k]=Math.round(med(runs.map(r=>r[k])));
res.arrayBuffersMB=Math.round(process.memoryUsage().arrayBuffers/1048576);res.rssMB=Math.round(process.memoryUsage().rss/1048576);
console.log('RESULT '+JSON.stringify(res));
process.exit(0);
