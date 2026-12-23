from helpers_draw import *
Q="""()=>{const L=document.querySelector('#list').getBoundingClientRect();return [...document.querySelectorAll('#list article')].map(a=>{const r=a.getBoundingClientRect(),q=s=>{const e=a.querySelector(s);return e?Math.round(e.getBoundingClientRect().top-r.top):null};
 const cut=[...a.querySelectorAll('h3,.addr span,.facts,.foot .s span')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);
 const f=a.querySelector('.foot').getBoundingClientRect(),b=[...a.querySelector('.body').children].at(-2).getBoundingClientRect();
 return {h:Math.round(r.height),w:Math.round(r.width),btn:q('.acts [data-tour]'),yen:q('.yen'),facts:q('.facts'),cut,gap:Math.round(f.top-b.bottom)}})}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS);bad=[]
    def ok(n,v,i=""):
      print("ok " if v else "BAD",n,i); v or bad.append(n)
    WHY="window.claude={use:async n=>n!=='sample'?null:async(m,o)=>{const t=n=>o.tools.find(x=>x.name===n);const r=await t('search_listings').execute({prefer:{quiet:5,nightlife:4},close_to:{nightlife:20},max_monthly:150000});await t('show_homes').execute({homes:r.results.slice(0,2).map((x,i)=>({id:x.id,why:i?'Cheapest of the three.':'A calm back street 180 m from the main road, yet only 11 minutes from the bars of Shinsen, and well under your budget.'}))});return{text:'Two quiet homes near nightlife.'}}}"
    for tag,w,h,t,s in(("wide",1440,900,False,"dark"),("user",1100,900,False,"dark"),("pane",760,900,False,"light"),("phone",390,844,True,"dark"),("tiny",320,600,True,"light")):
      x=await page(b,w,h,touch=t,scheme=s);await x.evaluate("document.querySelector('#more').click();document.querySelector('#more').click();document.querySelector('#more').click()");await x.wait_for_timeout(500)
      c=await x.evaluate(Q);S=lambda k:sorted({i[k] for i in c});ok(tag+" buttons in one spot",len(S("btn"))==1 and len(S("h"))<=2 and max(S("h"))-min(S("h"))<=1,(len(c),"card",c[0]["w"],"x",S("h"),"button",S("btn"),"price",S("yen"),"facts",S("facts"),"gap",min(S("gap")),max(S("gap"))))
      cut=[z for i in c for z in i["cut"]];print("    cut short:",len(cut),"of",len(c)*6,cut[:4])
      await x.evaluate("window.scrollTo(0,scrollY+document.querySelector('.homes').getBoundingClientRect().top-80)");await x.wait_for_timeout(400);await x.screenshot(path=OUT+f"/q-{tag}.png")
      op=lambda:x.evaluate("document.querySelector('#sheet').open&&document.querySelector('#s-title').textContent")
      n1=await x.evaluate("document.querySelector('#list h3').textContent")
      for sel in("h3",".yen",".foot .s",".shot",".addr"):
        e=x.locator("#list article").first.locator(sel).first;await (e.tap() if t else e.click());await x.wait_for_timeout(150);ok(f"{tag} click {sel} opens details",await op()==n1);await x.evaluate("document.querySelector('#sheet').close()")
      e=x.locator("#list article").first.locator("[data-pin]");await (e.tap() if t else e.click());await x.wait_for_timeout(150);ok(tag+" compare does not open details",not await op() and await e.get_attribute("aria-pressed")=="true")
      if not t:
        bb=await x.locator("#list .addr").first.bounding_box();await x.mouse.move(bb["x"]+2,bb["y"]+10);await x.mouse.down();await x.mouse.move(bb["x"]+90,bb["y"]+10,steps=5);await x.mouse.up();await x.wait_for_timeout(150);ok(tag+" selecting text does not open",not await op())
        await x.locator("#list [data-open]").first.focus();await x.keyboard.press("Enter");await x.wait_for_timeout(150);ok(tag+" keyboard opens details",await op()==n1)
        await x.screenshot(path=OUT+f"/q-{tag}d.png")
      await x.close()
    for tag,w,h,t in(("ask",1100,900,False),("askp",390,844,True)):
      x=await page(b,w,h,touch=t,scheme="dark",init=WHY);await x.fill("#q","quiet but near bars please");await x.click("#ask button");await x.wait_for_timeout(1500);c=await x.evaluate(Q);ok(tag+" Claude's picks line up too",len({i["btn"] for i in c})<=2,[(i["h"],i["gap"]) for i in c][:4])
      await x.evaluate("window.scrollTo(0,scrollY+document.querySelector('.homes').getBoundingClientRect().top-80)");await x.wait_for_timeout(300);await x.screenshot(path=OUT+f"/q-{tag}.png")
    print("problems:",bad or "none");await b.close()
asyncio.run(main())
