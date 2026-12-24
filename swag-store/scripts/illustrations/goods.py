"""Hard goods and cap. usage: goods.py cap|stirrer|booties|magnet COLOR out.png RES SAMPLES"""
import bpy,sys,math,numpy as np
from mathutils import Vector
item,color,out=sys.argv[1:4]; RES=int(sys.argv[4]); SPP=int(sys.argv[5])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def lin(rgb): return tuple(((c/255)/12.92 if c/255<=.04045 else ((c/255+.055)/1.055)**2.4) for c in rgb)
COL={"grey":(122,126,128),"olive":(84,88,56),"maroon":(142,16,42)}.get(color,(236,238,238))
def mat(name,rgb,rough=.75,tex=None,box=None,bump=None,sheen=.2,wood=False,uvn="u"):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; b=N["Principled BSDF"]; b.inputs["Roughness"].default_value=rough; b.inputs["Sheen Weight"].default_value=sheen; b.inputs["Specular IOR Level"].default_value=.25
    c=N.new("ShaderNodeRGB"); c.outputs[0].default_value=(*lin(rgb),1); src=c.outputs[0]; ob=N.new("ShaderNodeTexCoord")
    if wood:
        mp=N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(.5,9,9); K.new(ob.outputs["Object"],mp.inputs[0]); oi=N.new("ShaderNodeObjectInfo"); cx=N.new("ShaderNodeCombineXYZ"); mm=N.new("ShaderNodeMath"); mm.operation="MULTIPLY"; mm.inputs[1].default_value=30; K.new(oi.outputs["Random"],mm.inputs[0]); K.new(mm.outputs[0],cx.inputs[0]); K.new(mm.outputs[0],cx.inputs[1]); K.new(cx.outputs[0],mp.inputs["Location"])
        n=N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=1.6; n.inputs["Detail"].default_value=8; n.inputs["Distortion"].default_value=.6; K.new(mp.outputs[0],n.inputs["Vector"]); r=N.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; r.color_ramp.elements[0].color=(*lin((198,158,110)),1); r.color_ramp.elements[1].color=(*lin((232,203,160)),1); K.new(n.outputs["Fac"],r.inputs[0]); src=r.outputs[0]
        bp=N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=.12; bp.inputs["Distance"].default_value=.02; K.new(n.outputs["Fac"],bp.inputs["Height"]); K.new(bp.outputs[0],b.inputs["Normal"])
    if bump:
        n=N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=bump[0]; n.inputs["Detail"].default_value=6; K.new(ob.outputs["Object"],n.inputs["Vector"]); bp=N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=bump[1]; bp.inputs["Distance"].default_value=bump[2]; K.new(n.outputs["Fac"],bp.inputs["Height"]); K.new(bp.outputs[0],b.inputs["Normal"])
    if tex:
        im=N.new("ShaderNodeTexImage"); im.image=bpy.data.images.load(tex); im.extension="CLIP"; im.interpolation="Cubic"; uv=N.new("ShaderNodeUVMap"); uv.uv_map=uvn; K.new(uv.outputs[0],im.inputs[0])
        a=N.new("ShaderNodeAttribute"); a.attribute_name="pr"; mu=N.new("ShaderNodeMath"); mu.operation="MULTIPLY"; K.new(a.outputs["Fac"],mu.inputs[0]); K.new(im.outputs["Alpha"],mu.inputs[1])
        mx=N.new("ShaderNodeMixRGB"); K.new(mu.outputs[0],mx.inputs[0]); K.new(src,mx.inputs[1]); K.new(im.outputs["Color"],mx.inputs[2]); src=mx.outputs[0]
    K.new(src,b.inputs["Base Color"]); return m
def mesh(V,F,m,uv=None,pr=None,smooth=True,sub=1,solid=0,loc=(0,0,0),rot=(0,0,0)):
    me=bpy.data.meshes.new("m"); me.from_pydata([tuple(v) for v in V],[],[tuple(int(x) for x in f) for f in F]); me.update()
    vi=np.zeros(len(me.loops),int); me.loops.foreach_get("vertex_index",vi)
    if uv is not None: me.uv_layers.new(name="u").data.foreach_set("uv",np.asarray(uv,float)[vi].ravel())
    a=me.attributes.new("pr","FLOAT","POINT"); a.data.foreach_set("value",np.asarray(pr if pr is not None else np.zeros(len(V)),np.float32))
    for p in me.polygons: p.use_smooth=smooth
    o=bpy.data.objects.new("o",me); sc.collection.objects.link(o); me.materials.append(m)
    if solid: s=o.modifiers.new("s","SOLIDIFY"); s.thickness=solid; s.offset=-1
    if sub: s=o.modifiers.new("d","SUBSURF"); s.levels=s.render_levels=sub
    o.location=loc; o.rotation_euler=rot; return o
