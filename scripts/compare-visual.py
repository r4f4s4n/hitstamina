"""Compare two built Hitstamina applications using deterministic screenshots.

Requires Playwright Chromium and Pillow. No external service is contacted.
The baseline is a built release, not a screenshot baked into the repository.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
import shutil
import tempfile
import threading

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

VIEWPORTS = [(320, 640), (390, 844), (412, 846), (1280, 900)]
SEED = """() => {
  let seed = 1739;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def capture(browser, url, width, height, deck):
    """Drive the same user journey with isolated storage and seeded randomness."""
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1, is_mobile=width < 700, has_touch=width < 700,
        reduced_motion="reduce", service_workers="block",
    )
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    context.add_init_script(f"({SEED})()")
    page = context.new_page()
    shots = {}

    def shot(name):
        page.mouse.move(0, 0)
        page.evaluate("document.fonts.ready")
        # Wait for layout work and focus changes, not for an arbitrary network delay.
        page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        shots[name] = page.screenshot(animations="disabled", caret="hide")

    try:
        page.goto(url)
        expect(page.get_by_role("heading", name="¿Qué escuchamos?")).to_be_visible()
        shot("home")
        page.get_by_role("button", name="Cómo se juega").click()
        expect(page.get_by_role("dialog", name="Cómo se juega")).to_be_visible()
        shot("rules")
        page.keyboard.press("Escape")
        page.locator(".wizard-deck").filter(has_text=deck).click()
        page.get_by_role("button", name="Configurar equipos").click()
        expect(page.get_by_role("button", name="Empezar partida")).to_be_enabled()
        shot("setup")
        # Include the colour grid and explicit long team names.
        for index, name in enumerate(("King Gizzard & The Quiz Wizard", "Cuatro Estacionados")):
            page.locator(".team-edit").nth(index).click()
            dialog = page.get_by_role("dialog", name="Editar equipo")
            dialog.get_by_label(f"Nombre del equipo {index + 1}", exact=True).fill(name)
            if index == 0:
                dialog.locator("summary").click()
                shot("color-picker")
                dialog.get_by_role("button", name="Morado", exact=True).click()
            dialog.get_by_role("button", name="Listo").click()
        page.get_by_role("button", name="Empezar partida").click()
        expect(page.locator(".opening-card-back")).to_be_visible()
        shot("warmup")
        for index in range(2):
            page.get_by_role("button", name="Revelar carta 0").click()
            expect(page.locator(".warmup-timeline .song-card")).to_be_visible()
            if index == 0:
                shot("warmup-reveal")
            page.get_by_role("button", name="¡Sí! +1 ficha" if index == 0 else "No, solo la carta").click()
        expect(page.locator(".slot-button").first).to_be_visible()
        shot("place")
        page.get_by_role("button", name="Código QR").click()
        expect(page.get_by_alt_text("Código QR de YouTube Music")).to_be_visible()
        shot("qr")
        page.get_by_role("dialog", name="Código QR").get_by_role("button", name="Cerrar").click()
        page.locator(".slot-button").first.click()
        expect(page.get_by_role("button", name="Revelar carta", exact=True)).to_be_visible()
        shot("challenge")
        page.get_by_role("button", name="Revelar carta", exact=True).click()
        expect(page.get_by_role("button", name="Comprobar colocación")).to_be_visible()
        shot("reveal")
        page.get_by_role("button", name="Comprobar colocación").click()
        expect(page.get_by_role("button", name="Siguiente turno")).to_be_visible()
        shot("result")
        page.get_by_role("button", name="Siguiente turno").click()
        expect(page.locator(".slot-button").first).to_be_visible()
        shot("next-turn")
        page.get_by_role("button", name="Mis mazos").click()
        expect(page.get_by_role("heading", name="Tus mazos.")).to_be_visible()
        shot("library")
        page.get_by_role("button", name="Ver canciones").click()
        catalog = page.locator(".catalog-browser")
        expect(catalog.locator(".track")).to_have_count(30)
        catalog.get_by_label("Buscar canción").scroll_into_view_if_needed()
        shot("catalog")
        first_title = catalog.locator(".track strong").first.inner_text()
        catalog.get_by_label("Buscar canción").fill(first_title)
        catalog.get_by_role("button", name="Editar enlace").first.click()
        expect(catalog.get_by_label("Enlace a YouTube Music")).to_be_visible()
        shot("catalog-editor")
        page.get_by_role("button", name="Ocultar canciones").click()
        backup = page.locator("#backup")
        with page.expect_download() as downloaded:
            backup.get_by_role("button", name="Descargar copia").click()
        backup.locator('input[type=file]').set_input_files(downloaded.value.path())
        expect(backup.get_by_role("button", name="Restaurar copia", exact=True)).to_be_visible()
        backup.get_by_role("button", name="Restaurar copia", exact=True).scroll_into_view_if_needed()
        shot("backup-preview")
    finally:
        context.close()
    return shots


