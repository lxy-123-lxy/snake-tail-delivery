"""Requires Playwright and Chromium. Optional CHROMIUM_PATH, GAME_URL, GAME_PROXY."""
import os, sys, time
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

real='--real' in sys.argv
root=Path(__file__).resolve().parents[1]
server=None
url=os.environ.get('GAME_URL')
if not url:
    class QuietHandler(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=root))
    Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:%d/'%server.server_port
with sync_playwright() as w:
    proxy=os.environ.get('GAME_PROXY')
    b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'],proxy={'server':proxy} if proxy else None)
    c=b.new_context(viewport={'width':390,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True)
    p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    if not real:
        p.add_init_script("""window._hidden=false;Object.defineProperty(document,'hidden',{get(){return window._hidden}})""")
        p.clock.install(time=100000)
        p.clock.pause_at(101000)
    response=p.goto(url+'?seed=1')
    assert response.status==200 and '蛇尾快递' in p.title()
    bounds=p.locator('#board').bounding_box()
    assert bounds['width']<390 and p.locator('footer').bounding_box()['y']<780
    p.locator('#play').tap()
    if real:
        st=time.monotonic()
        p.get_by_text('配送完成',exact=True).wait_for(timeout=185000)
        dt=time.monotonic()-st
        assert 178<dt<183,dt
        print('Real active countdown:',round(dt,3),p.locator('#timer').inner_text(),flush=True)
    else:
        session=c.new_cdp_session(p)
        def swipe(direction):
            dx,dy={'up':(0,-60),'right':(60,0),'down':(0,60),'left':(-60,0)}[direction]
            x=bounds['x']+bounds['width']/2;y=bounds['y']+bounds['height']/2
            session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx,'y':y+dy}]})
            session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        def advance(n):p.clock.run_for(245*n)
        def text(el):return p.locator('#'+el).inner_text()
        p.clock.run_for(30);advance(5)
        assert text('cargoCount')=='2 / 6',text('cargoCount')
        for d,n in [('up',2),('left',1),('up',4),('left',1),('up',8),('left',4),('up',2)]:
            swipe(d);advance(n)
        assert text('score')=='25' and text('cargoCount')=='1 / 6', (text('notice'),text('score'),text('cargoCount'))
        assert p.locator('.slots .orange').count()==1
        print('Mobile blue batch:',text('notice'),'remaining:',text('cargoCount'),flush=True)
        for d,n in [('right',11),('down',12),('left',1)]:
            swipe(d);advance(n)
        assert text('score')=='35' and text('cargoCount')=='0 / 6'
        print('Mobile orange delivery:',text('notice'),flush=True)
        elapsed=text('timer')
        p.evaluate("window._hidden=true;document.dispatchEvent(new Event('visibilitychange'))")
        p.clock.fast_forward(20000);assert text('timer')==elapsed
        p.evaluate("window._hidden=false;document.dispatchEvent(new Event('visibilitychange'))")
        advance(11)
        assert '撞到自己的尾巴' in text('notice') or '撞到边界' in text('notice') or '撞到障碍' in text('notice'),text('notice')
        assert text('score')=='35' and text('timer')!=elapsed
        p.clock.run_for(1000)
        print('Collision, then movement resumes:',text('notice'),text('timer'),flush=True)
        p.clock.fast_forward(180000)
        assert text('title')=='配送完成' and text('timer')=='0:00'
        assert p.locator('#report b').all_inner_texts()==['35','3','2','35']
        print('Mobile final:',p.locator('#report').inner_text(),flush=True)
        p.locator('#play').tap();p.clock.run_for(400)
        assert text('score')=='0' and text('timer')=='3:00',(text('score'),text('timer'),text('title'),text('notice'))
        p.reload();p.clock.run_for(50);assert text('best')=='35'
        d=b.new_page(viewport={'width':1140,'height':850});d.clock.install(time=200000);d.clock.pause_at(201000);d.goto(url+'?seed=1');d.locator('#play').click()
        d.clock.run_for(520)
        assert d.locator('#cargoCount').inner_text()=='1 / 6'
        d.keyboard.press('ArrowUp');d.clock.run_for(245)
        d.keyboard.press('KeyA');d.clock.run_for(245)
        d.keyboard.press('Escape');d.clock.run_for(100); initial=d.locator('#timer').inner_text()
        d.clock.fast_forward(5000);assert d.locator('#timer').inner_text()==initial
        assert d.locator('#title').inner_text()=='暂时休息'
        print('Desktop Arrow/WASD and manual pause:',initial,flush=True)
    assert not errors,errors
if server:server.shutdown()
