import {ground,farmProp,bake} from './farmView.mjs?v=gm016r1'
import {HALF_SIZE} from './logic/mapConfig.mjs?v=gm016r1'
import {SHEEP_HEIGHT,DOG_HEIGHT} from './logic/actorSize.mjs?v=gm016r1'
import {sampleElevation} from './logic/elevation.mjs?v=gm016r1'
import {createLandmark} from './landmarks.mjs?v=gm016r1'
export function pasture(T,terrain,field) {
  const scene = new T.Scene()
  scene.background = new T.Color(0xa8e1fe)
  scene.fog = new T.Fog(0xa8e1fe,28,68)
  scene.add(new T.HemisphereLight(0xfff8ec,0xb5c8aa,1.9))
  const sun = new T.DirectionalLight(0xffefd1,2)
  sun.position.set(5,10,4)
  scene.add(sun)
  const ball = new T.SphereGeometry(1,14,10)
  const box = new T.BoxGeometry()
  const materials = new Map()
  function part(parent,color,x,y,z,w,h,d,geo=ball) {
    if (!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}))
    const m = new T.Mesh(geo,materials.get(color))
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    parent.add(m)
    return m
  }
  part(scene,0x8fcf65,0,-2.05,0,128,.2,128,box)
  scene.add(ground(T,terrain,field))
  const fence=HALF_SIZE+1
  const startOfScenery=scene.children.length
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16, x=Math.cos(a), z=Math.sin(a)
    // Keep the decorative ring outside the square, including its corners.
    const edge=fence/Math.max(Math.abs(x),Math.abs(z))
    part(scene,i%2?0x509f71:0x6eaf77,x*(edge+14),0,z*(edge+14),9,4+i%6,9)
    part(scene,0x95603f,x*(edge+4),1,z*(edge+4),.5,2,.5,box)
    part(scene,i%2?0x388864:0x579740,x*(edge+4),3,z*(edge+4),1.8,2.6,1.8)
  }
  // Match fence rails and the grass verge to the last row of terrain.
  const rim=new T.Group()
  const edgeY=(x,z)=>sampleElevation(field,x,z).groundY
  for(const s of [-1,1]) for(const alongX of [true,false]){
    const at=i=>alongX?[i,s*fence]:[s*fence,i]
    for(let i=-fence;i<=fence;i+=2){
      const [x,z]=at(i), y=edgeY(x,z)
      part(rim,0xb78048,x,y+.40,z,.23,1,.23,box)
      if(i===fence) break
      const end=edgeY(...at(i+2))
      const [cx,cz]=at(i+1), angle=Math.atan2(end-y,2)
      const beam=(color,level,height,width)=>{
        const m=part(rim,color,cx,(y+end)/2+level,cz,alongX?2.02:width,height,alongX?width:2.02,box)
        if(alongX) m.rotation.z=angle
        else m.rotation.x=-angle
      }
      beam(0xe3ad6c,.6,.22,.14)
      beam(0x90c960,-1.94,3.80,2.02)
    }
  }
  scene.add(bake(T,rim))
  const scenery=scene.children.slice(startOfScenery,-1)
  function animal(lamb){
    const body=new T.Group()
    scene.add(body)
    const coat=lamb?0x9951df:0xd88436, face=lamb?0x483353:0xf3ac52
    part(body,coat,0,.75,0,.59,.53,.81)
    if(lamb) for(let i=0;i<10;i++){
      const a=i*Math.PI/5
      part(body,i%2?0xb379f6:0xa76bed,.4*Math.cos(a),.92,.59*Math.sin(a),.34,.42,.34)
    }
    part(body,face,0,1,-.69,.5,.5,.47)
    part(body,0xfff2db,0,.86,-1.05,.28,.21,.2)
    part(body,0x302439,0,.94,-1.21,.115,.08,.08)
    for(const s of [-1,1]){
      for(const z of [-.4,.4]) part(body,face,s*.31,.3,z,.135,.3,.135)
      part(body,0x231829,s*.2,1.1,-1.11,.065,.085,.06)
      part(body,lamb?coat:0x743e24,s*.48,1,-.64,.15,lamb?.17:.38,.22)
      if(lamb) part(body,0xffdb90,s*.45,1.3,-.69,1,1,1,new T.TorusGeometry(.23,.09,7,18,5)).rotation.y=s*1.3
    }
    part(body,0xfff6e6,0,.98,.73,.19,lamb?.2:.4,.18).rotation.x=.65
    const bounds=new T.Box3().setFromObject(body,true)
    body.scale.setScalar((lamb?SHEEP_HEIGHT:DOG_HEIGHT)/(bounds.max.y-bounds.min.y))
    return body
  }
  const sheep=animal(true),coat=animal(false)
  const dog=new T.Group(),pivot=new T.Group()
  scene.add(dog)
  dog.add(pivot)
  pivot.add(coat)
  pivot.position.y=DOG_HEIGHT/2
  coat.position.y=-DOG_HEIGHT/2
  dog.userData.pivot=pivot
  const shadow=part(scene,0x61964a,0,.02,0,.37,.018,.48)
  const marker=part(scene,0xffb51d,0,0,0,1,1,1,new T.ConeGeometry(.25,.48,5))
  marker.rotation.z=Math.PI
  const prototypes=new Map()
  function buildTarget(t){
    const g=new T.Group()
    scene.add(g)
    g.position.set(t.x,t.baseY,t.z)
    if(t.kind==='windmill'||t.kind==='scarecrow'){
      const landmark=createLandmark(T,t.kind)
      g.add(...landmark.children)
      g.userData.rotor=landmark.userData.rotor
      return g
    }
    if(prototypes.has(t.kind)){g.add(prototypes.get(t.kind).clone());return g}
    const wood=0xab5628, trim=0xf1b45c, dark=0x38344c
    const block=(color,x,y,z,w,h,d)=>part(g,color,x,y,z,w,h,d,box)
    switch(t.kind){
      case 'crate':
        block(wood,0,.7,0,1.38,1.38,1.38)
        for(const s of [-1,1]){
          block(trim,0,.7,.71,1.75,.13,.06).rotation.z=s*.78
          block(trim,0,.7+s*.61,0,1.44,.15,1.44)
        }
        break
      case 'barrel':
        for(const [y,h,r,col] of [[.75,1.5,.57,wood],[.26,.15,.61,dark],[1.24,.15,.61,dark]])
          part(g,col,0,y,0,1,1,1,new T.CylinderGeometry(r,r,h,12))
        break
      case 'fence':
        for(const s of [-1,1]){
          block(wood,1.5*s,.7,0,.24,1.4,.32)
          block(trim,0,.78+s*.32,.02,3.6,.2,.26)
        }
        break
      case 'rock':
        part(g,0x727889,0,.8,0,1.45,1.3,1.25,new T.DodecahedronGeometry(1))
        break
      case 'car':
        block(0xd24838,0,.68,0,4,.8,1.94)
        block(0x426483,-.18,1.32,0,2.25,.65,1.66)
        block(0xff7053,-.18,1.68,0,2.4,.14,1.75)
        for(const s of [-1,1]) for(const k of [-1,1])
          part(g,dark,k*1.24,.41,s*.96,.43,.43,.18)
        break
      case 'house':
        block(0xffda94,0,1.55,0,4.8,3.1,4)
        block(wood,0,1,2,1.05,2,.12)
        for(const s of [-1,1]){
          block(0x48778e,s*1.5,1.65,2,.9,.95,.12)
          block(0xc54534,s*1.25,3.86,0,3,.24,4.4).rotation.z=-s*.54
        }
        break
    }
    if(!g.children.length) farmProp(T,g,t,part,block)
    const mesh=bake(T,g)
    // Fit the baked prototype once, including wheels, trim and roof overhang.
    const geo=mesh.geometry
    geo.computeBoundingBox()
    const size=geo.boundingBox.getSize(new T.Vector3())
    const center=geo.boundingBox.getCenter(new T.Vector3())
    geo.translate(-center.x,-geo.boundingBox.min.y,-center.z)
    geo.scale(2*t.w/size.x,t.h/size.y,2*t.d/size.z)
    prototypes.set(t.kind,mesh)
    g.clear().add(mesh)
    return g
  }
  return {scene,scenery,sheep,dog,marker,shadow,buildTarget}
}