def compare(baseline, candidate, name, output):
    before = Image.open(BytesIO(baseline)).convert("RGB")
    after = Image.open(BytesIO(candidate)).convert("RGB")
    if before.size == after.size:
        diff = ImageChops.difference(before, after)
        if diff.getbbox() is None:
            return "identical"
        # Chromium can round a handful of antialiased edge pixels differently
        # on independent processes. Ignore ONLY a one-level RGB difference in
        # at most 0.01% of pixels, never a layout, text or colour change.
        r, g, b = diff.split()
        largest = ImageChops.lighter(ImageChops.lighter(r, g), b)
        count = before.width * before.height - largest.histogram()[0]
        if largest.getextrema()[1] <= 1 and count <= before.width * before.height * .0001:
            return "rounding"
    else:
        diff = None
    output.mkdir(parents=True, exist_ok=True)
    before.save(output / f"{name}-before.png")
    after.save(output / f"{name}-after.png")
    if diff is not None:
        diff.save(output / f"{name}-diff.png")
    return "different"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path, help="dist directory of verified release")
    parser.add_argument("candidate", type=Path, help="dist directory being reviewed")
    parser.add_argument("--output", type=Path, default=Path("visual-diffs"))
    parser.add_argument("--browser-executable")
    parser.add_argument("--browser-arg", action="append", default=[])
    args = parser.parse_args()
    for path in (args.baseline, args.candidate):
        if not (path / "index.html").is_file() or not (path / "sw.js").is_file():
            parser.error(f"{path} is not a complete production build")

    failures = []
    total = 0
    rounding = 0
    with tempfile.TemporaryDirectory() as tmp:
        # Use separate origins (ports) and identical /hitstamina paths.
        servers = []
        for label, source in (("before", args.baseline), ("after", args.candidate)):
            folder = Path(tmp) / label
            shutil.copytree(source, folder / "hitstamina")
            server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=folder))
            threading.Thread(target=server.serve_forever, daemon=True).start()
            servers.append(server)
        urls = [f"http://127.0.0.1:{s.server_port}/hitstamina/" for s in servers]
        try:
            with sync_playwright() as pw:
                # The primary mobile size also exercises all three deck identities.
                cases = [(w, h, "Hits") for w, h in VIEWPORTS]
                cases += [(412, 846, "Legacy"), (412, 846, "Generación 66")]
                for width, height, deck in cases:
                    captures = []
                    # Independent browser processes also support lightweight
                    # single-process Chromium builds used on CI/cloud hosts.
                    for url in urls:
                        browser = pw.chromium.launch(
                            headless=True, executable_path=args.browser_executable, args=args.browser_arg
                        )
                        try:
                            captures.append(capture(browser, url, width, height, deck))
                        finally:
                            browser.close()
                    before, after = captures
                    for name, png in before.items():
                        key = f"{width}x{height}-{deck.replace(' ', '-')}-{name}"
                        total += 1
                        result = compare(png, after[name], key, args.output) if name in after else "different"
                        if result == "different":
                            failures.append(key)
                        elif result == "rounding":
                            rounding += 1
                    print(f"{width}×{height} {deck}: {len(before)} screenshots", flush=True)
        finally:
            for server in servers:
                server.shutdown()
                server.server_close()
    print(f"{total - len(failures)}/{total} screenshots matched "
          f"({total - len(failures) - rounding} pixel-identical, {rounding} bounded rounding only)")
    if failures:
        print("Differences:", *failures, sep="\n")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
