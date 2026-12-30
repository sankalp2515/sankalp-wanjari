"""Run against npm run start with Python Playwright and Chromium installed.

    python scripts/check-section-links.py [http://localhost:3000]
"""

import shutil
import sys

from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:3000"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    for width, motion in [(1366, "no-preference"), (390, "reduce")]:
        # new_page creates an isolated context. Never visit the homepage first.
        page = browser.new_page(viewport={"width": width, "height": 820}, reduced_motion=motion)
        page.goto(origin + "/#section-firewall")
        page.evaluate("document.fonts.ready.then(() => true)")
        section = page.locator("#section-firewall")
        expect(section.locator("h2")).to_be_in_viewport(ratio=1)
        expect(section).to_have_css("content-visibility", "visible")
        expect(page.locator("#section-contact")).to_have_css("content-visibility", "auto")
        # Make the next anchor arrive after the browser handles hashchange.
        page.evaluate("""async () => {
          const contact = document.getElementById("section-contact");
          contact.removeAttribute("id");
          await new Promise(resolve => {
            addEventListener("hashchange", resolve, { once: true });
            location.hash = "section-contact";
          });
          await new Promise(requestAnimationFrame);
          contact.id = "section-contact";
        }""")
        expect(page.locator("#section-contact")).to_be_in_viewport()
        print(f"Passed at {width}px ({motion})")
        page.close()
    browser.close()
