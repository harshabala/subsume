"""Real-browser harness for scripts/smoke_extension.py.

Loads dist/ as an unpacked extension into a fresh temporary profile. Branded Chrome ignores
--load-extension, so the extension is loaded over the debugging pipe, which works in Google Chrome
and in Playwright's Chromium. CHROME_PATH names another build.
"""
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIST = os.path.join(ROOT, "dist")
INSTALLED = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def launch_extension_context(p, profile: str, viewport=None):
    """A browser with its own empty profile and the built extension in it."""
    launch = dict(
        headless=True,
        viewport=viewport or {"width": 1280, "height": 900},
        ignore_default_args=["--disable-extensions"],
        args=["--enable-unsafe-extension-debugging"],
    )
    chrome = os.environ.get("CHROME_PATH")
    if not chrome and not os.path.exists(p.chromium.executable_path) and os.path.exists(INSTALLED):
        chrome = INSTALLED
    if chrome:
        launch["executable_path"] = chrome
    ctx = p.chromium.launch_persistent_context(profile, **launch)
    ctx.browser.new_browser_cdp_session().send("Extensions.loadUnpacked", {"path": DIST})
    return ctx


def wait_service_worker(ctx):
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker", timeout=10000)
    ext = sw.url.split("/")[2]
    return sw, ext
