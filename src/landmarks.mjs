// Bake stationary parts independently of the rotor. All units in metres.
import {bake} from './farmView.mjs?v=gm016r1'
import {FARM_OBJECTS} from './logic/farmObjects.mjs?v=gm016r1'

export function createLandmark(T,kind){
  const root=new T.Group(), parts=new T.Group()
  const wood=0x713d2a, straw=0xf5bb49, red=0xbe4836, cream=0xffedc6, ink=0x303243
  function add(geo,color,x,y,z,angle=0){
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color}))
    m.position.set(x,y,z)
    m.rotation.z=angle
    parts.add(m)
    return m
  }
  function box(color,x,y,z,w,h,d,a){
    return add(new T.BoxGeometry(w,h,d),color,x,y,z,a)
  }
  function drum(color,y,r,b,h){
    return add(new T.CylinderGeometry(r,b,h,16),color,0,y,0)
  }
  function finish(){
    const mesh=bake(T,parts)
    for(const m of parts.children){m.geometry.dispose();m.material.dispose()}
    parts.clear()
    root.add(mesh)
    return mesh
  }
  if(kind==='windmill'){
    const {hubHeight,bladeRadius,h}=FARM_OBJECTS[kind]
    drum(cream,4,1.46,2.4,8)
    drum(0x95654e,.27,2.35,2.4,.54)
    for(const y of [3.3,6.6,7.9]) drum(wood,y,2.46-y*.117,2.48-y*.117,.18)
    drum(red,8.84,.15,2,1.92)
    drum(straw,h-.1,.10,.22,.2)
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4
      for(const y of [1.3,4.85,7.25]){
        const door=i===0&&y===1.3
        const r=2.4-y*.117
        for(const frame of [true,false]){
          const radius=r+(frame?.01:.09)
          const m=box(frame?wood:door?red:0x65a5b0,Math.sin(angle)*radius,y,Math.cos(angle)*radius,
            (door?1.28:.65)-(frame?0:.16),(door?2.6:.95)-(frame?0:.16),.16)
          m.rotation.order='YXZ'
          m.rotation.y=angle
          m.rotation.x=-.117
        }
      }
    }
    box(wood,0,hubHeight,1.8,.38,.38,1.6)
    finish()
    for(let k=0;k<4;k++){
      const a=.35+k*Math.PI/2
      const sail=(color,x,y,z,w,len,d)=>box(color,x*Math.cos(a)-y*Math.sin(a),
        x*Math.sin(a)+y*Math.cos(a),z,w,len,d,a)
      sail(wood,0,bladeRadius/2,0,.14,bladeRadius-.04,.14)
      sail(cream,.38,2.42,0,.68,2.92,.08)
      sail(red,.38,3.68,.01,.69,.30,.1)
      for(let j=0;j<5;j++) sail(wood,.38,1+j*.62,.06,.74,.052,.06)
    }
    add(new T.CylinderGeometry(.33,.33,.36,16),straw,0,0,.09).rotation.x=Math.PI/2
    const rotor=finish()
    rotor.position.set(0,hubHeight,2.63)
    root.userData.rotor=rotor
  }else if(kind==='scarecrow'){
    box(wood,0,.69,0,.09,1.38,.09)
    box(0x237c80,0,.98,0,.37,.59,.28)
    box(red,0,1.23,0,.42,.12,.32)
    box(red,.14,1.08,.165,.09,.31,.04,.25)
    box(straw,-.085,.87,.151,.12,.12,.02,.18)
    for(const s of [-1,1]){
      box(0x318d88,s*.31,1.14,0,.25,.16,.18,s*.16)
      for(let j=-1;j<=1;j++) box(straw,s*.453,1.16+j*.046,0,.088,.032,.05,s*j*.3)
      box(ink,s*.075,1.44,.18,.035,.055,.03)
      box(wood,s*.034,1.36,.17,.08,.018,.04,s*.32)
    }
    add(new T.SphereGeometry(.19,14,10),cream,0,1.43,0)
    drum(straw,1.59,.30,.30,.045)
    drum(straw,1.70,.13,.2,.2)
    drum(red,1.64,.19,.2,.058)
    finish()
  }else throw new RangeError('Unknown landmark')
  return root
}