def grid(nu,nv,closed=True):
    F=[]
    for j in range(nv-1):
        for i in range(nu if closed else nu-1): F.append((j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu,(j+1)*nu+i))
    return F
def tube(P,r,m,closed=False,loc=(0,0,0),rot=(0,0,0)):
    cu=bpy.data.curves.new("t","CURVE"); cu.dimensions="3D"; s=cu.splines.new("POLY"); s.points.add(len(P)-1)
    for i,p in enumerate(P): s.points[i].co=(*p,1)
    s.use_cyclic_u=closed; cu.bevel_depth=r; o=bpy.data.objects.new("t",cu); sc.collection.objects.link(o); cu.materials.append(m); o.location=loc; o.rotation_euler=rot
AR=528/2600
def dark(c,k=.6): return tuple(x*k for x in c)
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); sc.collection.objects.link(co); sc.camera=co
def look(loc,tgt,lens=None,ortho=None):
    co.location=loc; co.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat("-Z","Y").to_euler()
    if ortho: cam.type="ORTHO"; cam.ortho_scale=ortho
    else: cam.lens=lens
if item=="cap":
    nu,nv=256,90; A,B=1.0,1.18
    th=np.linspace(0,2*np.pi,nu,endpoint=False)   # -pi/2 = front (toward -y)
    fr=(1-np.sin(th))/2                             # 1 at front
    rng=np.random.default_rng(5); V=[];UV=[];PR=[]
    ph=rng.uniform(0,6,8)
    def surf(t,v):
        f=(1-np.sin(t))/2; Hh=.98+.30*f**1.4
        # wall 0..0.62, shoulder .62...78, top .78..1
        if v<.6: s=v/.6; R=1-.015*s-.05*s**2; z=s*(Hh-.16)
        elif v<.8: a=(v-.6)/.2*np.pi/2; R=.935-.16*(1-np.cos(a)); z=Hh-.16+.16*np.sin(a)
        else: s=(v-.8)/.2; R=.775*(1-s); z=Hh*(1-s**1.5)+1.12*s**1.5-.015*np.sin(s*np.pi)
        w=np.sin(3*t+ph[0]+4*v)*.012+np.sin(7*t+ph[1]-6*v)*.007+np.sin(13*t+ph[2]+9*v)*.003
        soft=np.clip(v/.25,0,1)*(1-.65*f**3); R=R*(1+w*soft*1.8); z=z+ (1 if v<.8 else (1-s)**1.5)*(np.sin(2*t+ph[3])*.03+np.sin(5*t+ph[4])*.015)*np.clip((v-.4)/.4,0,1)*(1-f**2)
        return np.array([A*R*np.cos(t),B*R*np.sin(t),z])
    for v in np.linspace(0,1,nv):
        for t in th:
            p=surf(t,v); V.append(p); dt=(t+np.pi/2+np.pi)%(2*np.pi)-np.pi; UV.append((dt*1.07,p[2])); PR.append(1. if v<.62 and abs(dt)<1.4 else 0.)
    V=np.array(V);UV=np.array(UV); lw=1.30; lh=lw*AR; UV=np.c_[(UV[:,0]+lw/2)/lw,(UV[:,1]-.62+lh/2)/lh]
    m=mat("c",COL,.85,"/s/logo-rev.png",bump=(90,.12,.01)); st=mat("s",dark(COL,.62),.9); m2=mat("c2",COL,.85,bump=(90,.12,.01))
    F=grid(nu,nv); mesh(V,F,m,UV,PR,sub=1,solid=.03)
    tube([surf(t,.80)*[1.004,1.004,1]+[0,0,.004] for t in th],.013,m2,True)
    for o_ in(.775,.825): tube([surf(t,o_)*[1.004,1.004,1]+[0,0,.004] for t in th],.0045,st,True)
    for o_ in(.10,.125): tube([surf(t,o_)*[1.006,1.006,1] for t in th],.0045,st,True)
    for tt in(-np.pi/2-1.12,-np.pi/2+1.12): 
        for q in(-.012,.012): tube([surf(tt+q,v)*[1.006,1.006,1] for v in np.linspace(0,.78,50)],.0045,st)
    # bill
    nb,mb=120,26; tb=np.linspace(-1.05,1.05,nb); V=[]
    def bill(a,s):
        base=np.array([A*np.sin(a),-B*np.cos(a),0.03]); L=.92*np.cos(a/1.05*np.pi/2)**.62; x=base[0]*(1+.05*s); return np.array([x,base[1]-L*s,.035-.07*s**1.3-.17*(x**2)*s**.8])
    V=[bill(a,s) for s in np.linspace(-.05,1,mb) for a in tb]; mesh(V,grid(nb,mb,False),m2,sub=1,solid=.045)
    for s0 in np.linspace(.2,.95,6): tube([bill(a,s0)+[0,0,.012] for a in tb[4:-4]],.0055,st)
    look((0,-8.4,2.5),(0,-.3,.42),lens=92); lights=1; floor=-.20
