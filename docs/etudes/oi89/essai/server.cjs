const http=require('http'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'web'),iso=process.argv[3]==='iso';
http.createServer((req,res)=>{const u=new URL(req.url,'http://x');let f=path.join(root,u.pathname==='/'?'index.html':u.pathname);
 if(!f.startsWith(root)||!fs.existsSync(f)){res.writeHead(404);return res.end()}
 const ext=path.extname(f);const ct={'.html':'text/html','.mjs':'text/javascript','.wasm':'application/wasm'}[ext]||'application/octet-stream';
 const h={'Content-Type':ct};if(iso){h['Cross-Origin-Opener-Policy']='same-origin';h['Cross-Origin-Embedder-Policy']='require-corp'}
 res.writeHead(200,h);fs.createReadStream(f).pipe(res)}).listen(+process.argv[2],'127.0.0.1');
