from helpers_draw import *
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS);bad=[]
    def ok(n,v,i=""):
      print("ok " if v else "BAD",n,i); v or bad.append(n)
    for tag,w,h,t,s in(("wide",1440,900,False,"dark"),("mid",1024,720,False,"light"),("pane",760,900,False,"dark"),("phone",390,844,True,"dark"),("tiny",320,600,True,"light")):
      x=await page(b,w,h,touch=t,scheme=s)
      yen=lambda:x.evaluate("[...document.querySelectorAll('#list .yen')].map(e=>+e.textContent.replace(/[^0-9]/g,''))")
      name=lambda:x.evaluate("document.querySelector('#list h3').textContent")
      y=lambda:x.evaluate("(()=>{const r=document.querySelector('#results').getBoundingClientRect(),l=document.querySelector('.homes').getBoundingClientRect(),m=document.querySelector('#map').getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),Math.round(l.top),Math.round(m.top),Math.round(m.bottom),innerHeight,document.documentElement.scrollWidth-innerWidth]})()")
      first=await name()
      await x.evaluate("document.getElementById('mark').scrollIntoView()");await x.wait_for_timeout(500);await x.screenshot(path=OUT+f"/s-{tag}1.png")
      await x.click("#more");await x.evaluate("window.scrollBy(0,2600)");await x.wait_for_timeout(500);a=await y();ok(tag+" bar stays on screen",abs(a[0])<=1 and a[6]<=0,a)
      if w>=1000: ok(tag+" map clears the bar",a[3]>=a[1] and a[4]<=a[5],a)
      await x.screenshot(path=OUT+f"/s-{tag}2.png")
      await x.select_option("#sort","monthly_low");await x.wait_for_timeout(700);v=await yen();a=await y();ok(tag+" cheapest first",v==sorted(v) and len(v)==18,v[:4]);ok(tag+" back at the first home",a[1]<=a[2]<=a[1]+30,a)
      await x.screenshot(path=OUT+f"/s-{tag}3.png")
      await x.select_option("#sort","monthly_high");await x.wait_for_timeout(300);v=await yen();ok(tag+" dearest first",v==sorted(v,reverse=True),v[:4])
      await x.select_option("#sort","best_fit");await x.wait_for_timeout(300);ok(tag+" back to the usual order",first==await name());await x.select_option("#sort","monthly_high");await x.wait_for_timeout(300)
      # adding a filter keeps the order; turning a preference on or off too
      await x.evaluate("document.querySelector('.matters [data-m]').click()");await x.wait_for_timeout(300);v=await yen();ok(tag+" order survives a change",v==sorted(v,reverse=True) and await x.input_value("#sort")=="monthly_high")
      await x.evaluate("document.querySelector('.matters [data-m]').click()");await x.wait_for_timeout(300)
      ok(tag+" commute waits for a commute",await x.evaluate("document.querySelector('#sort option[value=commute]').disabled"))
      # the map has its own
      if t: await x.evaluate("scrollTo(0,0)");await x.click("#m-tap")
      else: await x.click("#m-open")
      await x.wait_for_timeout(1300);ok(tag+" map shows the same order",(await x.input_value(".m-row .sort select"))=="monthly_high" and await x.locator(".m-row .sort").is_visible())
      hot0=await x.evaluate("[...document.querySelectorAll('.pin.pick,.pin.best,.pin.hot')].length")
      await x.select_option(".m-row .sort select","newest");await x.wait_for_timeout(500);v=await x.evaluate("[...document.querySelectorAll('#m-cards [data-home]')].slice(0,8).map(e=>e.dataset.home)")
      e=await x.evaluate("document.querySelector('#sort').value");ok(tag+" both controls agree",e=="newest",v[:3]);await x.screenshot(path=OUT+f"/s-{tag}4.png")
      await x.click("#m-close");await x.wait_for_timeout(500);
    print("problems:",bad or "none");await b.close()
if __name__=="__main__": asyncio.run(main())
