from os import environ

from playwright.sync_api import sync_playwright, expect

base_url = environ.get("FIGHTCLUB_BASE_URL", "http://127.0.0.1:8080")

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto(base_url)
    page.get_by_role("button", name="Enter public demo").click(timeout=15000)
    expect(page.get_by_role("heading", name="Overview")).to_be_visible(timeout=15000)
    expect(page.get_by_role("heading", name="Next bout")).to_be_visible()
    expect(page.get_by_text("Red corner", exact=True)).to_be_visible()
    expect(page.get_by_text("Blue corner", exact=True)).to_be_visible()
    page.get_by_role("button", name="Try a simulation").click()
    page.get_by_role("button", name="Simulate", exact=True).click()
    expect(page.get_by_text("Simulation · unsaved")).to_be_visible(timeout=15000)
    expect(page.get_by_role("rowheader", name="Round 3", exact=True)).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).not_to_be_visible()
    expect(page.get_by_role("button", name="Try a simulation")).to_be_focused()
    page.get_by_role("button", name="Boxers", exact=True).click()
    expect(page.get_by_text("Alex Stone", exact=True)).to_be_visible()
    assert page.get_by_role("button", name="Add boxer").count() == 0
    token = page.request.post(f"{base_url}/api/demo/session").json()["accessToken"]
    headers = {"Authorization": f"Bearer {token}"}
    assert page.request.post(f"{base_url}/api/boxers", headers=headers, data={}).status == 403
    assert page.request.post(f"{base_url}/api/auth/register", data={}).status == 403
    assert page.request.get(f"{base_url}/api/fights", headers=headers).json()["totalCount"] == 2
    for width, height in ((360, 800), (390, 844), (768, 1024), (1366, 768), (1440, 900), (1920, 1080)):
        page.set_viewport_size({"width": width, "height": height})
        page.get_by_role("button", name="Rankings", exact=True).click()
        expect(page.get_by_role("heading", name="Rankings")).to_be_focused()
        expect(page.get_by_role("region", name="Elo rankings")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Overflow at {width}px"
    browser.close()
    print("Public demo browser verification passed")
