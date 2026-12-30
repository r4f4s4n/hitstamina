"""Optional regression tests of the production PWA in isolated Chromium contexts.

Run after npm run build. Only the local build is served: no Qobuz credentials,
media requests, external services, or modifications to a real player profile.
"""
import argparse
import json
import shutil
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def saved(page):
    return json.loads(page.evaluate("localStorage.getItem('hitsterfy.v2')"))


def check_layout(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Horizontal overflow"


def run_game(context, url):
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    expect(page.get_by_role("heading", name="Hits", exact=True)).to_be_visible()
    if page.viewport_size["width"] == 320:
        page.get_by_role("button", name="Aa Texto grande").click()
    check_layout(page)
    page.get_by_label("Duración de la partida").select_option("10")
    page.get_by_role("button", name="Empezar partida").click()
    first = saved(page)
    order = first["game"]["order"]
    assert len(order) == 10 and len(set(order)) == 10

    # DJ and reveal must agree; the URL points to our own static app.
    page.get_by_role("button", name="Código QR").click()
    expect(page.get_by_alt_text("Código QR para preparar esta canción")).to_be_visible()
    host_url = page.get_by_role("link", name="Preparar en modo DJ", exact=False).get_attribute("href")
    assert host_url.startswith(url)
    host = context.new_page()
    host.goto(host_url)
    answer = host.locator("h1").inner_text()
    expect(host.get_by_text("Solo para quien pone la música")).to_be_visible()
    check_layout(host)
    host.close()

    # Another open tab must not overwrite progress recorded by the first.
    stale = context.new_page()
    stale.goto(url)
    page.get_by_role("button", name="Revelar", exact=True).click()
    expect(page.get_by_role("heading", name=answer, exact=True)).to_be_visible()
    page.get_by_role("button", name="¡Acertada! · Siguiente").click()
    expect(stale.get_by_text("Otra ventana cambió los datos")).to_be_visible()
    expect(stale.get_by_role("button", name="Revelar", exact=True)).to_be_disabled()
    stale.once("dialog", lambda dialog: dialog.accept())
    stale.get_by_role("button", name="Cargar datos guardados").click()
    expect(stale.locator("#round-context")).to_contain_text("RONDA 02")
    stale.close()

    # End after one scored round and one accessed but unscored song.
    page.get_by_role("button", name="Código QR").click()
    before = saved(page)
    assert before["history"]["hits"] == order[:2]
    page.locator(".finish-action button").click()
    modal = page.get_by_role("dialog", name="¿Dar por terminada la partida?")
    expect(modal).to_be_visible()
    expect(modal.get_by_role("button", name="Seguir jugando")).to_be_focused()
    page.keyboard.press("Escape")
    expect(modal).not_to_be_visible()
    assert saved(page) == before
    page.locator(".finish-action button").click()
    modal.get_by_role("button", name="Finalizar partida").click()
    expect(page.get_by_role("heading", name="¡Partida finalizada!")).to_be_visible()
    expect(page.locator(".big-score")).to_have_text("1/1")
    ended = saved(page)
    assert ended["game"]["order"] == order[:1]
    assert ended["history"]["hits"] == order[:2]

    # Reopen the installed shell and DJ link without network access.
    page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
    context.set_offline(True)
    try:
        page.reload()
        expect(page.get_by_text("Sin conexión", exact=True)).to_be_visible()
        expect(page.get_by_role("heading", name="¡Partida finalizada!")).to_be_visible()
        assert saved(page) == ended
        offline_host = context.new_page()
        offline_host.goto(host_url)
        expect(offline_host.get_by_role("heading", name=answer, exact=True)).to_be_visible()
        offline_host.close()
    finally:
        context.set_offline(False)

    # Backup and restore independently of the bundled catalogue.
    page.get_by_role("button", name="Mis mazos", exact=True).click()
    backup = page.locator(".backup-panel")
    with page.expect_download() as downloaded:
        backup.get_by_role("button", name="Descargar copia").click()
    file_path = downloaded.value.path()
    payload = json.loads(file_path.read_text(encoding="utf-8"))
    assert payload["format"] == "hitsterbrainz-backup"
    assert payload["state"]["history"]["hits"] == order[:2]
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Reiniciar canciones reproducidas").click()
    assert "hits" not in saved(page)["history"]
    backup.locator("input[type=file]").set_input_files(file_path)
    expect(backup.get_by_text("Datos de la copia")).to_be_visible()
    page.once("dialog", lambda dialog: dialog.accept())
    backup.get_by_role("button", name="Restaurar copia", exact=True).click()
    expect(backup.get_by_text("Copia restaurada.", exact=False)).to_be_visible()
    assert saved(page)["game"] == ended["game"]
    assert saved(page)["history"] == ended["history"]

    # Import and rename a private deck. No external URL is opened.
    importer = page.locator("#import-deck")
    importer.get_by_label("Nombre del nuevo mazo").fill("QA")
    importer.get_by_label("Lista de canciones").fill(
        "title,artist,year,url\nPista QA,Artista QA,1987,https://open.qobuz.com/track/396556873"
    )
    importer.get_by_role("button", name="Validar lista").click()
    expect(importer.get_by_text("1 pistas válidas")).to_be_visible()
    importer.get_by_role("button", name="Crear mazo", exact=True).click()
    personal_id = saved(page)["selectedId"]
    page.get_by_role("button", name="Renombrar mazo").click()
    page.get_by_label("Nuevo nombre del mazo").fill("QA renombrado")
    page.get_by_role("button", name="Guardar nombre").click()
    new = saved(page)
    assert new["selectedId"] == personal_id
    assert next(d for d in new["decks"] if d["id"] == personal_id)["name"] == "QA renombrado"
    assert new["game"] == ended["game"] and new["history"] == ended["history"]
    check_layout(page)
    page.get_by_role("button", name="Volver a la partida").click()
    page.get_by_label("Duración de la partida").select_option("10")
    page.get_by_role("button", name="Otra partida").click()
    assert set(saved(page)["game"]["order"]).isdisjoint(order[:2])
    assert not errors, errors
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser-executable", help="Optional custom Chromium executable")
    parser.add_argument("--browser-arg", action="append", default=[], help="Optional Chromium argument")
    args = parser.parse_args()
    dist = Path(__file__).resolve().parents[1] / "dist"
    if not (dist / "sw.js").is_file():
        parser.error("Build the app first: npm run build")
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(dist, Path(tmp) / "hitsterfy")
        handler = partial(QuietHandler, directory=tmp)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/hitsterfy/"
        try:
            with sync_playwright() as playwright:
                for width, height in [(320, 640), (390, 844), (1280, 900)]:
                    browser = playwright.chromium.launch(
                        headless=True, executable_path=args.browser_executable, args=args.browser_arg
                    )
                    try:
                        context = browser.new_context(viewport={"width": width, "height": height})
                        run_game(context, url)
                        print(f"{width}×{height}: PASS — partida, DJ, historial, pestañas, offline y copia")
                    finally:
                        browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
