from helpers_draw import *
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS);bad=[]
    def ok(n,v,i=""):
      print("ok " if v else "BAD",n,i); v or bad.append(n)
    for tag,w,h,t in(("laptop",1440,900,False),("small laptop",1024,700,False),("phone",390,844,True),("tiny phone",320,600,True)):
      x=await page(b,w,h,touch=t,scheme="light" if tag=="small laptop" else "dark")
      if t: await x.click("#m-tap");await x.wait_for_timeout(1200)
      else: await x.evaluate("document.querySelector('.split').scrollIntoView()");await x.wait_for_timeout(300)
      vis=lambda:x.locator("#m-clear").is_visible()
      chips=lambda:x.evaluate("document.body.innerText.includes('Area you drew')")
      cnt=lambda:x.evaluate("[...document.querySelectorAll('.pin,.maplibregl-marker')].length")
      ok(tag+" hidden with no area",not await vis())
      await draw(x);ok(tag+" shown after drawing",await vis() and await chips());await x.screenshot(path=OUT+f"/k-{tag[:3]}{w}a.png")
      # zoom so that both buttons show together
      if not t: await x.click("#m-in")
      else:
        bx=await x.locator("#m-map").bounding_box();cx,cy=bx["x"]+bx["width"]/2,bx["y"]+bx["height"]/2
        await x.mouse.move(cx,cy);await x.mouse.down();await x.mouse.move(cx+60,cy+30,steps=6);await x.mouse.up()
      await x.wait_for_timeout(1500);await x.screenshot(path=OUT+f"/k-{tag[:3]}{w}b.png")
      both=await x.evaluate("(()=>{const r=i=>document.getElementById(i).getBoundingClientRect(),a=r('m-here'),c=r('m-clear');return [a.width>0,!(a.right<=c.left||c.right<=a.left||a.bottom<=c.top||c.bottom<=a.top),a.left,a.right,c.left,c.right,innerWidth]})()");ok(tag+" both buttons, no overlap",both[0] and not both[1] and both[5]<=both[6] and both[4]>=0,both)
      # drawing again hides it, stopping brings it back
      await x.click("#m-draw");h1=await vis();await x.click("#m-draw");ok(tag+" hidden while redrawing",not h1 and await vis())
      await x.wait_for_timeout(600);await x.click("#m-clear");await x.wait_for_timeout(700)
      ok(tag+" cleared",not await vis() and not await chips());await x.screenshot(path=OUT+f"/k-{tag[:3]}{w}c.png")
      # the "homes in this area" box can be cleared too, and a double click doesn't undo it
      if not t:
        await x.click("#m-out");await x.wait_for_timeout(1400);await x.click("#m-in");await x.wait_for_timeout(1400)
        if await x.locator("#m-here").is_visible() and await x.locator("#m-here").is_enabled():
          bb=await x.locator("#m-here").bounding_box();await x.mouse.dblclick(bb["x"]+bb["width"]/2,bb["y"]+bb["height"]/2);await x.wait_for_timeout(700)
          ok(tag+" double click keeps the box",await vis());await x.locator("#m-clear").focus();await x.keyboard.press("Enter");await x.wait_for_timeout(600)
          ok(tag+" keyboard clears box",not await vis() and await x.evaluate("document.activeElement.id")=="m-draw")
        else: ok(tag+" show-here button",False)
    print("problems:",bad or "none");await b.close()
asyncio.run(main())
