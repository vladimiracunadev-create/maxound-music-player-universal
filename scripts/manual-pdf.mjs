// Builds the downloadable user guide: docs/USER_GUIDE.md → docs/Maxound-Manual-de-usuario.pdf
// with a cover page, table of contents and every screenshot. Needs Google Chrome.
//   node scripts/manual-pdf.mjs [chrome-binary]
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const chrome=process.argv[2]||process.env.CHROME||'google-chrome';
const version=(await readFile(path.join(root,'VERSION'),'utf8')).trim();
const md=await readFile(path.join(root,'docs/USER_GUIDE.md'),'utf8');
const icon=await readFile(path.join(root,'assets/brand/maxound-icon.svg'),'utf8');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const slug=h=>h.trim().toLowerCase().replace(/[^\p{L}\p{N}\- ]/gu,'').replace(/ /g,'-');
// Inline markdown: code, links, autolinks, bold, italics. Raw inline HTML passes through.
function inline(s){
 const codes=[];s=s.replace(/`([^`]+)`/g,(_,c)=>{codes.push('<code>'+esc(c)+'</code>');return '\u0000'+(codes.length-1)+'\u0000'});
 s=s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(_,t,u)=>`<a href="${u}">${t}</a>`).replace(/<(https?:\/\/[^>\s]+)>/g,'<a href="$1">$1</a>');
 s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g,'$1<em>$2</em>');
 return s.replace(/\u0000(\d+)\u0000/g,(_,i)=>codes[i]);
}
function render(src){
 const lines=src.split('\n'),out=[];let i=0;
 const listBlock=(ordered)=>{const re=ordered?/^(\s*)\d+\.\s+(.*)$/:/^(\s*)[-*]\s+(.*)$/;const items=[];while(i<lines.length&&(re.test(lines[i])||(/^\s{2,}\S/.test(lines[i])&&items.length))){const m=lines[i].match(re);if(m&&m[1].length<2)items.push([m[2]]);else items[items.length-1].push(lines[i].trim());i++}
  return `<${ordered?'ol':'ul'}>`+items.map(([first,...rest])=>{const sub=rest.filter(r=>/^[-*]\s/.test(r));const more=rest.filter(r=>!/^[-*]\s/.test(r));return '<li>'+inline([first,...more].join(' '))+(sub.length?'<ul>'+sub.map(r=>'<li>'+inline(r.replace(/^[-*]\s+/,''))+'</li>').join('')+'</ul>':'')+'</li>'}).join('')+`</${ordered?'ol':'ul'}>`};
 while(i<lines.length){
  const L=lines[i];
  if(!L.trim()){i++;continue}
  if(/^---+\s*$/.test(L)){out.push('<hr>');i++;continue}
  let m=L.match(/^(#{1,4})\s+(.*)$/);if(m){const n=m[1].length;out.push(`<h${n} id="${slug(m[2])}">${inline(m[2])}</h${n}>`);i++;continue}
  if(/^\*\*Contenido:\*\*/.test(L)){i++;continue}
  if(/^\s*</.test(L)){const block=[];while(i<lines.length&&lines[i].trim())block.push(lines[i++]);out.push(block.join('\n'));continue}
  if(/^>/.test(L)){const q=[];while(i<lines.length&&/^>/.test(lines[i]))q.push(lines[i++].replace(/^>\s?/,''));out.push('<blockquote>'+inline(q.join(' '))+'</blockquote>');continue}
  if(/^\|/.test(L)){const rows=[];while(i<lines.length&&/^\|/.test(lines[i]))rows.push(lines[i++]);const cells=r=>r.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());const head=cells(rows[0]);out.push('<table><thead><tr>'+head.map(c=>'<th>'+inline(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(2).map(r=>'<tr>'+cells(r).map(c=>'<td>'+inline(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>');continue}
  if(/^\s*\d+\.\s/.test(L)){out.push(listBlock(true));continue}
  if(/^\s*[-*]\s/.test(L)){out.push(listBlock(false));continue}
  const p=[];while(i<lines.length&&lines[i].trim()&&!/^(#|\||>|\s*[-*]\s|\s*\d+\.\s|\s*<|---)/.test(lines[i]))p.push(lines[i++]);out.push('<p>'+inline(p.join(' '))+'</p>');
 }
 return out.join('\n');
}
const rest=md.replace(/^# .*\n/,''),cut=rest.search(/^## /m);
const intro=render(rest.slice(0,cut)),body=render(rest.slice(cut));
const toc=[...md.matchAll(/^## (.*)$/gm)].map(m=>`<li><a href="#${slug(m[1])}">${esc(m[1])}</a></li>`).join('');
const date=new Date().toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric'});
const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><base href="${pathToFileURL(path.join(root,'docs'))}/">
<title>Manual de usuario · Maxound ${version}</title><style>
@page{size:A4;margin:16mm 15mm 18mm}@page cover{margin:0}
body{font:10.5pt/1.55 "Noto Sans","Segoe UI",Helvetica,Arial,sans-serif;color:#1b2430;margin:0}
.cover{page:cover;box-sizing:border-box;width:210mm;height:296mm;overflow:hidden;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;background:radial-gradient(circle at 30% 20%,#68e5bf33,transparent 45%),radial-gradient(circle at 80% 85%,#7a6cff2e,transparent 45%),#0a0f18;color:#eef3fb;margin:0;padding:0 20mm;page-break-after:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.cover svg{width:46mm;height:46mm;margin-bottom:10mm}.cover h1{font-size:34pt;margin:0;letter-spacing:-.02em}.cover .v{font-size:15pt;color:#8ff7d6;margin:4mm 0 12mm}.cover p{color:#b9c5d6;max-width:130mm;font-size:12pt}.cover .meta{margin-top:20mm;font-size:9.5pt;color:#8695aa}
.toc{page-break-after:always}.toc h2{border:0}.toc ol{columns:2;column-gap:12mm;padding-left:0;list-style:none}.toc h2{page-break-before:avoid;margin-top:8mm}.intro p{color:#3d4a5c}.toc li{margin:2.2mm 0}.toc a{color:#1b2430;text-decoration:none}
h2{font-size:17pt;color:#0b6e57;border-bottom:2px solid #68e5bf;padding-bottom:2mm;margin:0 0 4mm;page-break-before:always;page-break-after:avoid}
h3{font-size:12.5pt;color:#1d3c63;margin:6mm 0 2mm;page-break-after:avoid}
p,li{orphans:3;widows:3}a{color:#0b6e57}
table{border-collapse:collapse;width:100%;margin:3mm 0 4mm;page-break-inside:avoid;font-size:9.5pt}th,td{border:1px solid #d3dbe6;padding:1.6mm 2.2mm;vertical-align:top;text-align:left}th{background:#eef6f3;-webkit-print-color-adjust:exact}
td img,p img{max-width:100%;height:auto;border-radius:2.5mm;box-shadow:0 0 0 1px #00000018}
td[align=center],p[align=center]{text-align:center}td sub,p sub{display:block;color:#5c6b80;font-size:8.5pt;margin-top:1mm}
table:has(img){border:0}table:has(img) td{border:0;padding:1mm}
blockquote{margin:3mm 0;padding:2.5mm 4mm;border-left:3px solid #68e5bf;background:#f2faf7;-webkit-print-color-adjust:exact}
code{font:9pt ui-monospace,Menlo,Consolas,monospace;background:#eef1f5;padding:.2mm 1.2mm;border-radius:1mm}
hr{display:none}
</style></head><body>
<section class="cover">${icon}<h1>Manual de usuario</h1><div class="v">Maxound ${version}</div><p>Reproductor de música local, privado y multiplataforma. Sin cuentas, sin streaming y sin telemetría.</p><div class="meta">${date} · vladimiracunadev-create.github.io/maxound-music-player-universal</div></section>
<section class="toc"><div class="intro">${intro}</div><h2>Contenido</h2><ol>${toc}</ol></section>
${body}
</body></html>`;
const tmp=await mkdtemp(path.join(os.tmpdir(),'maxound-pdf-'));
const file=path.join(tmp,'manual.html');await writeFile(file,html);
const out=path.join(root,'docs/Maxound-Manual-de-usuario.pdf');
const r=spawnSync(chrome,['--headless=new','--no-pdf-header-footer','--allow-file-access-from-files',`--user-data-dir=${path.join(tmp,'profile')}`,`--print-to-pdf=${out}`,'--virtual-time-budget=8000',pathToFileURL(file).href],{stdio:'inherit'});
await rm(tmp,{recursive:true,force:true});
if(r.status!==0)throw new Error('Chrome no generó el PDF');
console.log('PDF listo:',path.relative(root,out));
