"""Cloth-simulated garments. usage: garments.py kind(men|women)-(ss|tank) color out.png [res] [samples]"""
import bpy, bmesh, sys, math, numpy as np
from shapely.geometry import Polygon, Point, LineString
from shapely import contains_xy
kind,color,out=sys.argv[1:4]; RES=int(sys.argv[4]) if len(sys.argv)>4 else 700; SPP=int(sys.argv[5]) if len(sys.argv)>5 else 48
fit,style=kind.split("-")
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def lin(rgb): return tuple(((c/255)/12.92 if c/255<=.04045 else ((c/255+.055)/1.055)**2.4) for c in rgb)
COL={"grey":(122,126,128),"olive":(84,88,56),"maroon":(142,16,42)}[color]
CD=(-.42,-.9)
def bez(p0,p1,p2,n=14):
    t=np.linspace(0,1,n)[:,None]; return (1-t)**2*np.array(p0)+2*t*(1-t)*np.array(p1)+t**2*np.array(p2)
# right-half outline (x>0), units = dm-ish; y up
def outline(neck_depth):
    w=dict(chest=2.75,waist=2.72,hem=2.78,sh=2.25,neck=.88,len=7.3,sho=.42) if fit=="men" else dict(chest=2.4,waist=2.02,hem=2.5,sh=1.88,neck=.86,len=6.6,sho=.40)
    top=3.5; L=[]
    nk=(w["neck"],top)
    L.append(bez((0,top-neck_depth),(w["neck"]*.92,top-neck_depth),nk))
    if style=="ss":
        sx=w["sh"]; sy=top-w["sho"]*(sx-w["neck"])/(sx-w["neck"]+.3)
        ln=1.75 if fit=="men" else 1.15
        end=(sx+ln*.80,sy-ln*.78); cw=1.72 if fit=="men" else 1.38
        d=np.array(CD); d/=np.linalg.norm(d); under=(end[0]+d[0]*cw,end[1]+d[1]*cw*.92)
        arm=(w["chest"],top-2.55 if fit=="men" else top-2.2)
        L.append(np.array([nk,(sx,sy)])); L.append(bez((sx,sy),(sx+.3,sy-.1),end)); L.append(np.array([end,under])); L.append(np.array([under,arm]))
    else:
        sw=.92 if fit=="men" else .62
        s=(w["neck"]+sw,top-.2); arm=(w["chest"],top-2.75 if fit=="men" else top-2.4)
        L.append(np.array([nk,s])); L.append(bez(s,(s[0]-.12 if fit=="men" else s[0]-.28,arm[1]+.15),arm,22))
    b=top-w["len"]
    L.append(bez(arm,(w["waist"]-(.05 if fit=="men" else .28),(arm[1]+b)/2+.3),(w["hem"],b),24))
    L.append(bez((w["hem"],b),(w["hem"]*.5,b-.12),(0,b-.12),16))
    return L[0],np.concatenate(L[1:]),w,top
def openres(P,h):
    keep=np.r_[True,np.linalg.norm(np.diff(P,axis=0),axis=1)>1e-6]; ls=LineString(P[keep]); n=max(2,round(ls.length/h)); return np.array([ls.interpolate(i/n,normalized=True).coords[0] for i in range(n+1)])
def dens(P,h):
    ls=LineString(np.vstack([P,P[:1]])); n=int(ls.length/h); return np.array([ls.interpolate(i/n,normalized=True).coords[0] for i in range(n)])
