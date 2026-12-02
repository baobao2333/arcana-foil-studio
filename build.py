"""Build a self-contained viewer, indexed proof sheet and editable OpenRaster deck."""
import argparse
import base64
import hashlib
from io import BytesIO
import json
from pathlib import Path
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED

import numpy as np
from PIL import Image, ImageDraw
from artwork import SIZE, blank, constellation, font, foreground, frame, inscription, instrument, sky, suit_register
from deck import catalogue

ROOT = Path(__file__).resolve().parent
DELIVERY = ROOT / "dist"
MODULES = ("finishes", "optics", "software-print", "render", "particles", "controls")
SUBJECT = ("subject-base", "subject-detail", "subject-front")
LABELS = {"sky": "Star field", "constellation": "Constellation", "frame": "Embossed frame",
          "subject-base": "Subject base", "subject-detail": "Subject detail", "subject-front": "Subject front",
          "gems": "Foreground gems", "pips": "Suit register", "inscription": "Letterpress"}

def encoded(image, fmt, **kwargs):
    out=BytesIO()
    image.save(out,fmt,**kwargs)
    return out.getvalue()

def cropped(name,image,x=0,y=0,z=0,slope=0,micro=0,coat=.72):
    bounds=image.getchannel("A").getbbox()
    if not bounds:return None
    l,t,r,b=bounds
    return (dict(name=name,rect=[x+l,y+t,r-l,b-t],z=z,slope=slope,micro=micro,coat=coat),image.crop(bounds))

def spot_mask(stack):
    field=Image.new("L",SIZE)
    for layer,im in stack:
        pixels=np.asarray(im).astype(np.float32)/255
        rgb=pixels[:,:,:3]
        lum=rgb@np.array([.299,.587,.114],np.float32)
        light=np.clip((lum-.48)/.41,0,1)
        light=light*light*(3-2*light)
        tint=np.clip((rgb[:,:,0]-rgb[:,:,1])*1.7+.35,0,1)
        weight=layer["coat"]*(.24+.76*np.maximum(tint,light))
        field.paste(Image.fromarray((weight*255).astype("uint8")),tuple(layer["rect"][:2]),im.getchannel("A"))
    ink=Image.new("RGBA",SIZE,"white")
    ink.putalpha(field)
    return ink

def open_raster(card,stack,merged):
    out=BytesIO()
    root=ET.Element("image",{"version":"0.0.3","w":"512","h":"768","name":card["cn"],"xres":"72","yres":"72"})
    group=ET.SubElement(root,"stack")
    with ZipFile(out,"w") as archive:
        archive.writestr("mimetype","image/openraster",compress_type=ZIP_STORED)
        mask_path="data/spot-mask.png"
        ET.SubElement(group,"layer",{"name":"Foil and spot UV mask","src":mask_path,"x":"0","y":"0",
                                     "opacity":"1.0","composite-op":"svg:src-over","visibility":"hidden"})
        archive.writestr(mask_path,encoded(spot_mask(stack),"PNG",compress_level=3))
        for i,(layer,im) in enumerate(reversed(stack)):
            name=layer["name"]
            path=f"data/{i:02}-{name}.png"
            x,y=layer["rect"][:2]
            ET.SubElement(group,"layer",{"name":LABELS[name],"src":path,"x":str(x),"y":str(y),
                                        "opacity":"1.0","composite-op":"svg:src-over","visibility":"visible"})
            archive.writestr(path,png_bytes(im))
        archive.writestr("stack.xml",ET.tostring(root,encoding="UTF-8",xml_declaration=True),compress_type=ZIP_DEFLATED)
        archive.writestr("mergedimage.png",encoded(merged,"PNG",compress_level=2))
        thumb=merged.copy();thumb.thumbnail((256,256),Image.Resampling.LANCZOS)
        archive.writestr("Thumbnails/thumbnail.png",encoded(thumb,"PNG"))
    return out.getvalue()

png_cache={}
def png_bytes(im):
    key=digest(im)
    if key not in png_cache:png_cache[key]=encoded(im,"PNG",compress_level=3)
    return png_cache[key]

def digest(im):
    return hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()[:20]

def wall_ink(inside):
    im=Image.new("RGB",(2,96))
    stops=[(0,"#f4ce9f"),(.06,"#b18d80"),(.12,"#614954"),(.35,"#504051"),(.74,"#332738"),(.87,"#78606a"),(1,"#c7a08a")]
    if inside:stops=[(0,"#caa087"),(.10,"#694e5c"),(.66,"#3d2e44"),(1,"#17121d")]
    from PIL import ImageColor
    for y in range(96):
        t=y/95
        for (a,ca),(b,cb) in zip(stops,stops[1:]):
            if a<=t<=b:
                f=(t-a)/(b-a);color=tuple(round(x*(1-f)+v*f) for x,v in zip(ImageColor.getrgb(ca),ImageColor.getrgb(cb)))
                im.putpixel((0,y),color);im.putpixel((1,y),color);break
    return im


