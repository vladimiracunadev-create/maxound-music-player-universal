import http from 'node:http';
import {stat,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../www/',import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.map':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.wasm':'application/wasm','.woff2':'font/woff2'};
const port=Number(process.env.PORT??4173);
const base={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
// Local development server for www/: GET/HEAD only, no directory listing, no paths outside www/.
const server=http.createServer(async(req,res)=>{
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{...base,Allow:'GET, HEAD','Content-Type':'text/plain; charset=utf-8'});res.end('Method not allowed');return}
 let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400,{...base,'Content-Type':'text/plain; charset=utf-8'});res.end('Bad request');return}
 try{const file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));if(pathname.includes('\0')||!file.startsWith(root+path.sep)||!(await stat(file)).isFile())throw Error('not found');const body=await readFile(file);res.writeHead(200,{...base,'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Length':body.length,'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:body)}
 catch{res.writeHead(404,{...base,'Content-Type':'text/plain; charset=utf-8'});res.end(req.method==='HEAD'?undefined:'Not found')}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Maxound: el puerto '+port+' está en uso. Usa PORT=<puerto> node scripts/serve.mjs':e.message);process.exit(1)});
server.listen(port,'127.0.0.1',()=>console.log('Maxound: http://localhost:'+server.address().port));
