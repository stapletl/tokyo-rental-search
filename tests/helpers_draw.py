from helpers import *
async def draw(x,touch=False):
  await x.click("#m-draw");await x.wait_for_timeout(500)
  b=await x.locator("#m-map").bounding_box();cx,cy=b["x"]+b["width"]/2,b["y"]+b["height"]/2;r=min(b["width"],b["height"])*.22
  import math
  await x.mouse.move(cx+r,cy);await x.mouse.down()
  for i in range(1,25): await x.mouse.move(cx+r*math.cos(i/4),cy+r*math.sin(i/4))
  await x.mouse.up();await x.wait_for_timeout(1500)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS)
    x=await page(b,1440,900,scheme="dark");await x.evaluate("document.querySelector('.split').scrollIntoView()");await x.wait_for_timeout(300)
    await x.click("#m-draw");await x.wait_for_timeout(500);await x.screenshot(path=OUT+"/d1.png");await x.click("#m-draw");await x.wait_for_timeout(300)
    await draw(x);await x.screenshot(path=OUT+"/d2.png")
    await x.click("#m-open");await x.wait_for_timeout(1500);await x.screenshot(path=OUT+"/d3.png")
    y=await page(b,390,844,touch=True,scheme="dark");await y.click("#m-tap");await y.wait_for_timeout(1200);await draw(y);await y.screenshot(path=OUT+"/d4.png")
    await b.close()
if __name__=="__main__": asyncio.run(main())
