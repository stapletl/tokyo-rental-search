from helpers import *
bad=[]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS)
    for wait in(0,120,400,900):
      x=await page(b,1280,800,scheme="dark");await x.click("#list article:nth-child(1) .yen");await x.wait_for_selector("#s-body .go3");await x.wait_for_timeout(1500)
      await x.click("#s-body [data-at='2']");await x.wait_for_timeout(wait);await x.click("#s-body .go3");await x.wait_for_selector("#tour.on",timeout=40000);side=await x.evaluate("[...document.querySelectorAll('#tour [data-side]')].find(b=>b.ariaPressed==='true')?.dataset.side");print("ok " if side=="e" else "BAD","view kept after",wait,"ms",side);side=="e" or bad.append(wait);await x.close()
    print('problems:',bad or 'none');await b.close()
asyncio.run(main())
