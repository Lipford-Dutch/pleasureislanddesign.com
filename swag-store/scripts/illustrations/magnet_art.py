"""Flat artwork for the refrigerator magnet, from brand colors and fonts."""
import io
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
def F(f,s,w=None):
    t=TTFont(f); t.flavor=None; b=io.BytesIO(); t.save(b); b.seek(0); o=ImageFont.truetype(b,s)
    if w: o.set_variation_by_axes([w])
    return o
W,H=2450,1400; NAVY=(30,58,95); ND=(15,30,48); CR=(249,246,241); G=(196,151,59)
i=Image.new("RGB",(W,H),CR); d=ImageDraw.Draw(i)
l=Image.open("logo-dark.png").convert("RGBA"); lw=2000; l=l.resize((lw,l.height*lw//l.width),Image.LANCZOS); i.paste(l,((W-lw)//2,150),l)
d.rectangle([W//2-110,660,W//2+110,670],fill=G)
f=F("PlayfairDisplay-Variable.woff2",92,600); d.text((W/2,770),"The Standard for Refined Cabinetry",font=f,fill=NAVY,anchor="mm")
d.rectangle([0,900,W,H],fill=NAVY); d.rectangle([0,900,W,912],fill=G)
f=F("Lato-Bold.woff2",190); d.text((W/2,1065),"(910) 444-1230",font=f,fill=CR,anchor="mm")
f=F("Lato-Bold.woff2",74); d.text((W/2,1230),"pleasureislanddesign.com",font=f,fill=CR,anchor="mm")
f=F("Lato-Regular.woff2",54); d.text((W/2,1325),"Wilmington & Coastal NC",font=f,fill=(157,191,184),anchor="mm")
i.save("magnet.png")
