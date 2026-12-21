"""Run the campaign integration checks against a local Vite server."""

from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

checks = Path(__file__).with_suffix(".js").read_text()


def inject_checks(route):
    response = route.fetch()
    route.fulfill(response=response, body=response.text() + "\n" + checks)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 420, "height": 250})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/game.js*", inject_checks)
    page.goto("http://localhost:5173/")
    page.wait_for_function(
        'window.check !== undefined && !document.querySelector("#start").disabled',
        timeout=90000,
    )
    print(page.evaluate("window.check()"))
    assert not errors, errors
    browser.close()
