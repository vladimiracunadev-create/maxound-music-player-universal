// Copies the native Capacitor sources and patches the generated platform projects.
// Idempotent: every entry is checked individually, so re-running after an update
// adds only what is missing and never duplicates permissions, services or overrides.
import {readFile,writeFile,copyFile,readdir,mkdir,access,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
const target=process.argv[2];
const fail=message=>{throw new Error(message)};
async function copyAll(from,to){
 await mkdir(to,{recursive:true});
 for(const entry of await readdir(from,{withFileTypes:true}))if(entry.isFile()&&!entry.name.startsWith('.'))await copyFile(path.join(from,entry.name),path.join(to,entry.name));
}
// Copies a resource tree, overwriting files with the same name.
async function copyTree(from,to){
 await mkdir(to,{recursive:true});
 for(const entry of await readdir(from,{withFileTypes:true})){
  const a=path.join(from,entry.name),b=path.join(to,entry.name);
  if(entry.isDirectory())await copyTree(a,b);else if(entry.isFile())await copyFile(a,b);
 }
}
// Inserts `snippet` immediately before the LAST occurrence of `marker`.
function insertBeforeLast(text,marker,snippet,file){
 const at=text.lastIndexOf(marker);
 if(at<0)fail(`${file}: no se encontró ${marker}`);
 return text.slice(0,at)+snippet+text.slice(at);
}
if(target==='android'){
 const base='android/app/src/main/java/cl/maxound/player';
 await access('android/app/src/main').catch(()=>fail('No existe android/. Ejecuta primero: pnpm exec cap add android'));
 await copyAll('native/android',base);
 // Maxound launcher icons (adaptive, round, monochrome) and launch screen. The template's splash.png
 // files are removed because drawable/splash.xml replaces them (same resource name).
 const res='android/app/src/main/res';
 for(const dir of await readdir(res,{withFileTypes:true}))if(dir.isDirectory()&&dir.name.startsWith('drawable'))await rm(path.join(res,dir.name,'splash.png'),{force:true});
 await copyTree('native/android/res',res);
 const main=path.join(base,'MainActivity.java');
 let text=await readFile(main,'utf8');
 if(!text.includes('registerPlugin(MaxoundNativePlugin.class)')){
  if(/void\s+onCreate\s*\(/.test(text))fail(`${main} ya define onCreate; añade registerPlugin(MaxoundNativePlugin.class) antes de super.onCreate(...) manualmente.`);
  const patched=text.replace(/extends\s+BridgeActivity\s*\{/,'extends BridgeActivity {\n  @Override public void onCreate(android.os.Bundle state) { registerPlugin(MaxoundNativePlugin.class); super.onCreate(state); }\n');
  if(patched===text)fail(`${main}: no se encontró "extends BridgeActivity {"; registra MaxoundNativePlugin manualmente.`);
  await writeFile(main,patched);
 }
 const manifest='android/app/src/main/AndroidManifest.xml';let xml=await readFile(manifest,'utf8');
 const permissions=[
  ['android.permission.READ_MEDIA_AUDIO',''],
  ['android.permission.READ_EXTERNAL_STORAGE',' android:maxSdkVersion="32"'],
  ['android.permission.POST_NOTIFICATIONS',''],
  ['android.permission.FOREGROUND_SERVICE',''],
  ['android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',''],
  ['android.permission.FOREGROUND_SERVICE_DATA_SYNC',''],
  ['android.permission.WAKE_LOCK','']
 ];
 for(const [name,extra] of permissions)if(!xml.includes(`"${name}"`))xml=xml.replace(/(\n?[ \t]*)<application\b/,`$1<uses-permission android:name="${name}"${extra} />$1<application`);
 const services=[['.PlaybackService','mediaPlayback'],['.ScanService','dataSync']];
 for(const [name,type] of services)if(!xml.includes(`android:name="${name}"`))xml=insertBeforeLast(xml,'</application>',`    <service android:name="${name}" android:exported="false" android:foregroundServiceType="${type}" />\n    `,manifest);
 await writeFile(manifest,xml);console.log('Plugin y servicios Android copiados y registrados.');
}else if(target==='ios'){
 const base='ios/App/App';await access(base).catch(()=>fail('No existe ios/App/App. Ejecuta primero: pnpm exec cap add ios'));
 await copyAll('native/ios',base);
 const plist=path.join(base,'Info.plist');let s=await readFile(plist,'utf8');
 if(!s.includes('<key>UIBackgroundModes</key>'))s=insertBeforeLast(s,'</dict>','\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>audio</string>\n\t</array>\n',plist);
 else if(!/<key>UIBackgroundModes<\/key>\s*<array>[\s\S]*?<string>audio<\/string>[\s\S]*?<\/array>/.test(s))s=s.replace(/(<key>UIBackgroundModes<\/key>\s*<array>)/,'$1\n\t\t<string>audio</string>');
 await writeFile(plist,s);
 const sb=path.join(base,'Base.lproj/Main.storyboard');let storyboard=await readFile(sb,'utf8');
 if(!storyboard.includes('customClass="MaxoundBridgeViewController"')){
  const patched=storyboard.replace(/customClass="CAPBridgeViewController"\s+customModule="Capacitor"/,'customClass="MaxoundBridgeViewController" customModule="App" customModuleProvider="target"');
  if(patched===storyboard)console.warn(`Aviso: ${sb} no contiene CAPBridgeViewController; asigna MaxoundBridgeViewController en Xcode.`);
  else await writeFile(sb,patched);
 }
 console.log('Archivos Swift copiados. En Xcode, añádelos al target App y confirma la clase del controlador principal. Consulta docs/MOBILE_SETUP.md.');
}else fail('Indica android o ios');