elif item=="stirrer":
    from mathutils import Matrix
    def stick():
        L,Wd=6.0,.62; t=[]; 
        x=np.linspace(-L/2,L/2,200)
        def hw(x):
            w=Wd/2; 
            if x>1.55: w-=.055*(0.5-0.5*np.cos((x-1.55)/1.45*2*np.pi*2))
            e=L/2-abs(x); 
            if e<.12: w*=1; w=w-.12+np.sqrt(max(.12**2-(.12-e)**2,0))
            return w
        h=np.array([hw(a) for a in x]); return x,h
    x,h=stick(); n=len(x); T=.11; lw=2.75; lh=lw*AR; lx=-.75
    ns=15; V=[];UV=[];PR=[]
    for s in np.linspace(-1,1,ns): 
        for a,b in zip(x,h): V.append((a,s*b,T/2)); UV.append(((a-lx+lw/2)/lw,(s*b+lh/2)/lh)); PR.append(1.)
    top=len(V); 
    for s in np.linspace(-1,1,ns):
        for a,b in zip(x,h): V.append((a,s*b,-T/2)); UV.append((9,9)); PR.append(0.)
    F=grid(n,ns,False)+[f[::-1] for f in [tuple(top+k for k in q) for q in grid(n,ns,False)]]
    e=(ns-1)*n
    for i in range(n-1): F+=[(i,top+i,top+i+1,i+1),(e+i,e+i+1,top+e+i+1,top+e+i)]
    F+=[(j*n,(j+1)*n,top+(j+1)*n,top+j*n) for j in range(ns-1)]+[(j*n+n-1,top+j*n+n-1,top+(j+1)*n+n-1,(j+1)*n+n-1) for j in range(ns-1)]
    for k,(yy,zz,r) in enumerate([(1.35,.06,.16),(0,.18,.03),(-1.35,.06,-.10)]):
        m=mat(f"w{k}",(220,185,140),.6,"/s/logo-dark.png",wood=True,sheen=0)
        o=mesh(V,F,m,UV,PR,smooth=False,sub=0,loc=((0,.12,-.05)[k],yy,zz),rot=(0,0,r)); 
        bv=o.modifiers.new("b","BEVEL"); bv.width=.012; bv.segments=2; bv.limit_method="ANGLE"; bv.angle_limit=1.
    look((0,-.0,20),(0,0,0),ortho=7.7); co.rotation_euler=(0,0,0); lights=2; floor=0
elif item=="magnet":
    Wd,Hh=6.0,6.0*1400/2450; r=.22; 
    def rr(off):
        P=[]
        for cx,cy,a0 in((Wd/2-r,Hh/2-r,0),(-Wd/2+r,Hh/2-r,90),(-Wd/2+r,-Hh/2+r,180),(Wd/2-r,-Hh/2+r,270)):
            for a in np.linspace(a0,a0+90,14): P.append((cx+(r-off)*math.cos(math.radians(a)),cy+(r-off)*math.sin(math.radians(a))))
        return P
    A0,A1=rr(.015),rr(0); n=len(A0); V=[(x,y,.10) for x,y in A0]+[(x,y,.085) for x,y in A1]+[(x,y,0) for x,y in A1]
    F=[tuple(range(n))]+[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(2) for i in range(n)]
    UV=[(x/Wd+.5,y/Hh+.5) for x,y,z in V]; m=mat("m",(249,246,241),.32,"/s/magnet.png",sheen=0); m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value=.4
    mesh(V,F,m,UV,[1.]*n+[0.]*2*n,smooth=False,sub=0,rot=(0,0,math.radians(0)))
    look((0,0,20),(0,0,0),ortho=7.6); co.rotation_euler=(0,0,0); lights=2; floor=0
