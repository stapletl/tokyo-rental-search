"""Shared by every test: serves ../web on a local port and opens it in Chromium. Pictures go to tests/out."""
import os,asyncio,functools,http.server,threading,sys,json
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));WEB=os.environ.get("PAGE",os.path.join(HERE,"..","web"));OUT=os.path.join(HERE,"out");os.makedirs(OUT,exist_ok=True)
ARGS=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
PORT=int(os.environ.get('PORT','8126'))
class Q(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k): super().__init__(*a,directory=WEB,**k)
  def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),Q);threading.Thread(target=srv.serve_forever,daemon=True).start()
async def page(b,w,h,touch=False,scheme="light",dpr=1,init=None):
  c=await b.new_context(viewport={"width":w,"height":h},has_touch=touch,is_mobile=touch,color_scheme=scheme,device_scale_factor=dpr);x=await c.new_page()
  x.on("pageerror",lambda e:print("PAGEERROR",str(e)[:300]));x.on("console",lambda m:m.type=="error" and "fonts" not in m.text and "ERR_" not in m.text and print("CONSOLE",m.text[:200]))
  x.on("response",lambda r:r.status>=400 and print("HTTP",r.status,r.url))
  if init: await x.add_init_script(init)
  await x.goto(f"http://127.0.0.1:{PORT}/");await x.wait_for_selector("#map.ready",timeout=20000);await x.wait_for_selector("article");await x.wait_for_timeout(500);return x
