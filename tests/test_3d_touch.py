from test_3d_viewer import OPEN
from test_3d_controls import ST,go,ok,bad
from helpers import *
SC="visualViewport.scale"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS)
    for w,h in((390,844),(360,740)):
      x=await page(b,w,h,touch=True,dpr=2);st=lambda:x.evaluate(ST);await go(x,"TR-1330","s");await x.tap(".deck [data-do=help]");await x.wait_for_timeout(300);await x.screenshot(path=OUT+f"/help{w}.jpg",type="jpeg",quality=85);ok(f"{w} help shows touch first",(await x.text_content(".help h3"))=="Touch");await x.tap(".help .shut");ok(f"{w} help closes",not await x.is_visible(".help"))
      await x.tap(".deck [data-do=help]");await x.wait_for_timeout(200);await x.evaluate("document.querySelector('#tour [data-side=n]').click()");ok(f"{w} any other control closes help",not await x.is_visible(".help"))
      c=await x.context.new_cdp_session(x);T=lambda ty,pts:c.send("Input.dispatchTouchEvent",{"type":ty,"touchPoints":[{"x":a,"y":q,"id":i} for i,(a,q) in enumerate(pts)]})
      for sel in("#tour .who","#tour [data-side=e]"):
        r=await x.evaluate("s=>{const q=document.querySelector(s).getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]}",sel);await T("touchStart",[(r[0]-15,r[1]),(r[0]+15,r[1])])
        for i in range(1,9): await T("touchMove",[(r[0]-15-i*9,r[1]),(r[0]+15+i*9,r[1])])
        await T("touchEnd",[]);await x.wait_for_timeout(300);z=await x.evaluate(SC);ok(f"{w} pinching {sel} leaves the page alone",abs(z-1)<.01,z)
      await x.tap("[data-floor='1']");await x.tap("[data-walls=low]");await x.wait_for_timeout(400);await x.tap("[data-do=home]");await x.wait_for_timeout(300);ok(f"{w} start view restores floors and walls",await x.get_attribute("[data-floor=null]","aria-pressed")=="true" and await x.get_attribute("[data-walls=cut]","aria-pressed")=="true" and await x.get_attribute("[data-side=s]","aria-pressed")=="true");await x.wait_for_timeout(2500);await x.screenshot(path=OUT+f"/view{w}.jpg",type="jpeg",quality=85)
      r=await x.evaluate("[...document.querySelectorAll('#tour .deck .seg:last-child,#tour .home3,#tour .zoom')].map(e=>Math.round(e.getBoundingClientRect().height))");ok(f"{w} one height for that row",max(r)-min(r)<=1,r);await x.close()
    x=await page(b,1280,720);st=lambda:x.evaluate(ST);await go(x,"TR-1378","s")
    await x.focus("[data-do=in]")
    for _ in range(14): await x.keyboard.press("Enter")
    ok("focus stays on + at the limit",await x.evaluate("document.activeElement.dataset.do")=="in");await x.keyboard.press("0");await x.wait_for_timeout(1800);await x.evaluate("[...document.querySelectorAll('.names button')].find(e=>e.tabIndex===0).focus()");await x.keyboard.press("1");await x.wait_for_timeout(200);ok("keys go on working after a floor key",await x.evaluate("document.querySelector('#tour').contains(document.activeElement)"));await x.keyboard.press("a");await x.wait_for_timeout(200);ok("A shows all floors",await x.get_attribute("[data-floor=null]","aria-pressed")=="true")
    await x.keyboard.press("s");await x.wait_for_timeout(1500);await x.mouse.move(640,300)
    for _ in range(7): await x.mouse.wheel(0,-120);await x.wait_for_timeout(50)
    g=await st();await x.click("[data-floor='2']");await x.wait_for_timeout(300);q=await st();ok("a floor picked while close keeps the distance",abs(q["r"]/g["r"]-1)<.2,(g["r"],q["r"]))
    await x.keyboard.press("0");await x.wait_for_timeout(1500);await x.mouse.move(60,600)
    for _ in range(6): await x.mouse.wheel(0,-120);await x.wait_for_timeout(50)
    await x.wait_for_timeout(3000);await x.screenshot(path=OUT+"/edge.jpg",type="jpeg",quality=85);g=await x.evaluate("(()=>{const v=document.querySelector('#tour').view,b=v.stage.box,g=v.state.goal;return g.x>=b[0]&&g.x<=b[2]&&g.z>=b[1]&&g.z<=b[3]})()");ok("zooming beside the home stays with it",g)
    await x.keyboard.press("0");await x.keyboard.press("t");await x.wait_for_timeout(6000);await x.screenshot(path=OUT+"/top3.jpg",type="jpeg",quality=90);await x.keyboard.press("Escape");await x.wait_for_timeout(200)
    await x.click("#list article .yen");await x.wait_for_selector("#s-body .go3");await x.focus("#s-body .reel");await x.keyboard.press("Alt+ArrowRight");await x.wait_for_timeout(200);ok("Alt and an arrow do not turn the pictures",await x.evaluate("document.querySelector('#s-body [data-at=\"0\"]').getAttribute('aria-current')")=="true")
    await x.click("#s-body [data-pin]");await x.wait_for_timeout(200);await x.keyboard.press("Escape");await x.wait_for_timeout(300);ok("focus returns to the card after Compare",await x.evaluate("!!document.activeElement.closest('#list')"));await x.close()
    # graphics lost for good while the details are open
    x=await page(b,1280,720);await x.click("#list article .yen");await x.wait_for_function("document.querySelectorAll('#s-body figure canvas').length>=1",timeout=60000);await x.evaluate("document.querySelector('#tour').view.stage.r.getContext().getExtension('WEBGL_lose_context').loseContext()");await x.wait_for_timeout(5000);await x.wait_for_function("document.querySelectorAll('#s-body figure canvas').length>=4",timeout=90000);ok("photos start afresh when the graphics never return",await x.evaluate("document.querySelectorAll('#tour').length")==1);await x.close()
    print("problems:",bad or "none");await b.close()
if __name__=="__main__": asyncio.run(main())