H=.075
front_nd={"ss":1.0,"tank":1.45 if fit=="men" else 1.6}[style]; back_nd={"ss":.22,"tank":.45 if fit=="men" else .75}[style]
from scipy.spatial import Delaunay
def panel(nd):
    nk_,rs_,w,top=outline(nd); a_=openres(nk_,H); b_=openres(rs_,H); R_=np.vstack([a_[:-1],b_]); B=np.vstack([R_,(R_[1:-1]*[-1,1])[::-1]]); poly=Polygon(B).buffer(0)
    xs=np.arange(-6,6,H); ys=np.arange(-5,5,H*.866); G=np.array([(x+(j%2)*H/2,y) for j,y in enumerate(ys) for x in xs])
    inn=poly.buffer(-H*.6); G=G[contains_xy(inn,G[:,0],G[:,1])]
    V=np.vstack([B,G]); T=Delaunay(V).simplices; c=V[T].mean(1); T=T[contains_xy(poly,c[:,0],c[:,1])]
    a=V[T]; cr=(a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0]); T[cr<0]=T[cr<0][:,::-1]
    return V,T,len(B),w,top
Vf,Tf,nf,w,top=panel(front_nd); Vb,Tb,nb,_,_=panel(back_nd)
rng=np.random.default_rng({"men":3,"women":8}[fit]+(20 if style=="tank" else 0))
vf=np.c_[Vf,np.full(len(Vf),.16)]; vb=np.c_[Vb,np.full(len(Vb),.04)]
V=np.vstack([vf,vb]); T=np.vstack([Tf,Tb[:,::-1]+len(vf)])
# sew: boundary verts excluding hem, neck, sleeve openings -> weld where outlines coincide
from scipy.spatial import cKDTree
bf,bb=Vf[:nf],Vb[:nb]; tree=cKDTree(bb); d,j=tree.query(bf)
hemy=top-w["len"]+.02
def opening(p):
    if p[1]<hemy: return True
    x=abs(p[0])
    if x<w["neck"]-.01 and p[1]>0: return True
    if style=="tank":
        P_arm_top=top-.2; arm=top-(2.75 if fit=="men" else 2.4)
        return x>w["neck"]+(.95 if fit=="men" else .65)*.99-.02 and arm+.02<p[1]<P_arm_top-.02 or (arm+.02<p[1]<P_arm_top-.02)
    ln=1.75 if fit=="men" else 1.15
    sx=w["sh"]; sy=top-w["sho"]*(sx-w["neck"])/(sx-w["neck"]+.3); e=np.array((sx+ln*.80,sy-ln*.78)); cw=1.72 if fit=="men" else 1.38
    dd=np.array(CD); dd/=np.linalg.norm(dd); u=np.array((e[0]+dd[0]*cw,e[1]+dd[1]*cw*.92)); q=np.array((x,p[1]))
    t=np.clip(np.dot(q-e,u-e)/np.dot(u-e,u-e),0,1); return np.linalg.norm(q-(e+t*(u-e)))<.012 and .03<t<.97
remap=np.arange(len(V))
for i in range(nf):
    if not opening(bf[i]) and d[i]<1e-5 : 
        k=len(vf)+j[i]
        if remap[k]==k: remap[k]=i; V[i,2]=.1
T=remap[T]; T=np.array([t for t in T if len(set(t))==3])
used=np.unique(T); idx=-np.ones(len(V),int); idx[used]=np.arange(len(used)); T=idx[T]; rest=V[used]; isf=used<len(vf)
me=bpy.data.meshes.new("g"); me.from_pydata(rest.tolist(),[],T.tolist()); me.update()
uv=me.uv_layers.new(name="u")
vi=np.zeros(len(me.loops),int); me.loops.foreach_get("vertex_index",vi); uv.data.foreach_set("uv",(rest[vi][:,:2]).ravel())
at=me.attributes.new("front","FLOAT","FACE"); fr=np.zeros(len(me.polygons)); fr[:]=[1. if i<len(Tf) else 0. for i in range(len(me.polygons))]; at.data.foreach_set("value",fr.astype(np.float32))
ob=bpy.data.objects.new("g",me); sc.collection.objects.link(ob)
from scipy.spatial import cKDTree as KD0
# start slightly rumpled & over-wide so the drop makes natural folds
co=rest.copy(); f=np.sin(co[:,0]*2.1+rng.uniform(0,6)+.35*co[:,1])*.05+np.sin(co[:,0]*3.7-.5*co[:,1]+rng.uniform(0,6))*.035+np.sin(co[:,1]*1.3+co[:,0]*1.1+rng.uniform(0,6))*.05
low=np.clip((2.2-co[:,1])/4,0,1); co[:,2]+=.12+f*(.15+low); 
co[:,0]*=1-.03*low; co[:,1]*=.995
edge=KD0(np.vstack([Vf[:nf]])); de=edge.query(rest[:,:2])[0]; puff=np.sqrt(np.clip(de/.7,0,1))
co[:,2]+=np.where(isf,.10,-.02)*puff; co[:,2]=np.maximum(co[:,2],.03)
me.vertices.foreach_set("co",co.ravel())
vg=ob.vertex_groups.new(name="pin"); pw=np.clip((rest[:,1]-(top-1.25))/.55,0,1)
for i,p in enumerate(pw):
    if p>0: vg.add([i],float(p),"REPLACE")