def subject_layers(card, art_dir):
    folder = art_dir / card["id"] if art_dir else None
    if folder is None or not folder.exists():
        return instrument(card)
    layers = []
    for name in SUBJECT:
        path = folder / (name + ".png")
        if not path.is_file():
            raise ValueError(f"Missing registered layer: {path}")
        with Image.open(path) as im:
            if im.size != SIZE or "A" not in im.getbands():
                raise ValueError(f"Expected a 512 x 768 image with alpha: {path}")
            layer = im.convert("RGBA")
        if not layer.getchannel("A").getbbox():
            raise ValueError(f"Empty subject layer: {path}")
        layers.append(layer)
    return layers


def artwork_stack(card, art_dir):
    stack = [cropped("sky",sky(card["section"]),z=-32,coat=.18),
             cropped("constellation",constellation(card),z=-21),
             cropped("frame",frame(),z=19,coat=.92)]
    for name,image,depth,motion in zip(SUBJECT,subject_layers(card,art_dir),
                                       (54.5,54.8,55.15),(0,.65,1.55),strict=True):
        stack.append(cropped(name,image,z=depth,slope=-.216,micro=motion,coat=.88))
    stack.extend([cropped("gems",foreground(),z=75),cropped("pips",suit_register(card),z=24),
                  cropped("inscription",inscription(card),z=19.2)])
    return [item for item in stack if item is not None]


def texture(assets, image, key=None, lossless=False):
    key = key or digest(image)
    if key not in assets:
        data = encoded(image,"WEBP",quality=92,method=3,lossless=lossless)
        assets[key] = base64.b64encode(data).decode("ascii")
    return key


def write_viewer(cards, assets):
    data = json.dumps(dict(cards=cards,assets=assets),ensure_ascii=False,separators=(",",":"))
    modules = "\n".join((ROOT/"web"/(name+".js")).read_text("utf8") for name in MODULES)
    shell = (ROOT/"web"/"studio.html").read_text("utf8")
    notice = (ROOT/"LICENSE").read_text("utf8")
    html = shell.replace("__LICENSE__",notice).replace("__SCRIPT__",modules).replace("__ARCHIVE__",data)
    output = DELIVERY/"arcana.html"
    temp = output.with_suffix(".html.tmp")
    temp.write_text(html,"utf8")
    temp.replace(output)


def build(art_dir=None):
    if art_dir and not art_dir.is_dir():
        raise ValueError(f"Artwork directory does not exist: {art_dir}")
    cards = catalogue()
    assets = {}
    for wall in ("inner-wall","outer-wall"):
        texture(assets,wall_ink(wall=="inner-wall"),wall)
    DELIVERY.mkdir(exist_ok=True)
    index = Image.new("RGB",(9*166+20,9*238+53),"#211b29")
    labels = ImageDraw.Draw(index)
    labels.text((16,14),"ORBITAL ATLAS   /   78",font=font(23),fill="#ffe5bc")
    temp = DELIVERY/"layers.zip.tmp"
    with ZipFile(temp,"w",allowZip64=True) as archive:
        archive.write(ROOT/"LICENSE","LICENSE.txt")
        if art_dir:
            archive.writestr("ARTWORK.txt","The project license covers the generated instrument artwork. "
                             "The rights to user-supplied artwork remain with the respective rights holders.\n")
        for i,card in enumerate(cards):
            stack = artwork_stack(card,art_dir)
            card["layers"] = []
            merged = blank()
            for layer,image in stack:
                merged.alpha_composite(image,tuple(layer["rect"][:2]))
                record = dict(layer,asset=texture(assets,image))
                if layer["name"]=="frame" or layer["name"] in SUBJECT:
                    key = "ink-"+record["asset"]
                    if key not in assets:
                        # Restrict the classic spectral band to the lighter printed areas.
                        mask = image.convert("L").point(lambda v:max(0,min(255,(v-50)*1.7))).convert("RGB")
                        texture(assets,mask,key,lossless=True)
                    record["mask"] = key
                card["layers"].append(record)
            archive.writestr("OpenRaster/"+card["id"]+".ora",open_raster(card,stack,merged))
            thumb = merged.convert("RGB").resize((136,204),Image.Resampling.LANCZOS)
            left,top = 16+(i%9)*166,54+(i//9)*238
            index.paste(thumb,(left,top))
            labels.text((left,top+209),card["en"],font=font(13),fill="#f4dfcc")
    temp.replace(DELIVERY/"layers.zip")
    index.save(DELIVERY/"index.jpg",quality=88,optimize=True)
    write_viewer(cards,assets)
    print(f"Built {len(cards)} cards and {len(assets)} shared textures in {DELIVERY}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--art-dir",type=Path,help="Directory of card-specific, registered RGBA layer sets")
    build(parser.parse_args().art_dir)
