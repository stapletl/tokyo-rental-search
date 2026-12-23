# A stand-in for Claude that enforces every documented limit, so an oversized or malformed request fails here too.
from helpers import *
STRICT='''window.__log=[];window.__mode="ok";window.claude={use:async n=>n!=="sample"?null:async(m,o)=>{
 const B=x=>new TextEncoder().encode(typeof x==="string"?x:JSON.stringify(x)).length,bad=(c,t)=>{throw{code:c,message:t}};
 if(!Array.isArray(m)||m[0].role!=="user"||m.at(-1).role!=="user"||m.some(x=>!x.content.trim()||!["user","assistant"].includes(x.role)))bad("invalid_request","turns");
 if(m.reduce((a,x)=>a+B(x.content),0)>262144)bad("prompt_too_large","");if(o.cache)bad("invalid_request","cache with tools");
 const names=new Set();for(const t of o.tools){if(!/^[A-Za-z0-9_-]{1,128}$/.test(t.name)||names.has(t.name))bad("invalid_request","name "+t.name);names.add(t.name);if(!t.description||B(t.description)>1024)bad("invalid_request","description "+t.name);if(B(t.inputSchema)>4096)bad("invalid_request","schema of "+t.name+" is "+B(t.inputSchema)+" bytes");if(t.inputSchema.type!=="object")bad("invalid_request","type")}
 const call=async(n,i)=>{const r=await o.tools.find(t=>t.name===n).execute(i,{signal:new AbortController().signal});if(B(r)>32768)bad("invalid_request","result of "+n+" "+B(r));return r};
 window.__log.push({turns:m.length,bytes:m.reduce((a,x)=>a+B(x.content),0),biggest:Math.max(...o.tools.map(t=>B(t.inputSchema))),last:m.at(-1).content.slice(-170),props:Object.keys(o.tools[0].inputSchema.properties).filter(k=>/map|drawn/.test(k)).join()});
 if(window.__mode==="fail")bad("upstream_error","service");if(window.__mode==="limit")throw{code:"rate_limited",message:"x",reason:"usage_limit"};
 await call("list_options",{area:"Tokyo 23 wards"});const q=m.at(-1).content;
 const drawn=o.tools[0].inputSchema.properties.in_drawn_area;const r=await call("search_listings",{pet:"cat",max_monthly:q.includes("cheaper")?90000:200000,...(drawn?{in_drawn_area:true}:{}),limit:20});
 if(window.__mode==="cut")throw{code:"upstream_error",message:"cut",text:""};
 await call("show_homes",{homes:[{id:r.results[0].id,why:"Good value"}]});o.onText({text:"Done.",delta:"Done."});return{text:"Done "+r.total_matches+".",truncated:false}}}'''
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=ARGS);x=await page(b,1360,900,init=STRICT)
    say=lambda: x.inner_text("#say");cnt=lambda: x.inner_text("#count")
    async def ask(q,box="#q",go="#go"): await x.fill(box,q);await x.click(go);await x.wait_for_timeout(500)
    await ask("a cat flat");print("1 plain:",await say(),"|",await cnt());await ask("cheaper please");print("2 follow-up:",await say(),"|",await cnt())
    for _ in range(9): await ask("cheaper still please")
    print("3 after 11 turns:",await say(),await x.evaluate("__log.at(-1)"))
    await x.evaluate("document.querySelector('.split').scrollIntoView()");await x.wait_for_timeout(500);await x.click("#m-draw");bx=await x.locator("#m-map").bounding_box();X,Y=bx["x"]+200,bx["y"]+250
    await x.mouse.move(X,Y);await x.mouse.down()
    for dx,dy in((60,5),(120,10),(200,60),(220,160),(160,260),(60,250),(5,120)): await x.mouse.move(X+dx,Y+dy)
    await x.mouse.up();await x.wait_for_timeout(500);d=await cnt();await ask("cheaper cat flat in the area I drew");print("4 drawn:",d,"->",await say(),"|",await x.evaluate("[...document.querySelectorAll('#chips button')].map(b=>b.textContent).join(' | ')"),"|",(await x.evaluate("__log.at(-1)"))["props"]);await ask("cheaper again");print("  follow-up keeps shape:",await x.evaluate("[...document.querySelectorAll('#chips button')].map(b=>b.textContent).join(' | ')"))
    await x.evaluate("__mode='cut'");await ask("a cat flat");print("5 reply cut off:",await say(),"|",await cnt())
    await x.evaluate("__mode='fail'");await ask("a cat flat");print("6 service down:",await say(),"|",await cnt());await x.evaluate("__mode='limit'");await ask("a cat flat");print("7 usage limit:",await say())
    await x.evaluate("document.querySelector('#m-open').click()");await x.evaluate("__mode='fail'");await ask("near the river","#mq","#m-go");print("8 in the map:",await x.inner_text("#m-say"),"| box keeps:",await x.input_value("#mq"));await x.evaluate("__mode='ok'");await ask("near the river","#mq","#m-go");print("  then:",await x.inner_text("#m-say"))
    await b.close()
if __name__=="__main__": asyncio.run(main())
