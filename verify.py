"""Verify the exported collection and its offline navigation, finish and motion controls."""
from io import BytesIO
import hashlib
import json
import statistics
import xml.etree.ElementTree as ET
from zipfile import ZipFile
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
import os
from build import DELIVERY, ROOT
from deck import catalogue

cards=catalogue()
url=(DELIVERY/"arcana.html").as_uri()
cache=DELIVERY/"checks"
cache.mkdir(exist_ok=True,parents=True)

def packages():
    body_art=set()
    with ZipFile(DELIVERY/"layers.zip") as full:
        assert full.testzip() is None
        assert len([path for path in full.namelist() if path.endswith(".ora")])==78 and len(cards)==78
        assert full.read("LICENSE.txt").decode("utf8").splitlines()[0]=="MIT License"
        for index,c in enumerate(cards,1):
            stem=c["id"]
            with ZipFile(BytesIO(full.read("OpenRaster/"+stem+".ora"))) as ora:
                assert ora.read("mimetype")==b"image/openraster"
                assert ora.testzip() is None
                xml=ET.fromstring(ora.read("stack.xml")); layers=xml.findall(".//layer")
                merged=Image.new("RGBA",(512,768))
                assert xml.get("name")==c["cn"]
                names=[l.get("name") for l in layers]
                assert {"Subject detail","Subject base","Subject front","Embossed frame"}<=set(names)
                assert layers[0].get("name")=="Foil and spot UV mask" and layers[0].get("visibility")=="hidden"
                assert ("Suit register" in names)==(c["section"]!="m")
                for layer in reversed(layers):
                    raw=ora.read(layer.get("src")); im=Image.open(BytesIO(raw)).convert("RGBA")
                    bounds=im.getchannel("A").getbbox();assert bounds
                    if layer.get("name")=="Subject base":
                        body_art.add(hashlib.sha256(raw).digest())
                    if layer.get("name")=="Subject detail":
                        assert im.width>20 and im.height>18,(c["id"],im.size)
                    if layer.get("visibility")!="hidden":
                        merged.alpha_composite(im,(int(layer.get("x")),int(layer.get("y"))))
                ref=Image.open(BytesIO(ora.read("mergedimage.png"))).convert("RGBA")
                assert merged.tobytes()==ref.tobytes()
    assert len(body_art)==78

