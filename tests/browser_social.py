"""Exercise the actual local Social Mirror page in disposable Chromium contexts."""
import functools
import http.server
import json
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts' / 'social-browser'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f'http://127.0.0.1:{server.server_port}'
    report = {'cases': [], 'passed': False}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                # 305px also covers a 320px phone with a 15px scrollbar.
                for width in (305, 320, 390, 1100):
                    context = browser.new_context(
                        viewport={'width': width, 'height': 760},
                        has_touch=width < 500,
                        reduced_motion='reduce' if width == 390 else 'no-preference')
                    context.route('**/*', lambda route: route.continue_()
                                  if route.request.url.startswith(origin + '/')
                                  else route.abort())
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    case = {'width': width, 'touch': width < 500,
                            'reduced_motion': width == 390, 'errors': errors}
                    report['cases'].append(case)
                    try:
                        page.goto(origin + '/social.html')
                        page.get_by_role('button', name='Inspect inside', exact=True).click()
                        assert page.get_by_role('button', name='Step back', exact=True).is_visible()
                        page.get_by_role('button', name='Step back', exact=True).click()
                        assert page.get_by_role('button', name='Inspect inside', exact=True).is_visible()
                        page.get_by_role('button', name='Post locally', exact=True).click()
                        # Submission finishes after the existing Web Locks promise.
                        expect(page.get_by_role('status')).to_have_text('Write a post or attach a relic reference.')
                        geometry = page.evaluate('''() => ({width:innerWidth,
                          client:document.documentElement.clientWidth,
                          scroll:document.documentElement.scrollWidth,
                          headerRight:document.querySelector('.top-end').getBoundingClientRect().right,
                          canvasCount:document.querySelectorAll('canvas').length})''')
                        case['geometry'] = geometry
                        assert geometry['scroll'] <= geometry['client'], geometry
                        assert geometry['headerRight'] <= geometry['client'], geometry
                        assert geometry['canvasCount'] == 1, geometry
                        page.get_by_role('textbox', name='Post text', exact=True).fill('Isolated verification fixture')
                        page.get_by_role('button', name='Post locally', exact=True).press('Enter')
                        page.get_by_text('Isolated verification fixture', exact=True).wait_for()
                        page.reload()
                        assert page.get_by_text('Isolated verification fixture', exact=True).count() == 1
                        case['post_reload_passed'] = True
                        assert not errors, errors
                        case['passed'] = True
                    finally:
                        page.screenshot(path=str(OUT / f'social-{width}.png'), full_page=False)
                        context.close()
            finally:
                browser.close()
        report['passed'] = True
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
        (OUT / 'report.json').write_text(json.dumps(report, indent=2) + '\n')


if __name__ == '__main__':
    main()
