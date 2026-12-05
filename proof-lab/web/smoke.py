"""Browser regression test for the actual one-file release."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROME"))
    for w in (1280, 390, 320, 768):
        page = browser.new_page(viewport=dict(width=w, height=880))
        errors = []
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(Path("dist/index.html").resolve().as_uri())
        q=page.locator
        def nav(i):
            q(f'nav [data-view="{i}"]').click()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (i,w)
        def has(id,text):
            assert text in q("#"+id).inner_text(),(id,text)
        has('state','A#2')
        if os.getenv('SHOT'):
            page.screenshot(path=f'build/replay-{w}.png',full_page=True)
        q('[data-policy=EDF]').click()
        has('state','B#1')
        q('#budget').select_option('5')
        has('panel','live JS only')
        q('#next').click()
        q('#zoom').click()
        q('#seek').press('End')
        has('state','End')
        nav(3)
        has('state','A#1 ≠ B#1')
        q('[data-proof=skip_release_fails]').first.click()
        has('panel','No open goals')
        q('#declaration').select_option('fuel_exact')
        q('[data-proof=block_exact]').click()
        has('panel','extend_slice')
        nav(1)
        nav(2)
        nav(4)
        q('#family').select_option('1')
        q('#sizes').select_option('0')
        assert q('#trials circle').count()==18
        nav(5)
        has('panel','Rejected')
        nav(6)
        q('[data-topic="5"]').click()
        q('#panel [data-view="0"]').click()
        q('#values').fill('4 7 4 1')
        q('#seek').press('End')
        has('lists','agree')
        q('#values').fill('-1')
        has('lists','Enter')
        q('#values').fill('')
        has('lists','∅')
        for i in (1,2,4,5):
            nav(i)
        q('#case').select_option('paper')
        q('[data-policy=FP]').click()
        has('outcome','late')
        q('[data-policy=RM]').click()
        has('outcome','0 missed')
        q('#case').select_option('cpu')
        assert not errors, errors
        print("Browser checks passed",w)
        page.close()
    browser.close()
