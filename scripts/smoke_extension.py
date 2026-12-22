"""Uses the built extension the way a person would, in a real browser.

Loads dist/ into a fresh, temporary Chromium profile. Nothing leaves the machine: every request is
answered here. Then:

  1. a new shelf opens full, on the best thing not yet seen
  2. a title is scored and written about with the keyboard, and is still there after a reload
  3. a title taken off comes back with Undo
  4. resting on a film on a web page offers to add it, asks nobody until it is pressed, then adds it
  5. every settings step, the light theme, a phone-sized window and the popup draw without a fault
  6. the shelf keeps up with the screen while it is being scrolled

Usage:  npm run build && python3 scripts/smoke_extension.py [--out DIR]

Needs the Python `playwright` package. Branded Google Chrome ignores --load-extension, so it uses
Playwright's own Chromium; set CHROME_PATH to use another build. Exit code 0 means all passed.
"""
import argparse
import json
import os
import shutil
import sys
import tempfile

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from browser_harness import DIST, launch_extension_context, wait_service_worker  # noqa: E402

PAGE = "https://example.com/best-films"
PAGE_HTML = """<!doctype html><title>The best films</title><body style="margin:80px">
<p>The film I go back to is <a id="film" href="https://en.wikipedia.org/wiki/Heat_(1995_film)">Heat</a>.</p>
<p><a id="other" href="/about">About me</a></p>"""
HEAT = {"query": {"pages": [{
    "title": "Heat (1995 film)", "index": 1, "description": "1995 film by Michael Mann",
    "extract": "Heat is a 1995 American crime film.", "pageprops": {"wikibase_item": "Q42198"},
}]}}
# A slow machine drops frames, so this only catches a shelf that has become heavy to draw.
SLOWEST_TYPICAL_FRAME_MS = 34

