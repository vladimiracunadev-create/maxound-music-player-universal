export const unknown={artist:'Artista desconocido',album:'Álbum desconocido',folder:'Importados'};
export const compare=(a,b)=>String(a??'').localeCompare(String(b??''),'es',{numeric:true,sensitivity:'base'});
export const albumKey=t=>[t.albumArtist||t.artist||unknown.artist,t.album||unknown.album].join('\u001f');
export function filterTracks(tracks,q=''){const query=q.trim().normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();return tracks.filter(t=>[t.title,t.artist,t.album,t.folder].some(v=>String(v??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(query)))}
export function sortTracks(tracks,mode='title'){return [...tracks].sort((a,b)=>({title:()=>compare(a.title,b.title),artist:()=>compare(a.artist,b.artist)||compare(a.title,b.title),album:()=>compare(albumKey(a),albumKey(b))||(a.disc||1)-(b.disc||1)||(a.track||0)-(b.track||0)||compare(a.title,b.title),recent:()=> (b.added||0)-(a.added||0),duration:()=> (a.duration||0)-(b.duration||0)}[mode]||(()=>0))())}
export function groups(tracks,mode){const m=new Map();for(const t of tracks){const key=mode==='albums'?albumKey(t):mode==='artists'?(t.artist||unknown.artist):(t.folder||unknown.folder);if(!m.has(key))m.set(key,{key,title:mode==='albums'?(t.album||unknown.album):key,subtitle:mode==='albums'?(t.albumArtist||t.artist||unknown.artist):'',tracks:[],cover:t.cover||null});const g=m.get(key);g.tracks.push(t);if(!g.cover&&t.cover)g.cover=t.cover}return [...m.values()].sort((a,b)=>compare(a.title,b.title)||compare(a.subtitle,b.subtitle))}
export function shuffle(values,random=Math.random){const result=[...values];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}return result}
export function albumShuffle(tracks,random=Math.random){return shuffle(groups(tracks,'albums'),random).flatMap(g=>sortTracks(g.tracks,'album').map(t=>t.id))}
/** Total running time of a set of tracks: "30 s", "42 min 05 s", "3 h 05 min 12 s", "2 d 03 h 15 min 20 s". */
export function totalDuration(tracks){const total=Math.round(tracks.reduce((a,t)=>a+(Number.isFinite(t?.duration)&&t.duration>0?t.duration:0),0));if(total<=0)return '';const d=Math.floor(total/86400),h=Math.floor(total%86400/3600),m=Math.floor(total%3600/60),s=total%60,p=n=>String(n).padStart(2,'0');return d?d+' d '+p(h)+' h '+p(m)+' min '+p(s)+' s':h?h+' h '+p(m)+' min '+p(s)+' s':m?m+' min '+p(s)+' s':s+' s'}
export function formatTime(s){if(!Number.isFinite(s)||s<0)return '0:00';let n=Math.floor(s);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
export function reconcileQueue(queue,validIds){const ids=new Set(validIds);return queue.filter(id=>ids.has(id))}
export function nextIndex(queue,cursor,direction,repeat){if(!queue.length)return -1;if(direction>0&&repeat==='one')return Math.max(0,cursor);let index=cursor+direction;if(index>=0&&index<queue.length)return index;if(repeat==='all')return index<0?queue.length-1:0;return -1}
// Folder tree by depth. The prefix shared by every track is collapsed into a
// single level-1 root (so "/home/ana/Música/..." starts at "Música"); each
// folder at level N holds every track below it, so counts shrink with depth.
export function folderParts(folder){return String(folder||unknown.folder).split(/[\\/]+/).filter(Boolean)}
export function folderBase(tracks){let common=null;for(const t of tracks){const p=folderParts(t.folder);if(!common){common=p;continue}let i=0;while(i<common.length&&i<p.length&&common[i]===p[i])i++;common=common.slice(0,i);if(!common.length)break}return Math.max(0,(common?.length||0)-1)}
export function folderLevels(tracks,base=folderBase(tracks)){const levels=[];for(const t of tracks){const rel=folderParts(t.folder).slice(base);for(let d=1;d<=rel.length;d++){const m=levels[d-1]||(levels[d-1]=new Map()),key=rel.slice(0,d).join('/');if(!m.has(key))m.set(key,{key,depth:d,name:rel[d-1],path:rel.slice(0,d),tracks:[],folders:new Set()});const g=m.get(key);g.tracks.push(t);if(d<rel.length)g.folders.add(rel[d])}}return levels.map(m=>[...m.values()].map(g=>({...g,subfolders:g.folders.size,folders:undefined})).sort((a,b)=>compare(a.key,b.key)))}
export function folderRoot(tracks,base=folderBase(tracks)){const p=tracks.length?folderParts(tracks[0].folder).slice(0,base):[];return p.join('/')}
export function folderOrder(tracks){return [...tracks].sort((a,b)=>compare(a.folder,b.folder)||(a.disc||1)-(b.disc||1)||(a.track||0)-(b.track||0)||compare(a.title,b.title))}
// Varias carpetas del mismo nivel escuchadas juntas: en el orden de la lista, cada una en su
// orden propio y sin repetir canciones.
export function folderSelection(groups,keys){const want=new Set(keys),seen=new Set(),out=[];for(const g of groups){if(!want.has(g.key))continue;for(const t of folderOrder(g.tracks))if(!seen.has(t.id)){seen.add(t.id);out.push(t)}}return out}
// Ruta de la carpeta de una canción, relativa a la carpeta base de la biblioteca.
export function folderLabel(t,base=0){return t?folderParts(t.folder).slice(base).join(' › '):''}
