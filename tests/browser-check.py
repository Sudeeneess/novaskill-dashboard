"""Optional actual-browser verification. Requires Playwright + Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
url = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width,height in [(1440,900),(1024,768),(820,1024),(600,900),(360,800),(320,700)]:
        page=browser.new_page(viewport={"width":width,"height":height},device_scale_factor=1,reduced_motion="reduce")
        errors=[];failures=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("requestfailed",lambda req: failures.append(req.url))
        page.goto(url);page.evaluate("document.fonts.ready")
        assert page.locator("#warm-count").inner_text()=="176"
        assert page.locator("#base-staff").inner_text()=="10"
        assert page.locator("#reserve-staff").inner_text()=="12"
        for month,warm,hot in [("june","92","9"),("july","127","14"),("august","176","18")]:
            page.locator(f'[data-month="{month}"]').click()
            assert page.locator("#warm-count").inner_text()==warm
            assert page.locator("#hot-count").inner_text()==hot
            assert page.locator(f'[data-chart="{month}"]').evaluate('e=>e.classList.contains("chart-active")')
        for lead,expected in [("warm",["64","18","7"]),("hot",["82","61","43"])]:
            page.locator(f'[data-lead="{lead}"]').click()
            assert [page.locator("#funnel-"+s).inner_text() for s in ["dialog","order","paid"]]==expected
        page.locator('[data-schedule="6"]').first.click()
        assert page.locator("#base-staff").inner_text()=="9"
        page.locator('[data-schedule="5"]').first.click()
        slider=page.locator("#managers")
        for value,status in [(6,"Дефицит"),(7,"Баланс"),(8,"Резерв"),(7,"Баланс")]:
            slider.evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}',value)
            assert page.locator("#capacity-status").inner_text()==status
        if width in (1440,360):
            page.evaluate("window.scrollTo(0,0)")
            page.screenshot(path=f"novaskill-overview-{width}.png",full_page=True)
        page.locator("#staff-details").click()
        assert page.locator("#analysis-detail").is_visible()
        for scenario,minimum,value in [("launch",17,"114,5"),("peak",27,"188,2")]:
            page.locator(f'[data-scenario="{scenario}"]').click()
            assert page.locator("#minimum-shift").inner_text()==f"Минимум {minimum} в смене"
            page.locator("#detail-managers").evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}',minimum)
            assert slider.input_value()==str(minimum)
            assert page.locator("#capacity-status").inner_text()=="Баланс"
            assert page.locator("#required-hours").inner_text().startswith(value)
        page.locator('[data-scenario="base"]').click()
        page.locator("#detail-managers").evaluate('(e)=>{e.value=7;e.dispatchEvent(new Event("input",{bubbles:true}))}')
        page.locator('[data-schedule="6"]').last.click()
        assert page.locator("#base-staff").inner_text()=="9"
        page.locator('[data-schedule="5"]').last.click()
        page.locator(".method summary").click()
        assert page.locator(".method").get_attribute("open") is not None
        page.locator(".method summary").click()
        page.locator("#hero-recommendation").click()
        assert page.locator("#recommendation-body").is_visible()
        assert page.locator("#recommendation-toggle").get_attribute("aria-expanded")=="true"
        assert page.evaluate("document.activeElement.id")=="recommendation-toggle"
        layout=page.evaluate("""() => ({doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,
          viewport:innerWidth,overflow:[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1;}).map(e=>[e.tagName,e.className]).slice(0,10)})""")
        assert layout["doc"]<=width and layout["body"]<=width and not layout["overflow"],layout
        if width in (1440,360):
            page.screenshot(path=f"novaskill-detail-{width}.png",full_page=True)
        page.locator("#recommendation-toggle").click()
        assert not page.locator("#recommendation-body").is_visible()
        page.locator("#close-details").click()
        assert not page.locator("#analysis-detail").is_visible()
        page.locator("#contractor-details").click()
        assert page.locator("#analysis-detail").is_visible()
        assert not errors,errors
        assert not failures,failures
        print(f"PASS {width}x{height}: controls, synchronized detail, recommendation and no horizontal overflow.")
        page.close()
    browser.close()
