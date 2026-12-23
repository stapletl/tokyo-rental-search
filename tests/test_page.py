from helpers import *
import math
from helpers_strict import STRICT
bad=[]
def ok(name,cond,info=""):
  print(("ok  " if cond else "BAD ")+name,info); (None if cond else bad.append(name))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS)
    for w,h,t in((1360,860,False),(390,844,True)):
      x=await page(b,w,h,t,init=STRICT);cnt=lambda: x.inner_text("#count");chips=lambda: x.evaluate("[...document.querySelectorAll('#chips .chip')].map(b=>b.textContent).join(' | ')");tag="phone " if t else "laptop "
      tap=(lambda s: x.tap(s)) if t else (lambda s: x.click(s))
      ex=[]
      for i in range(1,9): await x.evaluate(f"document.querySelector('#eg button:nth-child({i})').click()");await x.wait_for_timeout(120);ex.append((await cnt()).replace("\n"," "))
      ok(tag+"examples",len(set(ex))==8,ex)
      ok(tag+"nothing matches offers a way out",await x.locator("#loose button").count()>0);await tap("#loose button:first-child");ok(tag+"loosening works","Nothing" not in await cnt(),await cnt())
      await x.evaluate("document.querySelector('#chips [data-clear]')?.click()");ok(tag+"clear all","1,500" in await cnt(),await cnt())
      await x.evaluate("scrollTo(0,300)");await tap(".want [data-m=quiet]");await tap(".want [data-m=cafes]");ok(tag+"what matters","good fit" in await cnt(),(await cnt()).replace("\n"," "));ok(tag+"badge on cards",await x.locator("#list .badge").count()>0)
      await tap("#tools [data-filters]");await x.wait_for_timeout(200);await x.select_option("#h-beds","2-");await x.fill("#h-commute_to","kichijoji");await x.dispatch_event("#h-commute_to","change");await x.select_option("#h-max_commute_minutes","50");await x.check("#ticks [data-k=parking]",force=True);ok(tag+"filters panel",(await x.inner_text("#f-show")).startswith("Show"),await x.inner_text("#f-show"));await x.screenshot(path=OUT+f"/f{w}.png")
      await tap("#f-show");ok(tag+"chips follow","50 min to Kichijoji" in await chips() and "Parking" in await chips(),await chips())
      await x.evaluate("document.querySelector('#chips [data-clear]')?.click()")
      await tap(":nth-match(#list article,1) [data-pin]");await tap(":nth-match(#list article,2) [data-pin]");await tap("#t-go");await x.wait_for_timeout(200);ok(tag+"compare",await x.locator("#cmp tbody tr").count()>=8 and await x.locator("#cmp td.win").count()>0);await x.screenshot(path=OUT+f"/c{w}.png");await x.keyboard.press("Escape");await tap("#t-clear");ok(tag+"tray clears",await x.evaluate("document.querySelector('#tray').hidden"))
      await tap(":nth-match(#list article,1) .shot");await x.wait_for_timeout(200);ok(tag+"details",await x.evaluate("document.querySelector('#sheet').open") and await x.locator("#s-body dl").count()==2);await tap("#s-body [data-map]");await x.wait_for_timeout(1200);ok(tag+"show on map",await x.locator(".pin.hot").count()==1)
      if t: await tap("#m-close");await x.wait_for_timeout(300);await x.evaluate("document.querySelector('#m-tap').click()");await x.wait_for_timeout(1200)
      else: await x.evaluate("document.querySelector('.split').scrollIntoView()");await x.wait_for_timeout(300);await tap("#m-fit");await x.wait_for_timeout(1300)
      # draw, then ask about the drawn area
      n0=await cnt();await tap("#m-draw");bx=await x.locator("#m-map").bounding_box();cx,cy=bx["x"]+bx["width"]*.5,bx["y"]+bx["height"]*(.5 if t else .5)
      if t:
        c=await x.context.new_cdp_session(x);pt=lambda i:{"x":cx+90*math.cos(i/5),"y":cy+80*math.sin(i/5)}
        await c.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[pt(0)]})
        for i in range(1,32): await c.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[pt(i)]});await x.wait_for_timeout(8)
        await c.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
      else:
        await x.mouse.move(cx+110,cy);await x.mouse.down()
        for i in range(1,40): await x.mouse.move(cx+110*math.cos(i/6.3),cy+100*math.sin(i/6.3))
        await x.mouse.up()
      await x.wait_for_timeout(700);ok(tag+"draw an area","Area you drew" in await chips(),f"{n0} -> {await cnt()}")
      if t: await x.fill("#mq","a cat flat");await tap("#m-go");await x.wait_for_timeout(1500);print(await x.evaluate("[document.querySelector(\"#m-say\").textContent,document.querySelector(\"#trace\").textContent.slice(0,200),document.querySelector(\"#m-go\").getAttribute(\"aria-disabled\")]"));await x.wait_for_function("document.querySelector('#m-say').textContent.startsWith('Done')");ok(tag+"ask from the map","Area you drew" in await chips(),await chips());await tap("#m-close");await x.wait_for_timeout(300)
      else: await x.fill("#q","a cat flat");await tap("#go");await x.wait_for_function("document.querySelector('#say').textContent.startsWith('Done')");ok(tag+"ask","Area you drew" in await chips(),await chips())
      ok(tag+"page unlocked again",await x.evaluate("!document.querySelector('nav').inert&&document.documentElement.className===''"))
      await x.evaluate("__mode='fail'");await x.fill("#q","x y z");await tap("#go");await x.wait_for_timeout(400);ok(tag+"failure message","upstream_error" in await x.inner_text("#say") and not await x.evaluate("document.body.classList.contains('waiting')||document.querySelector('#go').disabled"))
      exp=await x.evaluate("new Promise(r=>{let o;dispatchEvent(new CustomEvent('claude:export',{detail:{setRows:(s,rows)=>o=rows.length}}));r(o)})");ok(tag+"export",exp>0,exp)
      ok(tag+"no sideways scroll",await x.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    # stop button
    y=await page(b,1360,860,init="window.claude={use:async n=>n!=='sample'?null:(m,o)=>new Promise((r,j)=>o.signal.addEventListener('abort',()=>j({code:'cancelled'})))}");await y.fill("#q","slow");await y.click("#go");await y.wait_for_timeout(300);w0=await y.is_visible("#reply .stop");await y.click("#reply .stop");await y.wait_for_timeout(200);ok("stop button",w0 and not await y.is_visible("#reply") and not await y.evaluate("document.querySelector('#go').disabled"))
    # the list shows before a slow map does
    c=await b.new_context(viewport={"width":1280,"height":800});n=await c.new_page()
    async def slow(r): await asyncio.sleep(3);await r.continue_()
    await n.route("**/map/base.json",slow);await n.goto("http://127.0.0.1:8126/",wait_until="commit");await n.wait_for_selector("article",timeout=2500);ok("list does not wait for the map",not await n.evaluate("document.querySelector('#map').classList.contains('ready')"));await n.wait_for_selector("#map.ready",timeout=9000);await n.wait_for_timeout(700);ok("map joins later",await n.locator(".pin").count()>3)
    print("\nproblems:",bad or "none");await b.close()
asyncio.run(main())