ob.shape_key_add(name="Basis"); 
rk=ob.shape_key_add(name="rest"); rk.data.foreach_set("co",rest.ravel()); rk.value=0
bpy.ops.mesh.primitive_plane_add(size=60); pl=bpy.context.object; pl.modifiers.new("c","COLLISION"); pl.collision.thickness_outer=.015; pl.collision.cloth_friction=30
m=ob.modifiers.new("cl","CLOTH"); s=m.settings; s.quality=10; s.mass=.25; s.tension_stiffness=25; s.compression_stiffness=25; s.shear_stiffness=8; s.bending_stiffness=.35; s.air_damping=2
s.rest_shape_key=rk; s.vertex_group_mass='pin'; s.pin_stiffness=5; s.use_pressure=True; s.uniform_pressure_force=.35
m.collision_settings.use_self_collision=True; m.collision_settings.self_distance_min=.012; m.collision_settings.distance_min=.012; m.collision_settings.collision_quality=4
s.effector_weights.gravity=.6
sc.frame_end=70; m.point_cache.frame_end=70
for fnum in range(1,61): sc.frame_set(fnum)
dg=bpy.context.evaluated_depsgraph_get(); ev=ob.evaluated_get(dg); m2=bpy.data.meshes.new_from_object(ev,depsgraph=dg)
np.save("/tmp/v.npy",0)
g=bpy.data.objects.new("garment",m2); sc.collection.objects.link(g); bpy.data.objects.remove(ob); 
c=np.zeros(len(m2.vertices)*3); m2.vertices.foreach_get("co",c); c=c.reshape(-1,3); print("Z",c[:,2].min(),c[:,2].max(),"X",c[:,0].min(),c[:,0].max(),"Y",c[:,1].min(),c[:,1].max())
for p in m2.polygons: p.use_smooth=True
g.modifiers.new("sub","SUBSURF").render_levels=2; g.modifiers["sub"].levels=2
so=g.modifiers.new("so","SOLIDIFY"); so.thickness=.022; so.offset=0
# ---- materials
def fabric(name,rgb,logo=False,rib=False,dark=1.):
    mt=bpy.data.materials.new(name); mt.use_nodes=True; N=mt.node_tree.nodes; K=mt.node_tree.links; b=N["Principled BSDF"]
    b.inputs["Roughness"].default_value=.72; b.inputs["Sheen Weight"].default_value=.25; b.inputs["Sheen Roughness"].default_value=.5; b.inputs["Specular IOR Level"].default_value=.25
    base=lin(rgb); rgbn=N.new("ShaderNodeRGB"); rgbn.outputs[0].default_value=(*[x*dark for x in base],1); src=rgbn.outputs[0]
    tc=N.new("ShaderNodeUVMap"); tc.uv_map="u"
    nz=N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value=60; K.new(tc.outputs[0],nz.inputs["Vector"])
    hs=N.new("ShaderNodeMixRGB"); hs.blend_type="OVERLAY"; hs.inputs[0].default_value=.10; K.new(src,hs.inputs[1]); K.new(nz.outputs["Fac"],hs.inputs[2]); src=hs.outputs[0]
    wv=N.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value=(9 if rib else 16); wv.bands_direction="X" if rib else "DIAGONAL"; K.new(tc.outputs[0],wv.inputs["Vector"])
    bp=N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=.55 if rib else .12; bp.inputs["Distance"].default_value=.01; K.new(wv.outputs["Fac"],bp.inputs["Height"]); K.new(bp.outputs[0],b.inputs["Normal"])
    if logo:
        im=N.new("ShaderNodeTexImage"); im.image=bpy.data.images.load("/s/logo-rev.png"); im.extension="CLIP"; im.interpolation="Cubic"
        lw=(1.62 if fit=="men" else 1.36) if style=="ss" else (1.5 if fit=="men" else 1.22); lh=lw*im.image.size[1]/im.image.size[0]; cx,cy=LOGO
        mp=N.new("ShaderNodeMapping"); mp.vector_type="POINT"; mp.inputs["Scale"].default_value=(1/lw,1/lh,1); mp.inputs["Location"].default_value=(-(cx-lw/2)/lw,-(cy-lh/2)/lh,0)
        K.new(tc.outputs[0],mp.inputs[0]); K.new(mp.outputs[0],im.inputs[0])
        a=N.new("ShaderNodeAttribute"); a.attribute_name="front"; mu=N.new("ShaderNodeMath"); mu.operation="MULTIPLY"; K.new(a.outputs["Fac"],mu.inputs[0]); K.new(im.outputs["Alpha"],mu.inputs[1])
        mx=N.new("ShaderNodeMixRGB"); K.new(mu.outputs[0],mx.inputs[0]); K.new(src,mx.inputs[1]); K.new(im.outputs["Color"],mx.inputs[2]); src=mx.outputs[0]
    K.new(src,b.inputs["Base Color"]); return mt
