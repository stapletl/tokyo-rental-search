from helpers import *
import math
OPEN="""([i,s])=>{const l=document.querySelector('#list');const b=document.createElement('button');b.dataset.tour=i;if(s)b.dataset.side=s;l.appendChild(b);b.click();b.remove()}"""
async def main():
  bad=[]
  def ok(n,v,i=""):
    print("ok " if v else "BAD",n,i); v or bad.append(n)
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS)
    for tag,w,h,t in[q for q in(("laptop",1280,800,False),("phone",390,844,True)) if q[0] in sys.argv[1:]]:
      x=await page(b,w,h,touch=t,scheme="dark");errs=[];x.on("pageerror",lambda e:errs.append(str(e)[:200]));x.on("console",lambda m:m.type=="error" and "fonts" not in m.text and "ERR_" not in m.text and errs.append(m.text[:200]))
      st=lambda:x.evaluate("(async()=>{const v=document.querySelector('#tour').view;return {...v.state.goal}})()");cur=lambda:x.evaluate("(async()=>{const v=document.querySelector('#tour').view;return {...v.state.cur}})()")
      tap=lambda s:x.tap(s) if t else x.click(s)
      await tap("#list article:nth-child(1) [data-tour]");await x.wait_for_selector("#tour.on",timeout=40000);await x.wait_for_timeout(1500);ok(tag+" opens from the card",True)
      g0=await st();cx,cy=w/2,h*.45
      if not t:
        await x.mouse.move(cx,cy);await x.mouse.down();await x.mouse.move(cx+160,cy+40,steps=6);await x.mouse.up();await x.wait_for_timeout(300);g=await st();ok(tag+" drag turns",abs(g["th"]-g0["th"])>.3 and abs(g["ph"]-g0["ph"])>.05)
        g0=await st();await x.mouse.wheel(0,-500);await x.wait_for_timeout(200);g=await st();ok(tag+" wheel zooms in",g["r"]<g0["r"]*.75)
        g0=g;await x.mouse.down(button="right");await x.mouse.move(cx+100,cy,steps=4);await x.mouse.up(button="right");await x.wait_for_timeout(200);g=await st();ok(tag+" right-drag moves",math.hypot(g["x"]-g0["x"],g["z"]-g0["z"])>.2 and abs(g["th"]-g0["th"])<1e-6)
        await x.wait_for_timeout(1500);g0=await st();await x.mouse.dblclick(cx+80,cy+40);await x.wait_for_timeout(300);g=await st();ok(tag+" double click zooms to the spot",g["r"]<g0["r"]*.7 or g["r"]<=3.01,(g0["r"],g["r"]))
        await x.keyboard.press("0");await x.wait_for_timeout(200)
        for k,f in(("ArrowLeft",lambda a,b:b["th"]!=a["th"]),("ArrowUp",lambda a,b:b["ph"]!=a["ph"]),("+",lambda a,b:b["r"]<a["r"]),("-",lambda a,b:b["r"]>a["r"]),("Shift+ArrowRight",lambda a,b:b["x"]!=a["x"] or b["z"]!=a["z"]),("e",lambda a,b:b["th"]!=a["th"]),("t",lambda a,b:b["ph"]<.05)):
          a=await st();await x.keyboard.press(k);await x.wait_for_timeout(120);c=await st();ok(f"{tag} key {k}",f(a,c))
      else:
        c=await x.context.new_cdp_session(x);T=lambda ty,pts:c.send("Input.dispatchTouchEvent",{"type":ty,"touchPoints":[{"x":a,"y":q,"id":i} for i,(a,q) in enumerate(pts)]})
        await T("touchStart",[(cx,cy)]);[await T("touchMove",[(cx+i*15,cy)]) for i in range(1,8)];await T("touchEnd",[]);await x.wait_for_timeout(300);g=await st();ok(tag+" swipe turns",abs(g["th"]-g0["th"])>.2)
        g0=g;await T("touchStart",[(cx-40,cy),(cx+40,cy)]);[await T("touchMove",[(cx-40-i*8,cy),(cx+40+i*8,cy)]) for i in range(1,8)];await T("touchEnd",[]);await x.wait_for_timeout(300);g=await st();ok(tag+" pinch zooms in",g["r"]<g0["r"]*.7,(g0["r"],g["r"]))
        g0=g;await T("touchStart",[(cx-40,cy),(cx+40,cy)]);[await T("touchMove",[(cx-40,cy+i*10),(cx+40,cy+i*10)]) for i in range(1,8)];await T("touchEnd",[]);await x.wait_for_timeout(300);g=await st();ok(tag+" two fingers move",math.hypot(g["x"]-g0["x"],g["z"]-g0["z"])>.2)
      for s in"nesw":
        await tap(f"#tour [data-side={s}]");await x.wait_for_timeout(150);ok(f"{tag} side {s} marked",await x.get_attribute(f"#tour [data-side={s}]","aria-pressed")=="true")
      for m in("low","full","cut"): await tap(f"[data-walls={m}]");await x.wait_for_timeout(100)
      await tap("[data-do=names]");await x.wait_for_timeout(900);n=await x.evaluate("[...document.querySelectorAll('.names button:not(.off)')].length");await tap("[data-do=names]");await x.wait_for_timeout(1500);m=await x.evaluate("[...document.querySelectorAll('.names button:not(.off)')].length");ok(tag+" names toggle",n==0 and m>0,(n,m))
      a=await st();await tap("[data-do=spin]");await x.wait_for_timeout(1500);c=await st();ok(tag+" spin",c["th"]!=a["th"]);await tap("[data-do=home]");await x.wait_for_timeout(300);ok(tag+" start view stops spin",await x.get_attribute("[data-do=spin]","aria-pressed")=="false")
      over=await x.evaluate("(()=>{const r=[...document.querySelectorAll('#tour .bar3>*,#tour .deck>*,#tour .side>*,#tour .storeys:not([hidden])')].map(e=>[e.className,e.getBoundingClientRect()]).filter(([,q])=>q.width);const o=[];for(const [c,q] of r)if(q.left<0||q.right>innerWidth+.5||q.top<0||q.bottom>innerHeight+.5)o.push('off '+c);for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i][1],b=r[j][1];if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)o.push(r[i][0]+' x '+r[j][0])}return o})()");ok(tag+" nothing overlaps",not over,over)
      await tap("[data-do=details]");await x.wait_for_timeout(600);ok(tag+" details from the 3D view",await x.evaluate("document.querySelector('#sheet').open&&!document.querySelector('#tour').open"))
      await x.wait_for_function("document.querySelectorAll('#s-body figure canvas').length>=4",timeout=60000);ok(tag+" four photos arrive",True)
      await tap("#s-body [data-at='2']");await x.wait_for_timeout(900);cap=await x.text_content("#s-body .cap");ok(tag+" picture 2 shown",cap=="From the east",cap)
      await tap("#s-body .go3");await x.wait_for_selector("#tour.on",timeout=40000);await x.wait_for_timeout(800);ok(tag+" opens at that side",await x.get_attribute("#tour [data-side=e]","aria-pressed")=="true")
      await x.keyboard.press("Escape");await x.wait_for_timeout(500);ok(tag+" Escape goes back to the details",await x.evaluate("document.querySelector('#sheet').open&&!document.querySelector('#tour').open"))
      await x.keyboard.press("Escape");await x.wait_for_timeout(300);ok(tag+" and closes them",not await x.evaluate("document.querySelector('#sheet').open"))
      for i in range(4): await x.evaluate(OPEN,[["TR-1330","TR-1378","TR-1007","TR-1002"][i],None]);await x.wait_for_timeout(120);await x.keyboard.press("Escape")
      await x.evaluate(OPEN,["TR-1378","s"]);await x.wait_for_selector("#tour.on",timeout=40000);await x.wait_for_timeout(500);await tap("[data-floor='1']");await x.wait_for_timeout(700);ok(tag+" floors",await x.get_attribute("[data-floor='1']","aria-pressed")=="true")
      ok(tag+" no errors",not errs,errs[:3]);await x.close()
    if 'none' not in sys.argv: print('problems:',bad or 'none');await b.close();return
    x=await page(b,1280,800,init="HTMLCanvasElement.prototype.getContext=new Proxy(HTMLCanvasElement.prototype.getContext,{apply(f,t,a){return /webgl/.test(a[0])?null:Reflect.apply(f,t,a)}})") if False else None
    c=await b.new_context(viewport={"width":1280,"height":800});x=await c.new_page();await x.add_init_script("delete window.WebGL2RenderingContext");await x.goto(f"http://127.0.0.1:{PORT}/");await x.wait_for_selector("article");ok("without WebGL the card offers details",await x.locator("#list article").first.locator("text=Details").count()==1 and await x.locator("[data-tour]").count()==0);await x.click("#list article .yen");await x.wait_for_timeout(300);ok("and the details show the plan alone",await x.locator("#s-body figure").count()==1 and await x.locator("#s-body .go3").count()==0)
    print("problems:",bad or "none");await b.close()
if __name__=="__main__": asyncio.run(main())
