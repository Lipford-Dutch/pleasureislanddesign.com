"""Composite Blender renders on brand cream, burn in the AI label, export web sizes."""
import io,sys,os,numpy as np
import pillow_avif
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
C=2000; CREAM=(249,246,241); ND=(15,30,48)
t=TTFont("Lato-Bold.woff2"); t.flavor=None; b=io.BytesIO(); t.save(b); b.seek(0); f=ImageFont.truetype(b,34)
y,x=np.mgrid[0:C,0:C]; e=np.minimum.reduce([x,y,C-1-x,C-1-y])/260.; fade=np.clip(e,0,1)**2*(3-2*np.clip(e,0,1))
for a in sys.argv[1:]:
    src,name=a.split("="); i=Image.open(src).convert("RGBA").resize((C,C),Image.LANCZOS); n=np.array(i); al=n[...,3]/255.
    n[...,3]=np.where(al>.98,255,al*fade*255).astype(np.uint8); c=Image.new("RGBA",(C,C),CREAM+(255,)); c.alpha_composite(Image.fromarray(n))
    d=ImageDraw.Draw(c); s="Illustration (AI-generated)"; w=d.textlength(s,font=f); X,Y=40,C-110; d.rounded_rectangle([X,Y,X+w+36,Y+70],8,fill=ND+(255,)); d.text((X+18,Y+16),s,font=f,fill=CREAM)
    c=c.convert("RGB")
    for z in(2000,1200,600):
        v=c if z==C else c.resize((z,z),Image.LANCZOS); v.save(f"out/{name}-{z}.webp",quality=86,method=6); v.save(f"out/{name}-{z}.avif",quality=60)
    c.save(f"out/{name}-2000.jpg",quality=90,optimize=True,progressive=True); print(name)
