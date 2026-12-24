"""Recovery regression smoke test. Requires Chromium, Playwright and local server.
Pass two playable MP3s, preferably named A.mp3 and B.mp3, at least 10s long.
CHROMIUM=/path/to/chromium MAXOUND_URL=http://127.0.0.1:4173 python tests/smoke_recovery.py A.mp3 B.mp3
"""
import os, sys
from playwright.sync_api import sync_playwright, expect
assert len(sys.argv) == 3, "Pass two playable audio files"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"),
                                headless=True, args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    page = browser.new_page(viewport={"width":1280,"height":850})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(os.environ.get("MAXOUND_URL", "http://127.0.0.1:4173"))
    page.get_by_text("No hay canciones", exact=True).wait_for()
    page.locator("#fileInput").set_input_files(sys.argv[1:])
    expect(page.locator(".trackrow")).to_have_count(2, timeout=30000)
    names = page.locator(".track-name").all_text_contents()
    page.locator('#nav [data-view="playlists"]').click()
    page.get_by_role("button",name="Nueva lista",exact=True).first.click()
    page.get_by_placeholder("Nombre",exact=True).fill("Auditoría")
    page.get_by_role("button",name="Guardar",exact=True).click()
    page.get_by_text("Auditoría",exact=True).click()
    expect(page.get_by_role("button",name="Renombrar",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Eliminar lista",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Reproducir lista",exact=True)).to_be_disabled()
    page.get_by_role("button",name="Añadir canciones",exact=True).click()
    page.locator("#dialog").get_by_role("button",name=names[1],exact=True).click()
    page.get_by_role("button",name="Terminar",exact=True).click()
    expect(page.get_by_role("button",name="Reproducir lista",exact=True)).to_be_enabled()
    page.locator('#nav [data-view="tracks"]').click()
    page.get_by_role("button",name="Opciones de "+names[1],exact=True).click()
    page.get_by_role("button",name="Añadir a la cola",exact=True).click()
    page.locator("#play").click()
    expect(page.locator("#nowTitle")).to_have_text(names[1])
    expect(page.locator("#play")).to_have_attribute("aria-label","Pausar")
    page.locator("#play").click()
    # Simulate a browser that accepts play() but never resolves.
    page.evaluate("""() => {const orig=HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play=function(){HTMLMediaElement.prototype.play=orig;return new Promise(()=>{})}}""")
    page.locator(".trackrow .track-title").first.click()
    expect(page.locator("#play")).to_have_attribute("aria-label","Cancelar carga")
    page.locator("#play").click()
    expect(page.locator("#play")).to_have_attribute("aria-label","Reproducir",timeout=20000)
    page.locator(".trackrow .track-title").last.click()
    expect(page.locator("#play")).to_have_attribute("aria-label","Pausar",timeout=20000)
    expect(page.locator("#nowTitle")).to_have_text(names[1])
    page.locator("#play").click()
    page.set_viewport_size({"width":390,"height":844})
    page.locator("#queueToggle").click()
    expect(page.locator("#queuePanel")).to_have_class(__import__('re').compile(r"\bopen\b"))
    page.keyboard.press("Escape")
    expect(page.locator("#queuePanel")).not_to_have_class(__import__('re').compile(r"\bopen\b"))
    assert not errors, errors
    print("Recovery smoke: empty list, queue, cancelled load, playback recovery and mobile queue OK")
    browser.close()
