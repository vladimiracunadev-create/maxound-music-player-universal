// Assembles the GitHub Pages site: product landing page at the root, the app in
// /app/, product screenshots and the PDF user guide. Output: _site/
//   node scripts/build-site.mjs [outDir]
import {cp,mkdir,rm,readdir,access} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const out=path.resolve(process.argv[2]||path.join(root,'_site'));
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp(path.join(root,'site'),out,{recursive:true});
await cp(path.join(root,'www'),path.join(out,'app'),{recursive:true});
await cp(path.join(root,'docs/img/screenshots'),path.join(out,'screenshots'),{recursive:true});
const pdf=path.join(root,'docs/Maxound-Manual-de-usuario.pdf');
try{await access(pdf);await cp(pdf,path.join(out,'Maxound-Manual-de-usuario.pdf'))}catch{console.warn('Aviso: falta docs/Maxound-Manual-de-usuario.pdf (genera con scripts/manual-pdf.mjs)')}
console.log('Sitio listo en',path.relative(root,out)||out,'·',(await readdir(out)).length,'entradas');
