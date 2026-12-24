from playwright.sync_api import sync_playwright, expect
import os, tempfile, subprocess
from pathlib import Path
fixtures=Path(tempfile.mkdtemp(prefix="maxound-smoke-"))
for name,freq,title,track in [("one",440,"Canción de prueba","2/3"),("two",550,"Segundo tono","1/3")]:
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-f","lavfi","-i",f"sine=frequency={freq}:duration=8","-metadata",f"title={title}","-metadata","artist=Prueba","-metadata","album=Demo","-metadata",f"track={track}","-y",str(fixtures/f"{name}.mp3")],check=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    ctx=browser.new_context(viewport={'width':1280,'height':800})
    page=ctx.new_page(); errs=[]
    page.on('pageerror',lambda e:errs.append(str(e)))
    page.goto('http://127.0.0.1:4173/')
    expect(page.locator('#viewTitle')).to_have_text('Canciones')
    page.locator('#fileInput').set_input_files([str(fixtures/'one.mp3'),str(fixtures/'two.mp3')])
    expect(page.locator('#viewCount')).to_have_text('2 canciones',timeout=20000)
    expect(page.locator('.track-name').first).to_have_text('Canción de prueba')
    page.locator('.track-title').first.click()
    expect(page.locator('#play')).to_have_attribute('aria-label','Pausar',timeout=8000)
    page.wait_for_timeout(1300)
    assert page.locator('#elapsed').inner_text()!='0:00'
    def session_seconds():
        h,m,s=map(int,page.locator('#sessionElapsed').inner_text().split(':'))
        return 3600*h+60*m+s
    assert session_seconds()>=1
    page.locator('#play').click()
    expect(page.locator('#play')).to_have_attribute('aria-label','Reproducir')
    paused=session_seconds()
    page.wait_for_timeout(1200)
    assert session_seconds()==paused
    page.locator('#play').click()
    page.wait_for_timeout(1200)
    assert session_seconds()>paused
    before_next=session_seconds()
    page.locator('#next').click()
    expect(page.locator('#miniTitle')).to_have_text('Segundo tono')
    assert session_seconds()>=before_next
    page.locator('#sessionReset').click()
    expect(page.locator('#sessionElapsed')).to_have_text('00:00:00')
    expect(page.locator('#play')).to_have_attribute('aria-label','Pausar')
    page.locator('#play').click()
    expect(page.locator('#play')).to_have_attribute('aria-label','Reproducir')
    page.locator('#eqOpen').click(); page.locator('#dialogContent select').select_option(label='Graves');page.locator('#dialog button[value=cancel]').click()
    page.locator('.trackrow button[aria-label^=Favorito]').first.click()
    page.locator('nav button[data-view=favorites]').click()
    expect(page.locator('#viewCount')).to_have_text('1 canciones')
    page.locator('nav button[data-view=playlists]').click();page.locator('#newPlaylist').click();page.locator('#dialogContent input').fill('Mi lista');page.locator('#dialogContent button').click()
    expect(page.locator('.group-card strong')).to_have_text('Mi lista')
    page.locator('nav button[data-view=tracks]').click();page.locator('.trackrow button[aria-label^=Opciones]').first.click();page.get_by_role('button',name='Agregar a una lista').click();page.get_by_role('button',name='Mi lista').click()
    page.locator('nav button[data-view=playlists]').click();page.locator('.group-card').click();expect(page.locator('#viewCount')).to_have_text('1 canciones')
    page.reload();expect(page.locator('#viewCount')).to_have_text('2 canciones',timeout=10000)
    page.locator('nav button[data-view=albums]').click();expect(page.locator('.group-card strong')).to_have_text('Demo')
    page.locator('.group-card').click();expect(page.locator('.track-name').first).to_have_text('Segundo tono')
    page.locator('#search').fill('inexistente');expect(page.locator('.empty h2')).to_have_text('Sin coincidencias')
    page.locator('#search').fill('');page.locator('nav button[data-view=tracks]').click()
    page.locator('#fileInput').set_input_files(str(fixtures/'one.mp3'))
    expect(page.locator('#status')).to_contain_text('Omitidas: 1')
    page.screenshot(path=str(fixtures/'desktop.png'))
    page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(fixtures/'mobile.png'))
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'horizontal overflow'
    page.evaluate('navigator.serviceWorker.ready.then(() => true)')
    ctx.set_offline(True);page.reload();expect(page.locator('#viewCount')).to_have_text('2 canciones',timeout=10000)
    assert not errs,errs
    print('PASS: import MP3, ID3, playback, pause, EQ, favorites, playlist, persistence, album order, search, duplicate, mobile layout, offline')
    browser.close()
