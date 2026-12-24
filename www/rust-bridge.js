// Tauri injects this API only in the installed desktop application.
export const rustHost=typeof globalThis.__TAURI__?.core?.invoke==='function';
export async function rustInvoke(command,args={}){
  if(!rustHost)throw new Error('El motor Rust de escritorio no está disponible en esta edición.');
  try{return await globalThis.__TAURI__.core.invoke(command,args)}
  catch(error){throw error instanceof Error?error:new Error(String(error))}
}
export const nativeStore=store=>rustHost&&['playlists','settings'].includes(store);
