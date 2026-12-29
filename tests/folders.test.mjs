import test from 'node:test';import assert from 'node:assert/strict';
import {folderLevels,folderBase,folderRoot,folderOrder,folderParts} from '../www/library.js';
const t=(id,folder,track=0)=>({id,title:'T'+id,folder,track});
const lib=[t(1,'/home/ana/Música/Rock/Soda/Canción animal',2),t(2,'/home/ana/Música/Rock/Soda/Canción animal',1),t(3,'/home/ana/Música/Rock/Los Prisioneros'),t(4,'/home/ana/Música/Pop'),t(5,'/home/ana/Música')];
test('la raíz común queda como nivel 1 con todas las canciones',()=>{const L=folderLevels(lib);assert.equal(L[0].length,1);assert.equal(L[0][0].name,'Música');assert.equal(L[0][0].tracks.length,5);assert.equal(folderRoot(lib),'home/ana')});
test('cada nivel contiene todo lo que está debajo y baja o se mantiene',()=>{const L=folderLevels(lib);assert.deepEqual(L[1].map(g=>[g.key,g.tracks.length]),[['Música/Pop',1],['Música/Rock',3]]);assert.deepEqual(L[2].map(g=>g.key),['Música/Rock/Los Prisioneros','Música/Rock/Soda']);assert.equal(L[3][0].key,'Música/Rock/Soda/Canción animal');for(let d=1;d<L.length;d++)assert.ok(L[d].reduce((s,g)=>s+g.tracks.length,0)<=L[d-1].reduce((s,g)=>s+g.tracks.length,0))});
test('subcarpetas contadas',()=>{const L=folderLevels(lib);assert.equal(L[0][0].subfolders,2);assert.equal(L[1][1].subfolders,2)});
test('raíces distintas (Android) quedan como varias carpetas de nivel 1',()=>{const a=[t(1,'Music/Rock/'),t(2,'Download/')];assert.equal(folderBase(a),0);assert.deepEqual(folderLevels(a)[0].map(g=>g.key),['Download','Music'])});
test('rutas de Windows y sin carpeta',()=>{assert.deepEqual(folderParts('C:\\Users\\a\\Music'),['C:','Users','a','Music']);assert.deepEqual(folderParts(''),['Importados'])});
test('la base fija evita que la búsqueda cambie las claves',()=>{const base=folderBase(lib);const only=folderLevels(lib.filter(x=>x.id===3),base);assert.equal(only[0][0].key,'Música');assert.equal(only[2][0].key,'Música/Rock/Los Prisioneros')});
test('orden por carpeta y pista',()=>assert.deepEqual(folderOrder(lib).map(x=>x.id),[5,4,3,2,1]));
test('duración total de una carpeta, en cualquier nivel',async()=>{
  const {totalDuration,folderLevels}=await import('../www/library.js');
  assert.equal(totalDuration([]),'');
  assert.equal(totalDuration([{duration:30}]),'30 s');
  assert.equal(totalDuration([{duration:200},{duration:250},{duration:NaN}]),'7 min 30 s');
  assert.equal(totalDuration(Array.from({length:40},()=>({duration:200}))),'2 h 13 min 20 s');
  // Bibliotecas grandes: 1000 canciones de 4 min = 2 d 18 h 40 min 00 s.
  assert.equal(totalDuration(Array.from({length:1000},()=>({duration:240}))),'2 d 18 h 40 min 00 s');
  assert.equal(totalDuration([{duration:86400}]),'1 d 00 h 00 min 00 s');
  assert.equal(totalDuration([{duration:90061.4}]),'1 d 01 h 01 min 01 s');
  const ts=[{folder:'M/Rock/A',duration:600},{folder:'M/Rock/B',duration:1200},{folder:'M/Pop',duration:60}];
  const [l1,l2]=folderLevels(ts,0);
  assert.equal(totalDuration(l1[0].tracks),'31 min 00 s');
  assert.equal(totalDuration(l2.find(g=>g.name==='Rock').tracks),'30 min 00 s');
});
