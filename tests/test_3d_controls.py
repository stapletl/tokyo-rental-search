# Checks for each control problem the reviewers found, plus the pictures being real pictures.
from test_3d_viewer import OPEN
from helpers import *
import math
bad=[]
def ok(n,v,i=""):
  print("ok " if v else "BAD",n,i); v or bad.append(n)
ST="(()=>{const s=document.querySelector('#tour').view.state;return {...s.goal,fit:s.fit}})()"
async def go(x,i,s=None): await x.evaluate(OPEN,[i,s]);await x.wait_for_selector("#tour.on",timeout=60000);await x.wait_for_timeout(1500)
FLAT="""()=>[...document.querySelectorAll('#s-body figure canvas')].map(c=>{const d=c.getContext('2d').getImageData(c.width*.2|0,c.height*.2|0,c.width*.6|0,c.height*.6|0).data;let s=new Set();for(let i=0;i<d.length;i+=404)s.add((d[i]>>4)*256+(d[i+1]>>4)*16+(d[i+2]>>4));return s.size})"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS)
    if "a" in PARTS:
      x=await page(b,1280,720);st=lambda:x.evaluate(ST);await go(x,"TR-1007")
      n=await x.evaluate("(()=>{const e=[...document.querySelectorAll('.names button:not(.off)')][0].getBoundingClientRect();return [e.x+e.width/2,e.y+e.height/2]})()");g=await st();await x.mouse.move(*n);await x.mouse.wheel(0,-300);await x.wait_for_timeout(200);q=await st();ok("wheel works on a name",q["r"]<g["r"]*.8)
      n=await x.evaluate("(()=>{const e=[...document.querySelectorAll('.names button:not(.off)')][0].getBoundingClientRect();return [e.x+e.width/2,e.y+e.height/2]})()");await x.mouse.move(*n);await x.mouse.down();await x.mouse.move(n[0]+120,n[1],steps=5);await x.wait_for_timeout(700);g=await st();await x.mouse.up();await x.wait_for_timeout(300);q=await st();ok("drag works on a name",abs(g["th"])>0);ok("no lurch after a pause",abs(g["th"]-q["th"])<.01,(g["th"],q["th"]))
      await x.keyboard.press("0");await x.wait_for_timeout(1500);g=await st()
      await x.evaluate("""async()=>{const t=document.querySelector('.pad'),f=(k,x,y,s)=>t.dispatchEvent(new PointerEvent(k,{pointerId:1,clientX:x,clientY:y,bubbles:true,button:0,pointerType:'touch'}));t.setPointerCapture=()=>{};for(let i=0;i<4;i++){f('pointerdown',600+i*8,300);for(let j=1;j<5;j++){f('pointermove',600+i*8+j*18,300);await new Promise(r=>setTimeout(r,12))}f('pointerup',672+i*8,300);await new Promise(r=>setTimeout(r,220))}}""");await x.wait_for_timeout(300);q=await st();ok("quick swipes do not zoom",abs(q["r"]-g["r"])<.01 and q["th"]!=g["th"])
      await x.keyboard.press("0");await x.wait_for_timeout(1800);n=await x.evaluate("(()=>{const e=[...document.querySelectorAll('.names button:not(.off)')][1].getBoundingClientRect();return [e.x+e.width/2,e.y+e.height/2]})()");g=await st();await x.mouse.click(*n);await x.wait_for_timeout(300);q=await st();ok("a click on a name goes there",q["r"]<g["r"]*.8,(g["r"],q["r"]))
      await x.click("[data-do=spin]");await x.wait_for_timeout(400);await x.mouse.move(640,360);await x.mouse.down();await x.mouse.move(700,360,steps=3);await x.mouse.up();ok("spin stops when you drag",await x.get_attribute("[data-do=spin]","aria-pressed")=="false")
      for _ in range(12): await x.keyboard.press("+")
      ok("zoom in stops at the limit",await x.get_attribute("[data-do=in]","aria-disabled")=="true")
      for _ in range(22): await x.keyboard.press("-")
      ok("zoom out stops at the limit",await x.get_attribute("[data-do=out]","aria-disabled")=="true");await x.keyboard.press("?");ok("help opens",await x.is_visible(".help"));await x.keyboard.press("Escape");ok("Escape closes help first",not await x.is_visible(".help") and await x.is_visible("#tour .deck"))
      f=await x.evaluate("[...document.querySelectorAll('.names button')].every(e=>e.classList.contains('off')?e.tabIndex<0:e.tabIndex===0)");ok("names can be reached by Tab",f)
      # point under the pointer stays put while zooming in
      await x.keyboard.press("s");await x.wait_for_timeout(2500);P="""([px,py])=>{const v=document.querySelector('#tour').view,s=v.stage,c=s.cam,o=c.position,q=o.clone().set(px/innerWidth*2-1,1-py/innerHeight*2,.5).unproject(c).sub(o).normalize(),t=(.05-o.y)/q.y;return [o.x+q.x*t,o.z+q.z*t]}""";a=await x.evaluate(P,[800,420]);await x.mouse.move(800,420)
      for _ in range(4): await x.mouse.wheel(0,-200);await x.wait_for_timeout(60)
      await x.wait_for_timeout(3000);c=await x.evaluate(P,[800,420]);ok("the spot under the pointer stays there",math.dist(a,c)<.08,math.dist(a,c));await x.keyboard.press("Escape");await x.close()
    if "b" in PARTS:
      x=await page(b,1280,720);st=lambda:x.evaluate(ST);await go(x,"TR-1330","s");v=await x.evaluate("""(()=>{const v=document.querySelector('#tour').view,s=v.stage,c=s.cam,f=s.floors[1].f,l=f.labels[0],p=c.position.clone().set(l.x,s.lift[1],l.z).project(c);return [(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight,s.lift[1]]})()""");await x.mouse.move(v[0],v[1])
      for _ in range(7): await x.mouse.wheel(0,-200);await x.wait_for_timeout(50)
      await x.wait_for_timeout(1500);g=await st();ok("zooming in stays on the upper floor",abs(g["y"]-v[2])<1 and g["r"]<8,(g["y"],v[2],g["r"]));await x.screenshot(path=OUT+"/up.jpg",type="jpeg",quality=85)
      await x.keyboard.press("t");await x.wait_for_timeout(4000);await x.screenshot(path=OUT+"/top.jpg",type="jpeg",quality=85);await x.keyboard.press("s");await x.wait_for_timeout(2500);await x.screenshot(path=OUT+"/stack.jpg",type="jpeg",quality=85)
      g=await st();await x.mouse.move(640,300);await x.mouse.down();await x.mouse.move(760,300,steps=4);await x.wait_for_timeout(120);await x.mouse.up();await x.wait_for_timeout(200);g=await st();await x.click("[data-floor='1']");await x.wait_for_timeout(500);q=await st();ok("another floor keeps the angle",abs(q["th"]-g["th"])<.01 and abs(q["ph"]-g["ph"])<.01);await x.wait_for_timeout(2500);await x.screenshot(path=OUT+"/f2.jpg",type="jpeg",quality=85)
      await x.click("[data-floor=null]");await x.wait_for_timeout(500);q=await st();ok("and back",abs(q["th"]-g["th"])<.01 and abs(q["r"]/g["r"]-1)<.02,(g["r"],q["r"]))
      await x.evaluate("history.back()");await x.wait_for_timeout(600);ok("Back closes the 3D view",await x.evaluate("!document.querySelector('#tour').open"));await x.click("#list article .yen");await x.wait_for_timeout(500);await x.click("#s-body .go3");await x.wait_for_selector("#tour.on",timeout=60000);await x.evaluate("history.back()");await x.wait_for_timeout(500);ok("Back returns to the details",await x.evaluate("!document.querySelector('#tour').open&&document.querySelector('#sheet').open"));await x.evaluate("history.back()");await x.wait_for_timeout(500);ok("then to the page",await x.evaluate("!document.querySelector('#sheet').open&&location.pathname==='/'"))
      # lost graphics
      await go(x,"TR-1007","s");g=await st();await x.evaluate("window.L3=document.querySelector('#tour').view.stage.r.getContext().getExtension('WEBGL_lose_context');L3.loseContext()");await x.wait_for_timeout(500);ok("a message while the graphics are away",await x.evaluate("!document.querySelector('#tour').classList.contains('on')&&/Reloading/.test(document.querySelector('.wait').textContent)"));await x.evaluate("L3.restoreContext()");await x.wait_for_selector("#tour.on",timeout=60000);await x.wait_for_timeout(4000);q=await st();ok("the view is kept",abs(g["r"]-q["r"])<.01);await x.screenshot(path=OUT+"/back.jpg",type="jpeg",quality=85);await x.keyboard.press("Escape")
      await x.click("#list article .yen");await x.wait_for_timeout(1500);await x.evaluate("L3.loseContext()");await x.wait_for_timeout(600);await x.evaluate("L3.restoreContext()");await x.wait_for_function("document.querySelectorAll('#s-body figure canvas').length>=4",timeout=90000);r=await x.evaluate(FLAT);ok("photos survive it",min(r)>12,r);await x.close()
    if "c" in PARTS:
      x=await page(b,390,844,touch=True,dpr=2);st=lambda:x.evaluate(ST);await go(x,"TR-1330","s");await x.wait_for_timeout(2000);await x.screenshot(path=OUT+"/ph1.jpg",type="jpeg",quality=85);await x.tap("[data-side=t]");await x.wait_for_timeout(4000);await x.screenshot(path=OUT+"/ph2.jpg",type="jpeg",quality=85);await x.tap("[data-side=s]");await x.wait_for_timeout(1500);c=await x.context.new_cdp_session(x);T=lambda ty,pts:c.send("Input.dispatchTouchEvent",{"type":ty,"touchPoints":[{"x":a,"y":q,"id":i} for i,(a,q) in enumerate(pts)]})
      await T("touchStart",[(200,400)]);[await T("touchMove",[(200+i*15,400)]) for i in range(1,8)];await T("touchEnd",[]);await x.wait_for_timeout(1500);g=await st();await x.set_viewport_size({"width":844,"height":390});await x.wait_for_timeout(3500);q=await st();ok("turning the phone keeps the closeness",q["r"]/q["fit"]>.8 and abs(q["th"]-g["th"])<.01,(g["r"],q["r"]));await x.screenshot(path=OUT+"/ph3.jpg",type="jpeg",quality=85)
      await x.tap("[data-do=details]");await x.wait_for_timeout(1500);r=await x.evaluate("(()=>{const g=document.querySelector('#s-body .go3').getBoundingClientRect(),t=document.querySelector('.thumbs').getBoundingClientRect();return [g.bottom,t.bottom,innerHeight]})()");ok("gallery fits a phone held sideways",r[1]<=r[2],r);await x.wait_for_function("document.querySelectorAll('#s-body figure canvas').length>=5",timeout=90000);await x.tap("[data-at='3']");await x.wait_for_timeout(1500);await x.screenshot(path=OUT+"/ph4.jpg",type="jpeg",quality=85)
      for w,h in((390,844),(320,568)):
        await x.set_viewport_size({"width":w,"height":h});await x.wait_for_timeout(1200);r=await x.evaluate("(()=>{const t=[...document.querySelectorAll('.thumbs button')].map(e=>e.getBoundingClientRect());return [Math.max(...t.map(q=>q.right)),Math.max(...[...document.querySelectorAll('.thumbs span')].map(e=>e.scrollWidth-e.parentNode.clientWidth))]})()");ok(f"thumbnails fit at {w}",r[0]<=w-10 and r[1]<=1,r);await x.screenshot(path=OUT+f"/ph{w}.jpg",type="jpeg",quality=85)
      r=await x.evaluate(FLAT);ok("photos have content on a phone",min(r)>12,r);await x.tap("#s-body .go3");await x.wait_for_selector("#tour.on",timeout=60000);await x.wait_for_timeout(2500);await x.screenshot(path=OUT+"/ph320t.jpg",type="jpeg",quality=85);await x.close()
    if "d" in PARTS:
      # slow and failed downloads
      x=await page(b,960,640);hold=asyncio.Event()
      async def slow(r): await hold.wait();await r.continue_()
      await x.route("**/three.js",slow);await x.click("#list article:nth-child(1) [data-tour]");await x.wait_for_timeout(300);ok("the button shows it is busy",await x.locator("[data-tour][aria-busy=true]").count()==1);await x.click("#list article:nth-child(2) .yen");await x.wait_for_timeout(200);hold.set();await x.wait_for_timeout(3500);ok("a late 3D view does not open over the details",await x.evaluate("document.querySelector('#sheet').open&&!document.querySelector('#tour')?.open"));await x.close()
      x=await page(b,960,640);await x.route("**/three.js*",lambda r:r.abort());await x.click("#list article:nth-child(1) [data-tour]");await x.wait_for_timeout(1200);ok("a failed download says so",await x.is_visible("#toast"),await x.text_content("#toast"));ok("and keeps the button",await x.locator("[data-tour]").count()>3);await x.unroute("**/three.js*");await x.click("#list article:nth-child(1) [data-tour]")
      try: await x.wait_for_selector("#tour.on",timeout=30000);ok("and works on the next try",True)
      except Exception: ok("and works on the next try",False)
      await x.close()
    print("problems:",bad or "none");await b.close()
PARTS=sys.argv[1] if len(sys.argv)>1 else "abcd"
if __name__=="__main__": asyncio.run(main())
