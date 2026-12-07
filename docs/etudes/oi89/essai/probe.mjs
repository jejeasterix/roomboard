import * as ort from 'onnxruntime-web';
import fs from 'fs';
ort.env.wasm.numThreads=1;
console.log('ort', ort.env.versions, 'simd', ort.env.wasm.simd);
const M='../models/';
for(const f of ['u2netp.onnx','modnet/onnx/model_quantized.onnx','modnet/onnx/model_fp16.onnx','slimsam/onnx/vision_encoder_quantized.onnx','slimsam/onnx/prompt_encoder_mask_decoder_quantized.onnx']){
 try{const t=Date.now();const s=await ort.InferenceSession.create(fs.readFileSync(M+f),{executionProviders:['wasm']});
 console.log(f,Date.now()-t,'ms in',s.inputNames,'out',s.outputNames);}catch(e){console.log(f,'ERR',String(e).slice(0,200))}
}
