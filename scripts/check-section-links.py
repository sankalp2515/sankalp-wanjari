"""Run against npm run start with Python Playwright and Chromium installed.

    python scripts/check-section-links.py [http://localhost:3000]
"""

import shutil
import sys

from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://localhost:3000"


def check_header(page):
    header = page.locator("#section-firewall header")
    expect(header.locator(".reveal")).to_have_css("opacity", "1")
    expect(header.locator("h2")).to_have_text("Try to break my firewall.")
    for selector in [".ds-kicker", "h2", ".ds-lead"]:
        text = header.locator(selector)
        expect(text).to_be_in_viewport(ratio=1)
        # Playwright's visibility assertion alone accepts transparent ancestors.
        page.wait_for_function("""el => el.innerText.trim() &&
            el.checkVisibility({opacityProperty: true, visibilityProperty: true})""",
            arg=text.element_handle(), timeout=5000)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    for width, motion in [(1366, "no-preference"), (390, "no-preference"), (390, "reduce")]:
        # new_page creates an isolated context. Never visit the homepage first.
        page = browser.new_page(viewport={"width": width, "height": 820}, reduced_motion=motion)
        page.goto(origin + "/#section-firewall")
        page.evaluate("document.fonts.ready.then(() => true)")
        section = page.locator("#section-firewall")
        check_header(page)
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
        page.close()

        page = browser.new_page(viewport={"width": width, "height": 820}, reduced_motion=motion)
        page.goto(origin + "/")
        page.evaluate("document.fonts.ready.then(() => true)")
        section = page.locator("#section-firewall")
        if motion == "no-preference":
            expect(section.locator("header .reveal")).to_have_css("opacity", "0", timeout=15000)
        page.mouse.wheel(0, section.evaluate("el => el.getBoundingClientRect().top - 72"))
        check_header(page)
        print(f"Passed at {width}px ({motion})")
        page.close()
    browser.close()
