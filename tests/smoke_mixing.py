"""Browser integration smoke test; run with a real Chromium, server and ffmpeg."""
import os, tempfile, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory(prefix="maxound-mix-") as work:
    files=[]
    for filename,hz,title in [('a.mp3',330,'A - tono de prueba'),('b.mp3',550,'B - tono de prueba')]:
        path=Path(work)/filename;files.append(str(path))
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','lavfi','-i',f'sine=frequency={hz}:duration=16','-metadata',f'title={title}','-y',str(path)],check=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
        ctx=browser.new_context(viewport={'width':1200,'height':800})
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script("""(() => {
          window.__testMedia = [];
          const C = window.AudioContext || window.webkitAudioContext;
          if(C){
            const orig=C.prototype.createMediaElementSource;
            C.prototype.createMediaElementSource=function(media){
              window.__testMedia.push(media);return orig.call(this,media);
            };
          }
        })()""")
        page.goto(os.environ.get('MAXOUND_URL','http://127.0.0.1:4173/'))
        page.locator('#fileInput').set_input_files(files)
        expect(page.locator('#viewCount')).to_have_text('2 canciones',timeout=20000)
        page.locator('#mixOpen').click()
        page.locator('#dialogContent select').first.select_option('crossfade')
        page.locator('#mixSeconds').fill('6')
        page.get_by_role('button',name='Aplicar').click()
        expect(page.locator('#mixOpen')).to_contain_text('Mezcla 6 s')
        page.locator('.track-title').first.click()
        expect(page.locator('#play')).to_have_attribute('aria-label','Pausar')
        expect(page.locator('#mixInfo')).to_be_visible(timeout=18000)
        assert page.evaluate('window.__testMedia.filter(a=>!a.paused).length')==2
        expect(page.locator('#miniTitle')).to_have_text('B - tono de prueba')
        def seconds():
            h,m,s=map(int,page.locator('#sessionElapsed').inner_text().split(':'))
            return h*3600+m*60+s
        before=seconds()
        page.locator('#play').click()
        expect(page.locator('#play')).to_have_attribute('aria-label','Reproducir')
        assert page.evaluate('window.__testMedia.every(a=>a.paused)')
        page.wait_for_timeout(1100)
        assert seconds()==before
        page.locator('#play').click()
        page.wait_for_timeout(1200)
        assert seconds()<=before+2, "session must not double count the overlap"
        page.locator('#sessionReset').click()
        expect(page.locator('#sessionElapsed')).to_have_text('00:00:00')
        expect(page.locator('#mixInfo')).to_be_hidden(timeout=12000)
        assert not errors, errors
        browser.close()
        print("PASS: browser crossfade, simultaneous audio decks, pause/resume, cumulative timer")
