"""Rasterize the authored launcher SVG into the checked-in PWA icon sizes."""
import argparse, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'public'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--browser-executable')
parser.add_argument('--browser-arg', action='append', default=[])
args = parser.parse_args()
sources = [
    (512, 'icon512.png', root / 'favicon.svg'),
    (192, 'icon192.png', root / 'favicon.svg'),
    (512, 'maskable-icon512.png', root.parent / 'scripts/brand/maskable.svg'),
]

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=args.browser_executable, args=args.browser_arg)
    page = browser.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
    for size, name, source in sources:
        svg = base64.b64encode(source.read_bytes()).decode()
        page.set_viewport_size({'width': size, 'height': size})
        page.set_content('<html><body style="margin:0;background:#08191f"><img style="display:block;width:100vw;height:100vh" src="data:image/svg+xml;base64,' + svg + '"/></body></html>')
        page.locator('img').evaluate('(img)=>img.decode()')
        page.screenshot(path=str(root / name))
    browser.close()