FRAMES_JS = """() => new Promise((done) => {
  const gaps = []; let last = performance.now();
  const frame = (now) => { gaps.push(now - last); last = now;
    if (gaps.length < 60) requestAnimationFrame(frame); else done(gaps.sort((a, b) => a - b)[30]); };
  requestAnimationFrame(frame);
})"""


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", help="directory for screenshots and result.json")
    out = parser.parse_args().out
    if not os.path.exists(os.path.join(DIST, "manifest.json")):
        print("dist/ not built; run `npm run build` first", file=sys.stderr)
        return 2
    if out:
        os.makedirs(out, exist_ok=True)

    faults: list[str] = []
    asked: list[str] = []
    checks: dict[str, bool] = {}

    def answer(route):
        url = route.request.url
        if url.startswith(("chrome-extension://", "data:")):
            return route.continue_()
        if url == PAGE:
            return route.fulfill(status=200, content_type="text/html", body=PAGE_HTML)
        asked.append(url)
        if "en.wikipedia.org/w/api.php" in url and "Heat" in url:
            return route.fulfill(status=200, content_type="application/json", body=json.dumps(HEAT))
        return route.fulfill(status=404, body="")

    def watch(page, name):
        page.set_default_timeout(6000)
        page.on("pageerror", lambda e: faults.append(f"{name}: {e}"))
        return page

    def snap(page, name):
        if out:
            page.screenshot(path=os.path.join(out, f"{name}.png"))

    profile = tempfile.mkdtemp(prefix="subsume-smoke-")
    try:
        with sync_playwright() as p:
            ctx = launch_extension_context(p, profile)
            ctx.route("**/*", answer)
            sw, ext = wait_service_worker(ctx)
            sw.on("console", lambda m: faults.append(f"background: {m.text}") if m.type == "error" else None)
            base = f"chrome-extension://{ext}/ui"

            # 1
            ui = watch(ctx.new_page(), "shelf")
            ui.goto(f"{base}/index.html")
            ui.wait_for_selector(".caption h1")
            ui.wait_for_timeout(1500)
            title = ui.inner_text(".caption h1")
            checks["opens_on_the_best_unseen"] = ui.get_by_text("Top of your shelf").is_visible()
            checks["shelf_is_quiet"] = "samples" not in ui.inner_text("body") and "Only on this device" not in ui.inner_text(".bar")
            snap(ui, "1-shelf")

            # 2
            ui.keyboard.press("Tab")
            ui.click(".caption-do .btn")
            slider = ui.get_by_role("slider", name="Your score")
            slider.focus()
            slider.press("End")
            ui.locator(".part", has_text="Music").click()
            ui.fill(".entry-words textarea", "The stairs, going down in the rain.")
            ui.wait_for_timeout(1200)
            snap(ui, "2-journal")
            ui.keyboard.press("Escape")
            ui.wait_for_selector(".detail", state="detached")
            ui.reload()
            ui.wait_for_selector(".caption h1")
            ui.wait_for_timeout(1500)
            ui.keyboard.press("1")
            ui.wait_for_timeout(1200)
            checks["journal_survives_reload"] = (
                ui.inner_text(".caption h1") == title and "going down in the rain" in ui.inner_text(".caption")
            )

            # 3
            count = lambda: ui.inner_text('.tab:has-text("Seen") .tab-count').split()[0]
            before = count()
            ui.click(".cover[data-front=true]")
            ui.get_by_role("button", name="Take it off").click()
            ui.wait_for_selector(".detail", state="detached")
            ui.wait_for_timeout(500)
            after = count()
            ui.click(".notice .btn")
            ui.wait_for_timeout(1000)
            checks["undo_brings_it_back"] = after != before and count() == before

            # 4
            web = watch(ctx.new_page(), "web page")
            web.goto(PAGE)
            offered = lambda: web.evaluate("() => document.querySelector('subsume-pill')?.hasAttribute('data-open') ?? false")
            web.hover("#other")
            web.wait_for_timeout(600)
            quiet = not offered()
            asked.clear()
            web.hover("#film")
            web.wait_for_timeout(700)
            checks["offers_only_on_a_title"] = quiet and offered()
            checks["asks_nobody_before_the_press"] = not asked
            snap(web, "4-hover")
            box = web.evaluate("() => { const b = document.querySelector('subsume-pill').getBoundingClientRect(); return [b.x, b.y]; }")
            web.mouse.move(box[0] + 24, box[1] + 18, steps=4)
            web.mouse.down()
            web.mouse.up()
            web.wait_for_timeout(1500)
            snap(web, "4-added")
            ui.bring_to_front()
            ui.wait_for_timeout(500)
            shelf = ui.evaluate("() => new Promise((r) => chrome.runtime.sendMessage({ type: 'GET_SHELF', payload: {} }, r))")
            checks["adds_from_the_page"] = any(i["media"]["canonicalTitle"] == "Heat" for i in shelf["data"]["next"])

            # 5
            ui.get_by_role("button", name="Settings").click()
            for step in ("Google Drive", "Your AI", "Adding from web pages", "More sources", "Bring in, take out"):
                ui.locator(".row", has_text=step).click()
                ui.wait_for_timeout(350)
                snap(ui, f"5-{step.split()[0].lower()}")
                ui.get_by_role("button", name="All settings").click()
            ui.get_by_role("button", name="Lights on").click()
            ui.wait_for_timeout(500)
            ui.keyboard.press("Escape")
            ui.set_viewport_size({"width": 420, "height": 860})
            ui.wait_for_timeout(700)
            snap(ui, "5-light-small")
            checks["nothing_spills_sideways"] = ui.evaluate("() => document.documentElement.scrollWidth <= innerWidth")
            covers, tabs = ui.evaluate("() => ['.cover[data-front=true]', '.tabs'].map((s) => document.querySelector(s).getBoundingClientRect()).map((b) => [b.top, b.bottom])")
            checks["cover_clears_the_bar"] = covers[0] >= tabs[1]
            popup = watch(ctx.new_page(), "popup")
            popup.set_viewport_size({"width": 400, "height": 560})
            popup.goto(f"{base}/popup.html")
            popup.wait_for_selector(".caption h1")
            popup.wait_for_timeout(800)
            snap(popup, "5-popup")
            checks["popup_has_no_broken_pictures"] = popup.evaluate(
                "() => [...document.images].every((i) => !i.complete || i.naturalWidth > 0 || getComputedStyle(i).opacity === '0' || getComputedStyle(i).visibility === 'hidden')")
            popup.close()

            # 6
            ui.set_viewport_size({"width": 1440, "height": 900})
            ui.bring_to_front()
            ui.wait_for_timeout(500)
            ui.mouse.move(700, 320)
            for _ in range(8):
                ui.mouse.wheel(60, 0)
            typical = ui.evaluate(FRAMES_JS)
            print(f"typical frame while scrolling: {typical:.1f} ms")
            checks["shelf_keeps_up"] = typical < SLOWEST_TYPICAL_FRAME_MS
            ctx.close()
    finally:
        shutil.rmtree(profile, ignore_errors=True)

    checks["no_faults"] = not faults
    passed = all(checks.values())
    result = {**checks, "faults": faults}
    if out:
        with open(os.path.join(out, "result.json"), "w") as f:
            json.dump(result, f, indent=2)
    print(json.dumps(result, indent=2))
    print("SMOKE PASSED" if passed else "SMOKE FAILED")
    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
