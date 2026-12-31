"""Verify an installed PWA update on the same origin without losing a match."""
import argparse
import json
import shutil
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class NoCacheHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send_head(self):
        if 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def check_upgrade(before, after, executable, browser_args):
    assert (before / 'sw.js').read_bytes() != (after / 'sw.js').read_bytes(), (
        'The two builds have the same service worker; no update to test.'
    )
    old_manifest = json.loads((before / 'manifest.webmanifest').read_text())
    new_manifest = json.loads((after / 'manifest.webmanifest').read_text())
    for key in ('id', 'start_url', 'scope'):
        assert old_manifest.get(key) == new_manifest.get(key), key

    with tempfile.TemporaryDirectory() as root:
        deployed = Path(root) / 'hitstamina'
        shutil.copytree(before, deployed)
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(NoCacheHandler, directory=root)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = f'http://127.0.0.1:{server.server_port}/hitstamina/'
            try:
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(executable_path=executable, args=browser_args)
                    context = browser.new_context(viewport={'width': 390, 'height': 844})
                    context.route('**/*', lambda route: route.continue_()
                                  if route.request.url.startswith(url) else route.abort())
                    page = context.new_page()
                    page.goto(url)
                    page.get_by_role('button', name='Configurar equipos').click()
                    page.get_by_role('button', name='Empezar partida').click()
                    page.get_by_role('button', name='Revelar carta 0').click()
                    page.wait_for_function('Boolean(navigator.serviceWorker.controller)')
                    storage_key = 'hitsterbrainz.v3'
                    saved = page.evaluate('(key)=>localStorage.getItem(key)', storage_key)
                    assert json.loads(saved)['match']['phase'] == 'warmupReveal'
                    # Keep the browser and its service-worker cache; replace only
                    # the files a normal deployment would replace.
                    shutil.rmtree(deployed)
                    shutil.copytree(after, deployed)
                    page.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>null)')
                    update = page.get_by_role('button', name='Actualizar app')
                    expect(update).to_be_visible(timeout=20000)
                    with page.expect_navigation(timeout=25000):
                        update.click()
                    expect(page.locator('.warmup-timeline .time-card')).to_be_visible()
                    assert page.evaluate('(key)=>localStorage.getItem(key)', storage_key) == saved
                    expect(update).not_to_be_visible()
                    browser.close()
            finally:
                server.shutdown()
                thread.join()
    print('PWA upgrade: app identity, saved match and history preserved byte for byte.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('--browser-executable')
    parser.add_argument('--browser-arg', action='append', default=[])
    args = parser.parse_args()
    check_upgrade(args.before, args.after, args.browser_executable, args.browser_arg)