elif item=="booties":
    nu,nv=360,60; t=np.linspace(0,2*np.pi,nu,endpoint=False)
    def shoe(seed,front):
        rng=np.random.default_rng(seed); ph=rng.uniform(0,6.3,12); V=[];UV=[];PR=[]
        lw=1.95; lh=lw*AR
        sole=np.c_[1.72*np.sign(np.cos(t))*abs(np.cos(t))**.85,(.60+.07*np.cos(t))*np.sign(np.sin(t))*abs(np.sin(t))**.8]
        op=np.c_[-.62+.88*np.cos(t),.40*np.sin(t)]
        for v in np.linspace(0,1,nv):
            for i,a in enumerate(t):
                c_=np.cos(a); s=v; e=s**1.6
                xy=sole[i]*(1-e)+op[i]*e; bulge=.10*np.sin(np.pi*min(s*1.25,1))
                xy=xy*[1+bulge*.55,1+bulge*1.4]
                ztop=1.0+.03*np.cos(a); fr=np.clip(c_,0,1)**1.2; z=ztop*((1-fr)*np.sin(s*np.pi/2)**.92+fr*(.42*min(s/.22,1)**.6+.58*max(0,(s-.1)/.9)**1.25))
                g=np.sin(46*a+ph[0]+1.5*np.sin(5*a+ph[1]))*.6+np.sin(29*a+ph[2])*.4
                amp=.034*np.clip((v-.55)/.45,0,1)**1.5; n=np.array([np.cos(a),np.sin(a)]); xy=xy+n*g*amp
                lo=(np.sin(6*a+5*v+ph[3])*.016+np.sin(13*a-6*v+ph[4])*.016+np.sin(23*a+9*v+ph[5])*.010)*np.sin(np.pi*v)**.7
                xy=xy+n*lo; V.append((xy[0],xy[1],z)); UV.append(((xy[0]-.12+lw/2)/lw,(z-.42+lh/2)/lh)); PR.append(1. if xy[1]<0 and seed==3 else 0.)
        # ruffle above the elastic
        for k,q in enumerate((.35,.7,1.)):
            for i,a in enumerate(t):
                g=np.sin(46*a+ph[0]+1.5*np.sin(5*a+ph[1])); n=np.array([np.cos(a),np.sin(a)]); xy=op[i]+n*(g*(.034+.035*q)+.05*q); V.append((xy[0],xy[1],1.0+.03*np.cos(a)+.13*q+.012*g)); UV.append((9,9)); PR.append(0.)
        return V,grid(nu,nv+3),UV,PR
    m=mat("b",(226,231,234),.85,"/s/logo-dark.png",bump=(26,.35,.03),sheen=.1); el=mat("e",(30,58,95),.7); sl=mat("sole",(45,80,128),.6,bump=(60,.3,.02))
    for seed,loc,rz in((3,(-.05,-.95,0),0.0),(9,(.45,.75,0),-.0)):
        V,F,UV,PR=shoe(seed,1); mesh(V,F,m,UV,PR,sub=1,solid=.012,loc=loc,rot=(0,0,rz))
        ring=[(v[0]*1.0,v[1]*1.0,v[2]+.012) for v in V[(nv-1)*nu:nv*nu]]; c0=np.mean(ring,0); tube([tuple(c0+(np.array(p)-c0)*[1.02,1.04,1]) for p in ring],.028,el,True,loc,(0,0,rz))
        so=V[:nu]; lo=[(x*1.035,y*1.07,.0) for x,y,z in so]+[(x*1.035,y*1.07,.09) for x,y,z in so]; mesh(lo,grid(nu,2),sl,sub=0,loc=loc,rot=(0,0,rz))
    look((-.3,-13,4.0),(.18,-.1,.42),lens=98); lights=1; floor=0
bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,floor)); bpy.context.object.is_shadow_catcher=True
def area(loc,size,e,col=(1,1,1)):
    l=bpy.data.lights.new("a","AREA"); l.size=size; l.energy=e; l.color=col; o=bpy.data.objects.new("a",l); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat("-Z","Y").to_euler()
k_=.62 if item=="booties" else 1
if lights==1: area((-6,-4,6),3,620*k_,(1,.985,.96)); area((6,-4,4),5,150*k_,(.96,.98,1)); area((0,6,6),4,250*k_)
else: area((-8,7,9),5,1250,(1,.985,.96)); area((9,-3,9),9,420)
wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes["Background"].inputs[0].default_value=(1,.99,.97,1); wd.node_tree.nodes["Background"].inputs[1].default_value=.38 if item=="booties" else .5
sc.render.engine="CYCLES"; sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=RES; sc.view_settings.view_transform="Standard"; sc.render.image_settings.color_mode="RGBA"; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
