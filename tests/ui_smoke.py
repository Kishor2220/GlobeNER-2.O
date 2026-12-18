"""Production UI smoke test. Requires Playwright and installed Chrome."""
import json
import os
import re
import subprocess
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

url = "http://127.0.0.1:3219"
server = subprocess.Popen(["node", "--import", "tsx", "server.ts", "--production"],
    env=dict(os.environ, PORT="3219", DB_PATH=":memory:", HOST_BIND="127.0.0.1"))
try:
    for _ in range(120):
        assert server.poll() is None
        try:
            with urlopen(url + "/health", timeout=2) as response:
                if json.load(response)["status"] == "healthy":
                    break
        except OSError:
            pass
        time.sleep(0.5)
    else:
        raise RuntimeError("Startup failed")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status>=400 else None)
        def click(label):
            page.get_by_role("button", name=re.compile(label, re.I)).first.click()
        page.goto(url)
        click("Open demo")
        page.get_by_role("textbox", name="Text to analyze").fill("Barack Obama visited Berlin. Contact demo@example.com")
        click("Extract Signals")
        expect(page.locator("td").filter(has_text="Berlin").first).to_be_visible()
        with page.expect_download() as download:
            click("Download CSV")
        assert "Berlin" in download.value.path().read_text(encoding="utf-8-sig")
        click("Batch Upload")
        page.locator('input[type=file]').set_input_files(
            {"name":"test.txt","mimeType":"text/plain","buffer":b"Apple opened a store in Mumbai."})
        click("Process 1 Files")
        expect(page.get_by_text("Batch Results", exact=True)).to_be_visible()
        expect(page.get_by_text(re.compile(r"[1-9]\d* entities",re.I)).first).to_be_visible()
        click("Analytics")
        expect(page.get_by_text("Behavioral Intelligence Matrix")).to_be_visible()
        click("Knowledge Graph")
        expect(page.locator("main svg circle").first).to_be_attached()
        click("Evaluation")
        click("Run sample evaluation")
        expect(page.get_by_text("F1 Score",exact=True).first).to_be_visible()
        click("System status")
        expect(page.get_by_role("status")).to_have_text("healthy")
        click("Logout")
        expect(page.get_by_role("button",name=re.compile("Open demo",re.I))).to_be_visible()
        assert not errors, errors
        browser.close()
        print("PASS: demo entry, extraction, CSV, file upload, analytics, graph, evaluation, health and logout")
finally:
    server.terminate()
    server.wait(timeout=10)
