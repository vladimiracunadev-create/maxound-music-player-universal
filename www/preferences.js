import {visualPrefs,applyTheme} from './themes.js';
export const DEFAULT_PREFERENCES=Object.freeze({id:'preferences',language:'es',theme:'dark',recordHistory:true,rememberPosition:true,showSession:true,uiMode:'full',...visualPrefs()});
export function preferences(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 return {id:'preferences',language:['es','en'].includes(raw.language)?raw.language:'es',theme:['dark','light','system'].includes(raw.theme)?raw.theme:'dark',recordHistory:raw.recordHistory!==false,rememberPosition:raw.rememberPosition!==false,showSession:raw.showSession!==false,uiMode:['simple','full','advanced'].includes(raw.uiMode)?raw.uiMode:'full',...visualPrefs(raw)};
}
export function applyAppearance(p,doc=document){
 doc.documentElement.lang=p.language;
 doc.documentElement.dataset.theme=p.theme;
 applyTheme(p,doc);
 doc.documentElement.classList.toggle('hide-session',!p.showSession);
 doc.documentElement.dataset.ui=p.uiMode||'full';
 const meta=doc.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=(p.theme==='light'||(p.theme==='system'&&globalThis.matchMedia?.('(prefers-color-scheme: light)')?.matches))?'#f5f7fb':'#151b28';
}