LOGO=((1.32 if fit=="men" else 1.12, 1.72) if style=="ss" else ((1.12,1.25) if fit=="men" else (.98,1.15)))
body=fabric("body",COL,logo=True); m2.materials.clear(); m2.materials.append(body)
ribm=fabric("rib",COL,rib=True,dark=.86)
# ---- ribbing / binding: sweep strips along the simulated openings
from scipy.spatial import cKDTree as KD
rest2=rest; tf=KD(rest2[isf][:,:2]); idf=np.where(isf)[0]; tb=KD(rest2[~isf][:,:2]); idb=np.where(~isf)[0]
nrm=np.zeros(len(c)*3); m2.vertices.foreach_get("normal",nrm); nrm=nrm.reshape(-1,3)
def samp(pts,front=True,lift=.02):
    t,i_=(tf,idf) if front else (tb,idb); d,k=t.query(np.asarray(pts),k=4); wt=1/(d+1e-4); wt/=wt.sum(1,keepdims=True); q=(c[i_[k]]*wt[...,None]).sum(1); q[:,2]+=lift; return q
def tube(pts,width,mat,thick=.05,closed=False,name="t"):
    cu=bpy.data.curves.new(name,"CURVE"); cu.dimensions="3D"; sp=cu.splines.new("POLY"); sp.points.add(len(pts)-1)
    for i,p in enumerate(pts): sp.points[i].co=(*p,1)
    sp.use_cyclic_u=closed; o=bpy.data.objects.new(name,cu); sc.collection.objects.link(o)
    # flattened elliptical profile
    pr=bpy.data.curves.new(name+"p","CURVE"); pr.dimensions="2D"; ps=pr.splines.new("POLY"); ps.points.add(19); ps.use_cyclic_u=True
    for i in range(20):
        a=2*math.pi*i/20; ps.points[i].co=(width/2*np.sign(math.cos(a))*abs(math.cos(a))**.6,thick/2*math.sin(a),0,1)
    po=bpy.data.objects.new(name+"p",pr); sc.collection.objects.link(po); cu.bevel_mode="OBJECT"; cu.bevel_object=po; cu.twist_mode="Z_UP"; cu.use_fill_caps=True; o.data.materials.append(mat); 
    for s_ in cu.splines: s_.use_smooth=True
    return o
