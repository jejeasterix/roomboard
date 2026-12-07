import * as ort from 'onnxruntime-web';
import fs from 'fs';
export {ort};
export const M=new URL('../models/',import.meta.url).pathname;
export const MODELS={
 u2netp:{file:'u2netp.onnx',kind:'fixed',w:320,h:320,mean:[0.485,0.456,0.406],std:[0.229,0.224,0.225],minmax:true,label:'u2netp'},
 modnet:{file:'modnet/onnx/model_quantized.onnx',kind:'modnet',mean:[0.5,0.5,0.5],std:[0.5,0.5,0.5],minmax:false,label:'MODNet (quantized)'},
 modnet16:{file:'modnet/onnx/model_fp16.onnx',kind:'modnet',mean:[0.5,0.5,0.5],std:[0.5,0.5,0.5],minmax:false,label:'MODNet (fp16)'},
 isnet:{file:'isnet-general-use.onnx',kind:'fixed',w:1024,h:1024,mean:[0.5,0.5,0.5],std:[1,1,1],minmax:true,label:'IS-Net (référence)'},
 slimsam:{enc:'slimsam/onnx/vision_encoder_quantized.onnx',dec:'slimsam/onnx/prompt_encoder_mask_decoder_quantized.onnx',kind:'sam',label:'SlimSAM'},
};
export async function makeSession(file,threads){
 ort.env.wasm.numThreads=threads; ort.env.wasm.proxy=false;
 const t=performance.now();
 const s=await ort.InferenceSession.create(fs.readFileSync(M+file),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 return {s,ms:performance.now()-t};
}
// box prefilter (entier) puis bilinéaire -> tenseur float32 NCHW
export function boxDown(src,sw,sh,k){
 const w=Math.floor(sw/k),h=Math.floor(sh/k),out=new Uint8ClampedArray(w*h*4),inv=1/(k*k);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0;
  for(let j=0;j<k;j++){let o=((y*k+j)*sw+x*k)*4;for(let i=0;i<k;i++,o+=4){r+=src[o];g+=src[o+1];b+=src[o+2]}}
  const p=(y*w+x)*4;out[p]=r*inv;out[p+1]=g*inv;out[p+2]=b*inv;out[p+3]=255}
 return {data:out,w,h};
}
// redimensionne en (dw,dh) et écrit dans dst (Float32Array NCHW de taille 3*PW*PH), région dw×dh dans un plan PW×PH
export function toTensor(src,sw,sh,dw,dh,mean,std,dst,PW,PH){
 let d=src,w=sw,h=sh;
 const k=Math.floor(Math.max(sw/dw,sh/dh)); if(k>=2){const r=boxDown(src,sw,sh,k);d=r.data;w=r.w;h=r.h}
 const plane=PW*PH,xs=new Int32Array(dw),xf=new Float32Array(dw);
 for(let x=0;x<dw;x++){let fx=Math.max(0,(x+0.5)*w/dw-0.5);let x0=Math.min(w-1,Math.floor(fx));xs[x]=x0;xf[x]=Math.min(1,fx-x0)}
 const sc=[1/(255*std[0]),1/(255*std[1]),1/(255*std[2])],of=[mean[0]/std[0],mean[1]/std[1],mean[2]/std[2]];
 for(let y=0;y<dh;y++){let fy=Math.max(0,(y+0.5)*h/dh-0.5);const y0=Math.min(h-1,Math.floor(fy)),y1=Math.min(h-1,y0+1),wy=Math.min(1,fy-y0);
  for(let x=0;x<dw;x++){const x0=xs[x],x1=Math.min(w-1,x0+1),wx=xf[x];
   const a=(y0*w+x0)*4,b=(y0*w+x1)*4,c=(y1*w+x0)*4,e=(y1*w+x1)*4;
   for(let ch=0;ch<3;ch++){const top=d[a+ch]*(1-wx)+d[b+ch]*wx,bot=d[c+ch]*(1-wx)+d[e+ch]*wx;
    dst[ch*plane+y*PW+x]=(top*(1-wy)+bot*wy)*sc[ch]-of[ch]}}}
}
// masque float (mw×mh, région utile cw×ch) -> alpha de l'image RGBA (sw×sh), bilinéaire. f: valeur->0..255
export function maskToAlpha(mask,mw,mh,cw,ch,rgba,sw,sh,f){
 const xs=new Int32Array(sw),xf=new Float32Array(sw);
 for(let x=0;x<sw;x++){let fx=Math.max(0,(x+0.5)*cw/sw-0.5);let x0=Math.min(cw-1,Math.floor(fx));xs[x]=x0;xf[x]=Math.min(1,fx-x0)}
 for(let y=0;y<sh;y++){let fy=Math.max(0,(y+0.5)*ch/sh-0.5);const y0=Math.min(ch-1,Math.floor(fy)),y1=Math.min(ch-1,y0+1),wy=Math.min(1,fy-y0);
  for(let x=0;x<sw;x++){const x0=xs[x],x1=Math.min(cw-1,x0+1),wx=xf[x];
   const t=mask[y0*mw+x0]*(1-wx)+mask[y0*mw+x1]*wx,b=mask[y1*mw+x0]*(1-wx)+mask[y1*mw+x1]*wx;
   rgba[(y*sw+x)*4+3]=f(t*(1-wy)+b*wy)}}
}
const clamp=v=>v<0?0:v>255?255:v;
// pipeline un-pas ; retourne temps pre/inf/post en ms
export async function runModel(cfg,sess,rgba,sw,sh,opt={}){
 const T={};let t=performance.now();
 if(cfg.kind==='sam'){
  const L=1024,sc=L/Math.max(sw,sh),dw=Math.round(sw*sc),dh=Math.round(sh*sc);
  const buf=new Float32Array(3*L*L);
  toTensor(rgba,sw,sh,dw,dh,[0.485,0.456,0.406],[0.229,0.224,0.225],buf,L,L);
  T.pre=performance.now()-t;t=performance.now();
  if(!opt.embed){ // encodeur
   const o=await sess.enc.run({pixel_values:new ort.Tensor('float32',buf,[1,3,L,L])});
   T.enc=performance.now()-t;opt.embed=o;t=performance.now();
  }
  const pts=opt.points||[[sw/2,sh/2]];
  const pa=new Float32Array(pts.length*2);pts.forEach((p,i)=>{pa[2*i]=p[0]*sc;pa[2*i+1]=p[1]*sc});
  const lab=new BigInt64Array(pts.length).fill(1n);
  const o2=await sess.dec.run({input_points:new ort.Tensor('float32',pa,[1,1,pts.length,2]),input_labels:new ort.Tensor('int64',lab,[1,1,pts.length]),image_embeddings:opt.embed.image_embeddings,image_positional_embeddings:opt.embed.image_positional_embeddings});
  T.dec=performance.now()-t;t=performance.now();
  const iou=o2.iou_scores.data;let bi=0;for(let i=1;i<iou.length;i++)if(iou[i]>iou[bi])bi=i;
  const pm=o2.pred_masks.data,m=pm.subarray(bi*65536,(bi+1)*65536);
  maskToAlpha(m,256,256,Math.round(dw/4),Math.round(dh/4),rgba,sw,sh,v=>clamp(128+v*40));
  T.post=performance.now()-t;T.inf=T.enc!==undefined?T.enc+T.dec:T.dec;T.iou=Array.from(iou);T.bi=bi;
  T.total=T.pre+T.inf+T.post;return T;
 }
 let dw,dh;
 if(cfg.kind==='fixed'){dw=cfg.w;dh=cfg.h}else{const s=512/Math.min(sw,sh);dw=Math.max(32,Math.round(sw*s/32)*32);dh=Math.max(32,Math.round(sh*s/32)*32)}
 const buf=new Float32Array(3*dw*dh);
 toTensor(rgba,sw,sh,dw,dh,cfg.mean,cfg.std,buf,dw,dh);
 T.pre=performance.now()-t;t=performance.now();
 const out=await sess.s.run({[sess.s.inputNames[0]]:new ort.Tensor('float32',buf,[1,3,dh,dw])});
 T.inf=performance.now()-t;t=performance.now();
 const o=out[sess.s.outputNames[0]],md=o.data;
 let f;
 if(cfg.minmax){let mn=Infinity,mx=-Infinity;for(let i=0;i<md.length;i++){const v=md[i];if(v<mn)mn=v;if(v>mx)mx=v}const r=255/(mx-mn||1);f=v=>clamp((v-mn)*r)}
 else f=v=>clamp(v*255);
 const od=o.dims;maskToAlpha(md,od[od.length-1],od[od.length-2],od[od.length-1],od[od.length-2],rgba,sw,sh,f);
 T.post=performance.now()-t;T.total=T.pre+T.inf+T.post;return T;
}
export const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)]};
