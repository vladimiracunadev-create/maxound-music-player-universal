// The extension is only an import candidate, not proof of codec support.
export const AUDIO_EXTENSIONS=Object.freeze(['mp3','mp2','mp1','mpa','wav','wave','bwf','rf64','flac','aac','adts','m4a','m4b','mp4','ogg','oga','opus','spx','aif','aiff','aifc','alac','caf','mka','mkv','webm','wma','asf','ape','wv','tta','ac3','eac3','dts','dsf','dff','amr','awb','au','snd','mpc','ra','voc','3gp','3g2']);
export const AUDIO_ACCEPT='audio/*,'+AUDIO_EXTENSIONS.map(x=>'.'+x).join(',');
export const isAudioCandidate=file=>Boolean(file&&(/^audio\//i.test(file.type||'')||AUDIO_EXTENSIONS.includes((file.name||'').split('.').at(-1).toLowerCase())));
