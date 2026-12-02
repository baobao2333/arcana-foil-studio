"""Registered artwork for the shared stage, inscriptions, and each tarot suit."""
import math
import random
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
from deck import TONES

SIZE = (512, 768)

def blank():
    return Image.new("RGBA", SIZE)

@lru_cache
def font(size):
    return ImageFont.load_default(size=size)

def symbol(draw, suit, x, y, radius, color):
    def points(values):
        return [(x+a*radius, y+b*radius) for a,b in values]
    def line(values, width=1):
        draw.line(points(values), fill=color, width=width, joint="curve")
    if suit == "w":
        line([(-.55,.78),(.55,-.78)],2)
        line([(-.17,.22),(-.58,-.14),(-.56,.23),(-.17,.22)])
        line([(.13,-.16),(.60,-.33),(.53,-.02),(.13,-.16)])
    elif suit == "c":
        line([(-.70,-.60),(.70,-.60),(.53,-.04),(0,.30),(-.53,-.04),(-.70,-.60)],2)
        line([(0,.30),(0,.72),(-.42,.77),(.42,.77)],2)
    elif suit == "s":
        line([(0,-.86),(.19,-.47),(0,.34),(-.17,-.47),(0,-.86)],2)
        line([(-.48,.36),(.48,.36)],2)
        line([(0,.34),(0,.85)],2)
    else:
        draw.ellipse((x-radius*.8,y-radius*.8,x+radius*.8,y+radius*.8),outline=color,width=2)
        vertices=[(math.cos(-math.pi/2+i*4*math.pi/5)*.69,math.sin(-math.pi/2+i*4*math.pi/5)*.69) for i in range(5)]
        line(vertices+vertices[:1])

def inscription(card):
    layer = blank()
    draw = ImageDraw.Draw(layer)
    title = card["en"].upper()
    size = 23
    while draw.textlength(title, font=font(size)) > 337:
        size -= 1
    draw.text((256,720), title, font=font(size), fill="#fff0cc", anchor="ms", stroke_width=0)
    draw.text((256,30), card["mark"], font=font(20 if len(card["mark"])>2 else 24), fill="#fff0c6", anchor="ms")
    return layer

def constellation(card):
    layer=blank()
    draw=ImageDraw.Draw(layer)
    rng=random.Random(card["id"])
    for x0 in (50,363):
        pts=[(x0+rng.randrange(92),65+i*40+rng.randrange(35)) for i in range(6)]
        draw.line(pts,fill=(252,211,169,95),width=1)
        for x,y in pts:
            r=rng.choice([1,2,3])
            draw.ellipse((x-r,y-r,x+r,y+r),fill=(255,225,190,200))
    return layer

def suit_register(card):
    layer=blank()
    draw=ImageDraw.Draw(layer)
    if card["section"]=="m":
        return layer
    count=card["rank"] if card["rank"]<=10 else 1
    spacing=20
    width=(count-1)*spacing+24
    draw.rounded_rectangle((256-width/2-3,652,256+width/2+3,678),radius=12,fill=(34,26,43,224),outline="#b5947d")
    for i in range(count):
        symbol(draw,card["section"],256+(i-(count-1)/2)*spacing,665,9,"#f9d6a4")
    return layer


def octagon(rect, cut):
    l,t,r,b=rect
    return [(l+cut,t),(r-cut,t),(r,t+cut),(r,b-cut),(r-cut,b),(l+cut,b),(l,b-cut),(l,t+cut)]


@lru_cache
def sky(section):
    dark,mid,light=TONES[section]
    image=blank()
    draw=ImageDraw.Draw(image)
    start=bytes.fromhex(dark[1:])
    end=bytes.fromhex(mid[1:])
    for y in range(768):
        f=(y/768)**1.65
        color=tuple(round(a*(1-f)+b*f) for a,b in zip(start,end))
        draw.line((0,y,511,y),fill=color)
    rng=random.Random("sky-"+section)
    for _ in range(220):
        x,y=rng.randrange(512),rng.randrange(700)
        draw.point((x,y),fill=light)
        if rng.random()<.09:
            draw.line((x-2,y,x+2,y),fill=light)
            draw.line((x,y-2,x,y+2),fill=light)
    alpha=Image.new("L",SIZE)
    ImageDraw.Draw(alpha).polygon(octagon((0,0,511,767),14),fill=255)
    image.putalpha(alpha)
    return image


@lru_cache
def frame():
    image=blank()
    draw=ImageDraw.Draw(image)
    draw.polygon(octagon((0,0,511,767),14),fill="#24212c")
    for inset,color,width in [(2,"#b58e70",3),(8,"#5c4e50",2),(13,"#efcba0",1),(18,"#725b61",2)]:
        points=octagon((inset,inset,511-inset,767-inset),10)
        draw.line(points+[points[0]],fill=color,width=width)
    aperture=octagon((31,42,481,684),15)
    draw.polygon(aperture,fill=(0,0,0,0))
    draw.line(aperture+[aperture[0]],fill="#f2d0a4",width=3)
    for side in (23,489):
        for y in range(60,680,11):
            tick=5 if (y-60)%55==0 else 2
            draw.line((side-tick,y,side+tick,y),fill="#b89b81")
    draw.line((77,736,435,736),fill="#826e68")
    draw.text((256,748),"O R B I T A L   A T L A S",font=font(9),anchor="mm",fill="#d7ba9b")
    return image


