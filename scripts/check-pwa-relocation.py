"""Verify retained local state when a GitHub Pages project changes path."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check_relocation(before, after, executable, browser_args):
    with tempfile.TemporaryDirectory() as root:
        shutil.copytree(before, Path(root) / 'hitsterfy')
        shutil.copytree(after, Path(root) / 'hitstamina')
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=root)) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            origin = f'http://127.0.0.1:{server.server_port}'
            try:
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(executable_path=executable, args=browser_args)
                    context = browser.new_context(viewport={'width': 390, 'height': 844})
                    context.route('**/*', lambda route: route.continue_()
                                  if route.request.url.startswith(origin + '/') else route.abort())
                    page = context.new_page()
                    page.goto(origin + '/hitsterfy/')
                    page.get_by_role('button', name='Configurar equipos').click()
                    page.get_by_role('button', name='Empezar partida').click()
                    page.get_by_role('button', name='Revelar carta 0').click()
                    page.wait_for_function('Boolean(navigator.serviceWorker.controller)')
                    key = 'hitsterbrainz.v3'
                    saved = page.evaluate('(key)=>localStorage.getItem(key)', key)
                    assert json.loads(saved)['match']['phase'] == 'warmupReveal'
                    # Different path and SW scope, but the same browser origin.
                    page.goto(origin + '/hitstamina/')
                    expect(page).to_have_title('Hitstamina')
                    expect(page.locator('.warmup-timeline .time-card')).to_be_visible()
                    page.wait_for_function('Boolean(navigator.serviceWorker.controller)')
                    assert page.evaluate('(key)=>localStorage.getItem(key)', key) == saved
                    scope = page.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.scope)')
                    assert scope == origin + '/hitstamina/', scope
                    # A second launch still resumes the same state on the new path.
                    page.reload()
                    expect(page.locator('.warmup-timeline .time-card')).to_be_visible()
                    assert page.evaluate('(key)=>localStorage.getItem(key)', key) == saved
                    browser.close()
            finally:
                server.shutdown()
                thread.join()
    print('Project path migration: same-origin history and match retained, new SW scope active.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('--browser-executable')
    parser.add_argument('--browser-arg', action='append', default=[])
    args = parser.parse_args()
    check_relocation(args.before, args.after, args.browser_executable, args.browser_arg)
