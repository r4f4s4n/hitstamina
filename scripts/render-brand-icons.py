"""Rasterize the authored launcher SVG into the checked-in PWA icon sizes."""
import argparse, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'public'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--browser-executable')
parser.add_argument('--browser-arg', action='append', default=[])
args = parser.parse_args()
svg = base64.b64encode((root / 'favicon.svg').read_bytes()).decode()

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=args.browser_executable, args=args.browser_arg)
    page = browser.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
    for size, name in [(512, 'icon512.png'), (192, 'icon192.png')]:
        page.set_viewport_size({'width': size, 'height': size})
        page.set_content('<html><body style="margin:0;background:#19213c"><img style="display:block;width:100vw;height:100vh" src="data:image/svg+xml;base64,' + svg + '"/></body></html>')
        page.locator('img').evaluate('(img)=>img.decode()')
        page.screenshot(path=str(root / name))
    browser.close()
(root / 'maskable-icon512.png').write_bytes((root / 'icon512.png').read_bytes())
