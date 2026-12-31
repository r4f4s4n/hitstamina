"""Run the same local quality gate as CI, optionally comparing a prior build."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'


def run(label, command):
    print(f'\n=== {label} ===', flush=True)
    subprocess.run(command, cwd=ROOT, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--baseline', type=Path,
                        help='Directory containing a previous static build (outside dist).')
    parser.add_argument('--browser-executable')
    parser.add_argument('--browser-arg', action='append', default=[])
    args = parser.parse_args()
    baseline = args.baseline.resolve() if args.baseline else None
    if baseline:
        if baseline == DIST.resolve() or DIST.resolve() in baseline.parents:
            parser.error('Baseline must not be the dist directory or inside it.')
        for name in ('index.html', 'sw.js', 'manifest.webmanifest'):
            if not (baseline / name).is_file():
                parser.error(f'Baseline is missing {name}.')
    npm = shutil.which('npm')
    if not npm:
        parser.error('npm not found. Install Node.js and run npm ci first.')

    browser_options = []
    if args.browser_executable:
        browser_options.extend(['--browser-executable', args.browser_executable])
    browser_options.extend(f'--browser-arg={arg}' for arg in args.browser_arg)

    def test(label, script, *options):
        run(label, [sys.executable, '-u', str(ROOT / 'scripts' / script),
                    *map(str, options), *browser_options])

    run('Unit tests and production build', [npm, 'run', 'check'])
    test('Browser, accessibility, QR and offline regression', 'smoke-browser.py',
         '--axe-path', ROOT / 'node_modules/axe-core/axe.min.js',
         '--qr-path', ROOT / 'node_modules/jsqr/dist/jsQR.js')
    if baseline:
        test('Visual comparison', 'compare-visual.py', baseline, DIST)
        if (baseline / 'sw.js').read_bytes() != (DIST / 'sw.js').read_bytes():
            test('PWA upgrade and persisted state', 'check-pwa-upgrade.py', baseline, DIST)
        else:
            print('Service worker unchanged; no distinct PWA upgrade to test.', flush=True)
    print('\nQuality gate passed.', flush=True)


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode or 1)
