from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto("http://127.0.0.1:8080")
    page.get_by_role("button", name="Enter public demo").click(timeout=15000)
    expect(page.get_by_role("heading", name="Overview")).to_be_visible(timeout=15000)
    page.get_by_role("button", name="Try a simulation").click()
    page.get_by_role("button", name="Simulate", exact=True).click()
    expect(page.get_by_text("Simulation · unsaved")).to_be_visible(timeout=15000)
    expect(page.get_by_text("Round 3", exact=True)).to_be_visible()
    page.get_by_role("button", name="Close", exact=True).click()
    page.get_by_role("button", name="Boxers", exact=True).click()
    expect(page.get_by_text("Alex Stone", exact=True)).to_be_visible()
    assert page.get_by_role("button", name="Add boxer").count() == 0
    token = page.request.post("http://127.0.0.1:8080/api/demo/session").json()["accessToken"]
    headers = {"Authorization": f"Bearer {token}"}
    assert page.request.post("http://127.0.0.1:8080/api/boxers", headers=headers, data={}).status == 403
    assert page.request.post("http://127.0.0.1:8080/api/auth/register", data={}).status == 403
    assert page.request.get("http://127.0.0.1:8080/api/fights", headers=headers).json()["totalCount"] == 2
    browser.close()
    print("Public demo browser verification passed")
