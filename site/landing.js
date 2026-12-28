// Landing page: real download links from the latest GitHub release, a recommended
// card for the visitor's system and the three-views switcher. Works without JS too
// (every button falls back to the Releases page).
const REPO = 'vladimiracunadev-create/maxound-music-player-universal';
const MATCH = {
  apk: n => /\.apk$/i.test(n),
  deb: n => /\.deb$/i.test(n),
  rpm: n => /\.rpm$/i.test(n),
  appimage: n => /\.appimage$/i.test(n) && !/linuxdeploy/i.test(n),
  dmg: n => /\.dmg$/i.test(n),
  exe: n => /setup\.exe$/i.test(n) || /\.exe$/i.test(n),
  msi: n => /\.msi$/i.test(n),
  pdf: n => /\.pdf$/i.test(n),
};
const mb = b => (b / 1048576).toFixed(1).replace('.', ',') + ' MB';

function detectOS() {
  const ua = navigator.userAgent || '';
  if (/CrOS/.test(ua)) return 'chromeos';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh|Mac OS X/.test(ua)) return 'mac';
  if (/Linux/.test(ua)) return 'linux';
  return null;
}

function recommend() {
  const os = detectOS();
  if (!os) return;
  const card = document.querySelector(`.dl[data-os="${os}"]`);
  if (!card) return;
  card.classList.add('recommended');
  card.parentElement.prepend(card);
  const names = { android: 'Android', chromeos: 'Chromebook', windows: 'Windows', mac: 'macOS', linux: 'Linux', ios: 'iPhone o iPad' };
  const primary = document.querySelector('[data-primary-download]');
  const first = card.querySelector('.btn-primary');
  if (primary && first) {
    primary.textContent = 'Descargar para ' + names[os];
    primary.href = first.getAttribute('href').startsWith('app/') ? '#descargar' : first.href;
    if (first.dataset.asset) primary.dataset.asset = first.dataset.asset;
  }
  const note = document.querySelector('[data-os-note]');
  if (note) note.textContent = 'Detectamos ' + names[os] + '. También funciona en Android, Chromebook, Windows, macOS, Linux, iPhone y iPad.';
}

async function releases() {
  const note = document.querySelector('[data-release-note]');
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status);
    const rel = await r.json();
    const version = String(rel.tag_name || '').replace(/^v/, '');
    for (const el of document.querySelectorAll('[data-version]')) el.textContent = version;
    for (const link of document.querySelectorAll('[data-asset]')) {
      const asset = (rel.assets || []).find(a => MATCH[link.dataset.asset]?.(a.name));
      if (!asset) continue;
      link.href = asset.browser_download_url;
      link.setAttribute('download', '');
      link.title = asset.name + ' · ' + mb(asset.size);
      if (link.classList.contains('btn-primary') && link.closest('.dl')) {
        let s = link.parentElement.querySelector('small.size');
        if (!s) { s = document.createElement('small'); s.className = 'size'; link.after(s); }
        s.textContent = asset.name + ' · ' + mb(asset.size);
      }
    }
    if (note) {
      const date = rel.published_at ? new Date(rel.published_at).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      note.textContent = `Versión ${version}${date ? ', publicada el ' + date : ''}.`;
    }
  } catch {
    if (note) note.textContent = 'Si un botón no descarga, abre la página de versiones de GitHub.';
  }
}

function views() {
  const data = {
    sencilla: ['screenshots/movil-vista-sencilla.jpg', 'Sencilla', 'Un reproductor clásico en toda la app: biblioteca, canción y controles. Sin contadores, velocidad ni ajustes técnicos a la vista.'],
    completa: ['screenshots/movil-canciones.jpg', 'Completa', 'Todas las funciones a mano: contador de ejercicio, velocidad, BPM, modos de escucha, transiciones y accesos rápidos.'],
    avanzada: ['screenshots/movil-vista-avanzada.jpg', 'Avanzada', 'Todos los controles en pantalla: transición y velocidad de un toque, ecualizador, modos y cola, más datos en vivo en la visualización.'],
  };
  const img = document.getElementById('viewShot'), text = document.getElementById('viewText');
  for (const b of document.querySelectorAll('.view-tabs button')) {
    b.addEventListener('click', () => {
      const [src, title, body] = data[b.dataset.view];
      for (const o of document.querySelectorAll('.view-tabs button')) { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-selected', String(on)); }
      img.src = src; img.alt = 'Vista ' + title.toLowerCase() + ' en el celular';
      text.querySelector('h3').textContent = title; text.querySelector('p').textContent = body;
    });
  }
}

recommend();
views();
releases();