def polar(x,y,r,angle):
    return (x+r*math.cos(angle),y+r*math.sin(angle))


def ring(draw,x,y,r,color,width=1):
    draw.ellipse((x-r,y-r,x+r,y+r),outline=color,width=width)


def gem(draw,x,y,r,color):
    draw.polygon([(x,y-r*1.4),(x+r*.48,y),(x,y+r*1.4),(x-r*.48,y)],fill=color)
    draw.polygon([(x,y-r*1.4),(x,y+r*1.4),(x-r*.48,y)],fill="#956f69")


@lru_cache
def foreground():
    image=blank()
    draw=ImageDraw.Draw(image)
    gem(draw,47,508,15,"#f2dab0")
    gem(draw,461,238,12,"#f5caa6")
    return image


def instrument(card):
    housing,mechanism,hand=(blank() for _ in range(3))
    shell,face,needle=map(ImageDraw.Draw,(housing,mechanism,hand))
    section,rank=card["section"],card["rank"]
    dark,mid,light=TONES[section]
    rng=random.Random(card["id"])
    x,y=256,362
    radius=136+(rank%5)*3
    brass="#d6af7d"
    ivory="#ffe6bd"
    for cx in (183,329):
        shell.line((cx,499,232 if cx<x else 280,553),fill=brass,width=7)
    shell.polygon([(225,543),(287,543),(295,561),(320,567),(320,578),(192,578),(192,567),(217,561)],
                  fill="#6c5054",outline=brass,width=2)
    shell.line((198,572,313,572),fill=ivory,width=2)
    shell.ellipse((x-radius-5,y-radius-5,x+radius+5,y+radius+5),fill="#252330",outline=brass,width=4)
    ring(shell,x,y,radius,light,2)
    shell.ellipse((x-radius+14,y-radius+14,x+radius-14,y+radius-14),fill=dark,outline=brass,width=2)
    for i in range(90):
        a=math.tau*i/90
        shell.line((polar(x,y,radius-2,a),polar(x,y,radius-(11 if i%5==0 else 5),a)),fill=ivory if i%5==0 else brass)
    count=4+rank%9
    tilt=rng.random()*math.tau
    if section=="m":
        for j in range(3):
            points=[]
            turn=tilt+j*math.pi/3
            for i in range(121):
                a=math.tau*i/120
                u,v=108*math.cos(a),45*math.sin(a)
                points.append((x+u*math.cos(turn)-v*math.sin(turn),y+u*math.sin(turn)+v*math.cos(turn)))
            face.line(points,fill=(light,brass,mid)[j],width=3)
    elif section=="c":
        for j in range(4):
            pts=[(x+i,y+12*j-21+12*math.sin(i/28+tilt+j*.4)) for i in range(-92,93)]
            face.line(pts,fill=(light,mid)[j%2],width=3)
        ring(face,x,y,84,brass,2)
    elif section=="w":
        for i in range(count):
            a=tilt+math.tau*i/count
            face.polygon([polar(x,y,31,a-.35),polar(x,y,109,a),polar(x,y,51,a+.26)],fill=mid,outline=light,width=2)
    elif section=="s":
        for j in range(3):
            pts=[polar(x,y,103-j*19,tilt+i*math.pi/2+j*.22) for i in range(4)]
            face.line(pts+[pts[0]],fill=(light,brass,mid)[j],width=3)
    else:
        for j in range(3):
            ring(face,x,y,55+j*22,(mid,brass,light)[j],2)
        for i in range(count):
            a=tilt+math.tau*i/count
            sx,sy=polar(x,y,79,a)
            ring(face,sx,sy,15,light,2)
    for i in range(count):
        sx,sy=polar(x,y,113,tilt+math.tau*i/count)
        face.ellipse((sx-3,sy-3,sx+3,sy+3),fill=ivory)
    angle=tilt-1.4
    tip=polar(x,y,130,angle)
    shoulder=polar(x,y,14,angle+math.pi/2)
    counter=polar(x,y,66,angle+math.pi)
    needle.polygon([tip,shoulder,counter,polar(x,y,14,angle-math.pi/2)],fill=ivory,outline=brass,width=2)
    needle.polygon([tip,(x,y),shoulder,counter],fill="#a47664")
    needle.ellipse((x-11,y-11,x+11,y+11),fill=mid,outline=ivory,width=3)
    shell.text((x,603),f"PLATE  {rank:02d}",font=font(13),fill=light,anchor="mm")
    return housing,mechanism,hand