def smooth(q,n=25):
    for _ in range(n): q[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4
    return q
def neck(nd,sgn=0): 
    r=bez((0,top-nd),(w["neck"]*.92,top-nd),(w["neck"],top),40); return np.vstack([(r*[-1,1])[::-1],r[1:]])
smooth0=lambda q:smooth(q,30)
plain=fabric("plain",COL,dark=.95)
if style=="tank":
    tube(smooth(samp(neck(back_nd)[1:-1],False,.03)),.17,ribm,.06); tube(smooth(samp(neck(front_nd)[1:-1],True,.035)),.17,ribm,.07)
    sw=.92 if fit=="men" else .62; s0=(w["neck"]+sw,top-.2); arm=(w["chest"],top-(2.75 if fit=="men" else 2.4)); A=bez(s0,(s0[0]-.12 if fit=="men" else s0[0]-.28,arm[1]+.15),arm,50)
    for sg in(1,-1): tube(smooth(samp(A[1:]*[sg,1],True,.03)),.14,ribm,.06)
else:
    # collar: two leaves + back stand, placket, buttons, sleeve cuffs
    nb_=smooth(samp(neck(back_nd),False,.05)); 
    zt=max(nb_[:,2].max(),c[idf][:,2].max()*.6)
    def leaf(sg):
        # polygon in rest-space, draped onto front with lift
        n=w["neck"]; o_=[(n+.02,top+.10),(n+.40,top-.22),(n*.98+.10,top-1.28),(.16,top-front_nd+.02),(n*.62,top-.60),(n*.9,top-.2)]
        p=Polygon(o_).buffer(.03).buffer(-.03); B_=dens(np.array(p.exterior.coords[:-1]),.05); xs=np.arange(-3,3,.05); G=np.array([(x,y) for x in xs for y in np.arange(1.5,4.2,.05)]); G=G[contains_xy(p.buffer(-.03),G[:,0],G[:,1])]
        V=np.vstack([B_,G]); T=Delaunay(V).simplices; cc=V[T].mean(1); T=T[contains_xy(p,cc[:,0],cc[:,1])]
        # inner edge high, outer edge resting
        inner=LineString([(n+.02,top+.10),(n*.9,top-.2),(n*.62,top-.6),(.16,top-front_nd+.02)]); di=np.array([inner.distance(Point(*q)) for q in V])
        q=samp(np.c_[V[:,0]*sg,np.minimum(V[:,1],top-.05)],True,0); z=smoothz(V,q[:,2])+.07+.20*np.exp(-(di/.22)**2); X=np.c_[V[:,0]*sg*.985,V[:,1]*.985,z]
        me=bpy.data.meshes.new("leaf"); me.from_pydata(X.tolist(),[],[t.tolist() for t in T]); me.update(); u=me.uv_layers.new(name="u"); vi=np.zeros(len(me.loops),int); me.loops.foreach_get("vertex_index",vi); u.data.foreach_set("uv",V[vi].ravel())
        for p_ in me.polygons: p_.use_smooth=True
        o=bpy.data.objects.new("leaf",me); sc.collection.objects.link(o); me.materials.append(ribm); so=o.modifiers.new("s","SOLIDIFY"); so.thickness=.05; so.offset=0; bv=o.modifiers.new("b","SUBSURF"); bv.render_levels=1
    def smoothz(V,z):
        t=KD(V); idx=t.query_ball_point(V,.28); return np.array([z[i].max()*.5+z[i].mean()*.5 for i in idx])
    leaf(1); leaf(-1)
    # back collar stand rising behind the neck
    q=nb_[5:-5].copy(); q[:,1]+=.13; q[:,2]=zt+.10; tube(q,.46,ribm,.07)
    # placket
    y0=top-front_nd+.03; y1=y0-1.55; ys=np.linspace(y0,y1,30); pq=smooth(samp(np.c_[np.zeros(30),ys],True,.035),10); tube(pq,.34,plain,.05)
    bm_=bpy.data.materials.new("btn"); bm_.use_nodes=True; bs=bm_.node_tree.nodes["Principled BSDF"]; bs.inputs["Base Color"].default_value=(*[x*.45 for x in lin(COL)],1); bs.inputs["Roughness"].default_value=.25
    for yy in (y0-.22,y0-.70,y0-1.18):
        k=np.argmin(abs(ys-yy)); p=pq[k]; bpy.ops.mesh.primitive_cylinder_add(radius=.068,depth=.03,location=(p[0],p[1],p[2]+.04),vertices=48); b=bpy.context.object; b.data.materials.append(bm_); bv=b.modifiers.new("b","BEVEL"); bv.width=.01; bv.segments=3
# hem + cuff stitch lines
def stitch(q):
    mt=bpy.data.materials.get("st") or bpy.data.materials.new("st"); mt.use_nodes=True; mt.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=(*[x*.6 for x in lin(COL)],1); mt.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value=.9
    tube(q,.014,mt,.014)
b=top-w["len"]; hx=np.linspace(-w["hem"]*.985,w["hem"]*.985,160)
hy=b-.12*(1-(hx/w["hem"])**2)+.22; 
for off in(0,.045): stitch(smooth0(samp(np.c_[hx,hy+off],True,.03)))
if style=="ss":
    ln=1.75 if fit=="men" else 1.15; sx=w["sh"]; sy=top-w["sho"]*(sx-w["neck"])/(sx-w["neck"]+.3); e=np.array((sx+ln*.80,sy-ln*.78)); cw=1.72 if fit=="men" else 1.38; dd=np.array(CD); dd/=np.linalg.norm(dd); u=np.array((e[0]+dd[0]*cw,e[1]+dd[1]*cw*.92))
    inn=np.array([-.70,.72])
    t=np.linspace(.04,.96,50)[:,None]; line=e+t*(u-e)+inn*.17
    # armhole seam
    armp=np.array((w["chest"]-.12,top-(2.5 if fit=="men" else 2.15))); se=bez((sx-.02,sy-.03),(sx-.42,(sy+armp[1])/2-.1),armp,60)
    for sg in(1,-1):
        stitch(smooth0(samp(line*[sg,1],True,.03))); stitch(smooth0(samp(se*[sg,1],True,.022)))
# ---- studio
bpy.data.objects.remove(pl); bpy.ops.mesh.primitive_plane_add(size=80); fl=bpy.context.object; fl.is_shadow_catcher=True
cam=bpy.data.cameras.new("c"); cam.type="ORTHO"; cam.ortho_scale=9.3; co_=bpy.data.objects.new("c",cam); sc.collection.objects.link(co_); cyy=(c[:,1].min()+c[:,1].max()+.15)/2; co_.location=(0,cyy,20); sc.camera=co_
def area(loc,size,e,col=(1,1,1)):
    l=bpy.data.lights.new("a","AREA"); l.size=size; l.energy=e; l.color=col; o=bpy.data.objects.new("a",l); sc.collection.objects.link(o); o.location=loc
    from mathutils import Vector; o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat("-Z","Y").to_euler()
area((-9,7,7),4,1500,(1,.985,.96)); area((9,-2,9),9,420,(.96,.98,1)); 
wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes["Background"].inputs[0].default_value=(1,.99,.97,1); wd.node_tree.nodes["Background"].inputs[1].default_value=.42
sc.render.engine="CYCLES"; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=RES; sc.view_settings.view_transform="Standard"; sc.render.image_settings.color_mode="RGBA"; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
