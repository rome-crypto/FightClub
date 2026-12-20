"""Browser smoke test against the running Compose stack and disposable data."""
from os import environ
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
base_url = environ.get("FIGHTCLUB_BASE_URL", "http://127.0.0.1:8080")
password = environ.get("ADMIN_PASSWORD")
if password is None:
    password = next(line.partition("=")[2] for line in (root / ".env").read_text().splitlines() if line.startswith("ADMIN_PASSWORD="))
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base_url)
    page.get_by_label("Email", exact=True).fill("admin@fightclub.com")
    page.get_by_label("Password", exact=True).fill("invalid-smoke-test-password")
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page.get_by_role("alert")).to_contain_text("Sign-in failed")
    page.get_by_label("Password", exact=True).fill(password)
    page.get_by_role("button", name="Sign in", exact=True).click()
    expect(page.get_by_role("heading", name="Overview")).to_be_visible(timeout=20000)
    page.get_by_role("button", name="Boxers", exact=True).click()
    suffix = uuid4().hex[:8]
    last_name = f"UI Test {suffix}"
    jordan, opponent = f"Jordan {last_name}", f"Alex {last_name}"
    for first_name in ("Jordan", "Alex"):
        page.get_by_role("button", name="Add boxer").click()
        page.get_by_label("First name").fill(first_name)
        page.get_by_label("Last name").fill(last_name)
        page.get_by_label("Date of birth").fill("1999-02-01")
        page.get_by_label("Weight (kg)").fill("75")
        page.get_by_role("button", name="Save", exact=True).click()
        expect(page.locator("#main").get_by_text(f"{first_name} {last_name}", exact=True)).to_be_visible(timeout=15000)
    page.get_by_role("button", name="Fights", exact=True).click()
    page.get_by_role("button", name="Schedule fight").click()
    page.get_by_label("Red corner").select_option(label=f"{jordan} · 75 kg")
    page.get_by_label("Blue corner").select_option(label=f"{opponent} · 75 kg")
    page.get_by_role("dialog").get_by_role("button", name="Schedule fight", exact=True).click()
    card = page.locator(".fight-card").filter(has_text=jordan).filter(has_text="Scheduled")
    expect(card).to_be_visible(timeout=15000)
    card.get_by_role("button", name="Simulate").click()
    expect(page.get_by_text("Round 3", exact=True)).to_be_visible(timeout=15000)
    page.get_by_role("button", name="Close", exact=True).click()
    page.get_by_role("button", name="Rankings", exact=True).click()
    expect(page.locator("#main").get_by_text(jordan, exact=True)).to_be_visible()
    page.get_by_role("button", name="Trainers", exact=True).click()
    page.get_by_role("button", name="Add trainer").click()
    page.get_by_label("First name").fill("Morgan")
    page.get_by_label("Last name").fill(f"Coach {suffix}")
    page.get_by_label("Date of birth").fill("1980-02-01")
    page.get_by_role("button", name="Save", exact=True).click()
    expect(page.locator("#main").get_by_text(f"Morgan Coach {suffix}", exact=True)).to_be_visible(timeout=15000)
    page.set_viewport_size({"width": 390, "height": 844})
    page.get_by_role("button", name="Overview", exact=True).click()
    expect(page.get_by_role("heading", name="Overview")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile layout overflow"
    expect(page.locator("#toast")).not_to_have_class("visible", timeout=7000)
    page.screenshot(path="fightclub-mobile.png")
    page.set_viewport_size({"width": 1440, "height": 1000})
    page.screenshot(path="fightclub-dashboard.png")
    page.get_by_role("button", name="Sign out").click()
    expect(page.get_by_role("heading", name="Sign in")).to_be_visible()
    assert not errors, errors
    browser.close()
    print("UI browser smoke test passed")