def run_browser():
    errors=[];net=[]
    with sync_playwright() as p:
        b=p.chromium.launch(channel=os.environ.get("BROWSER_CHANNEL","chromium"),headless=True)
        context=b.new_context(viewport={"width":1150,"height":800},offline=True)
        page=context.new_page();page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r:net.append(r.url.split(":")[0]))
        page.goto(url);page.wait_for_selector('#view[data-card="01-magician"]')
        mode=page.locator("#view").get_attribute("data-renderer")
        assert mode=="WebGL",mode
        assert page.locator("#finish-choice").input_value()=="classic"
        assert page.locator("#flare").input_value()=="off" and page.locator("#flare-color").is_disabled()
        assert page.locator("#finish-choice option").count()==18
        ids=page.locator("#finish-choice option").evaluate_all("options=>options.map(o=>o.value)")
        page.click("#finish-next");page.click("#finish-prev");assert page.locator("#finish-choice").input_value()=="classic"
        for i,c in enumerate(cards):
            page.select_option("#section",c["section"]) if page.locator("#section").input_value()!=c["section"] else None
            page.select_option("#pick",str(i));page.wait_for_selector(f'#view[data-card="{c["id"]}"]')
            assert page.locator("#title").inner_text()==c["cn"]
            if mode=="WebGL":
                variations=page.evaluate("""() => {
                  const gl=view.getContext('webgl'),pixels=new Uint8Array(view.width*view.height*4),signatures=new Set();
                  for(const option of picker.options){
                    applyFinish(option.value);
                    gl.readPixels(0,0,view.width,view.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                    let h=2166136261;
                    for(let i=0;i<pixels.length;i+=332)for(let k=0;k<3;k++)h=Math.imul(h^pixels[i+k],16777619);
                    signatures.add(h);
                  }
                  return signatures.size;
                }""")
                assert variations==18,(c["id"],variations)
        page.click("#next");page.wait_for_selector('#view[data-card="00-fool"]')
        page.evaluate("()=>{for(let i=0;i<29;i++)document.getElementById('next').click()}")
        page.wait_for_selector(f'#view[data-card="{cards[29]["id"]}"]')
        page.select_option("#section","m");page.select_option("#pick","1")
        page.wait_for_selector('#view[data-card="01-magician"]')
        samples=[]
        for material in ids:
            page.select_option("#finish-choice",material)
            samples.append(Image.open(BytesIO(page.locator("#view").screenshot())).convert("RGB"))
        diffs=[sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3 for i,a in enumerate(samples) for b in samples[i+1:]]
        assert min(diffs)>.55,min(diffs)
        page.select_option("#finish-choice","classic");page.focus("#view");page.keyboard.press("ArrowRight")
        page.wait_for_function("x>.2");page.click("#reset");page.wait_for_function("x===0 && y===0")
        flare_results=check_particles(page)
        page.select_option("#flare","dust")
        page.click("#spin");page.wait_for_function("Math.abs(x)>.12")
        intervals=page.evaluate("""()=>new Promise(resolve=>{let t=performance.now(),ds=[];function measure(now){
        ds.push(now-t);t=now;if(ds.length===91)resolve(ds.slice(1));else requestAnimationFrame(measure)}
        requestAnimationFrame(measure)})""")
        page.click("#reset");page.wait_for_function("raf===0 && x===0 && y===0")
        page.screenshot(path=cache/"desktop.jpg",quality=90)
        info=page.evaluate("""()=>({textures:images.size,cards:cards.length,actor:cards[1].layers.filter(l=>['subject-base','subject-detail','subject-front'].includes(l.name)).map(l=>[l.name,l.z,l.micro])})""")
        assert "http" not in net and "https" not in net
        mobile=b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True,has_touch=True,offline=True)
        phone=mobile.new_page();phone.on("pageerror",lambda e:errors.append(str(e)));phone.goto(url)
        phone.wait_for_selector('#view[data-card="01-magician"]')
        box=phone.locator("#view").bounding_box();sx=int(box["x"]+box["width"]/2);sy=int(box["y"]+box["height"]/2)
        cdp=mobile.new_cdp_session(phone)
        for kind,pts in [("touchStart",[{"x":sx,"y":sy}]),("touchMove",[{"x":sx+86,"y":sy+40}]),("touchEnd",[])]:
            cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":pts})
        phone.wait_for_function("x>.45")
        phone.select_option("#finish-choice","ice");phone.select_option("#flare","petals")
        phone.select_option("#flare-color","rose")
        assert phone.evaluate("document.documentElement.scrollWidth<=innerWidth")
        phone.screenshot(path=cache/"mobile.jpg",quality=90)
        fallback=context.new_page();fallback.on("pageerror",lambda e:errors.append(str(e)))
        fallback.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(n,...args){return n.includes('webgl')?null:get.call(this,n,...args)}""")
        fallback.goto(url);fallback.wait_for_selector('#view[data-renderer="Canvas 2D"]')
        hashes=[]
        for material in ids:
            fallback.select_option("#finish-choice",material)
            hashes.append(hashlib.sha256(fallback.locator("#view").screenshot()).digest())
        assert len(set(hashes))==18
        check_particles(fallback)
        fallback.click("#next");fallback.wait_for_selector('#view[data-card="02-priestess"]')
        page.select_option("#finish-choice","ice");page.select_option("#flare","arc")
        page.evaluate("view.getContext('webgl').getExtension('WEBGL_lose_context').loseContext()")
        page.wait_for_selector('#view[data-renderer="Canvas 2D"]')
        page.click("#next");page.wait_for_selector('#view[data-card="02-priestess"]')
        assert page.locator("#finish-choice").input_value()=="ice" and page.locator("#flare").input_value()=="arc"
        b.close()
    assert not errors,errors
    print(json.dumps({"cards":78,"finishes":18,"particles":flare_results,"renderer":mode,"medianFrameMs":round(statistics.median(intervals),2),
                      "p95FrameMs":round(sorted(intervals)[85],2),"minFinishPixelDifference":round(min(diffs),2),**info},ensure_ascii=False))

def check_particles(page):
    sample="""()=>{const canvas=el('particles'),pix=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let hash=17,count=0; for(let i=0;i<pix.length;i+=4){if(pix[i+3]>5){count++;hash=Math.imul(hash^i^pix[i]^pix[i+2]^pix[i+3],16777619)}}
      return [count,hash]}"""
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("()=>{window.baseDraws=0;const draw=renderer.draw;renderer.draw=(...args)=>{baseDraws++;return draw(...args)}}")
    start=page.evaluate("baseDraws")
    signatures=[]
    for kind in ["dust","orbit","comet","embers","bubbles","arc","petals"]:
        page.select_option("#flare",kind)
        count,h=page.evaluate(sample);assert count>50,(kind,count)
        signatures.append(h)
    assert len(set(signatures))==7
    page.select_option("#flare-color","blue");alternate=page.evaluate(sample)
    assert alternate[1]!=signatures[-1]
    page.wait_for_timeout(120);assert alternate==page.evaluate(sample)
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_function("("+sample+")()[1]!=="+str(alternate[1]))
    assert page.evaluate("baseDraws")==start
    page.select_option("#finish-choice","prism")
    assert page.locator("#flare").input_value()=="petals" and page.locator("#flare-color").input_value()=="blue"
    page.click("#next");page.wait_for_selector('#view[data-card="02-priestess"]')
    assert page.locator("#finish-choice").input_value()=="prism" and page.evaluate(sample)[0]>50
    page.click("#prev");page.wait_for_selector('#view[data-card="01-magician"]')
    page.select_option("#flare","off");assert page.evaluate(sample)[0]==0
    page.select_option("#finish-choice","classic");page.select_option("#flare","dust");page.select_option("#flare-color","card")
    page.select_option("#flare","off")
    return len(signatures)

if __name__=="__main__":
    packages()
    run_browser()
