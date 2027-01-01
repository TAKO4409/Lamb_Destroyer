// One terrain texture, with z increasing down the canvas.
export function ground(T,terrain,field){
  const colors={grass:'#94ce63',path:'#e3bd81',soil:'#a97146',mud:'#80533c',
    hay:'#e6c451',puddle:'#895c41',field:'#bc8750',gravel:'#b2aaa0'}
  const canvas=document.createElement('canvas')
  const n=terrain.size, unit=16
  canvas.width=canvas.height=n*unit
  const ctx=canvas.getContext('2d')
  terrain.cells.forEach((kind,i)=>{
    const x=i%n*unit,z=Math.floor(i/n)*unit
    ctx.fillStyle=colors[kind]
    ctx.fillRect(x,z,unit,unit)
    ctx.fillStyle=kind==='hay'?'#fff1a0':'#492a151f'
    if(kind==='field') ctx.fillRect(x,z+7,unit,3)
    for(let j=0;j<4;j++){
      const a=(i*17+j*7)%12,b=((i*31+j*13)>>>1)%14
      ctx.fillRect(x+a,z+b,kind==='puddle'||kind==='hay'?4:2,kind==='gravel'?2:1)
    }
  })
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const group=new T.Group()
  const g=field.gridSize, stride=g+1
  const geo=new T.PlaneGeometry(n,n,g,g)
  geo.rotateX(-Math.PI/2)
  const pos=geo.attributes.position, indices=[], water=[]
  field.heights.forEach((y,i)=>pos.setY(i,y))
  for(let z=0;z<g;z++) for(let x=0;x<g;x++){
    const a=z*stride+x,b=a+1,c=a+stride,d=c+1
    // Match sampleElevation's NW-SE diagonal. Depth testing trims the water at the bank.
    indices.push(a,c,d,a,d,b)
    const y=field.water[(z>>1)*n+(x>>1)]
    if(y!==null) for(const i of [a,c,d,a,d,b]) water.push(pos.getX(i),y-.0002,pos.getZ(i))
  }
  geo.setIndex(indices)
  geo.computeVertexNormals()
  // Bake soft directional shading once, with no shadow maps or extra draw calls.
  const normals=geo.attributes.normal
  const shades=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
    const facing=.78*normals.getX(i)+.625*normals.getZ(i)
    const light=Math.max(.72,Math.min(1.15,.94+1.85*facing+.065*field.heights[i]))
    shades.set([light,light,light],i*3)
  }
  geo.setAttribute('color',new T.BufferAttribute(shades,3))
  group.add(new T.Mesh(geo,new T.MeshLambertMaterial({map,vertexColors:true})))
  if(water.length){
    const surface=new T.BufferGeometry()
    surface.setAttribute('position',new T.Float32BufferAttribute(water,3))
    surface.computeVertexNormals()
    group.add(new T.Mesh(surface,new T.MeshPhongMaterial({
      color:0x42c6d1,specular:0xc4ffff,shininess:24,transparent:true,opacity:.8,depthWrite:false
    })))
  }
  return group
}

export function farmProp(T,g,t,part,block){
  const {kind,w,d,h}=t
  const cream=0xffedc4,wood=0x95532d,metal=0x354457,gold=0xe9aa33
  const oval=(...args)=>part(g,...args)
  switch(kind){
    case 'hayBale':
    case 'hayStack':
      for(let i=0;i<(kind==='hayStack'?2:1);i++){
        const s=i?.72:1, height=kind==='hayStack'?h/2:h
        block(i?0xffd960:gold,0,(i+.5)*height,0,2*w*s,height,2*d*s)
        for(const sign of [-1,1]) block(wood,sign*w*s*.52,(i+.5)*height,0,.06,height+.02,2*d*s+.02)
      }
      break
    case 'tractor':
    case 'trailer': {
      const tractor=kind==='tractor', paint=tractor?0x418257:0x527cad
      // Local proportions before the complete vehicle is fitted to its collider.
      const w=tractor?1.2:1.4, d=tractor ? .9 : .7
      block(paint,0,.52,0,2*w,.34,1.3*d)
      if(tractor){
        block(0x98d9e1,-.52,1,0,.84,.78,1.05)
        block(paint,-.52,1.42,0,1,.15,1.22)
        block(0x63ad52,.55,.81,0,1.22,.38,.98)
        block(metal,.85,1.15,-.31,.11,.57,.11)
        block(metal,1.17,.79,0,.06,.28,.76)
        for(const s of [-1,1]){
          block(cream,1.21,.85,s*.31,.04,.12,.13)
          for(const x of [-.9,-.15]) block(metal,x,1.13,s*.53,.05,.52,.05)
          block(paint,-.69,.96,s*.73,.91,.06,.37)
        }
        for(let i=-2;i<=2;i++) block(0x9aaab1,1.21,.76,i*.075,.02,.18,.025)
      } else {
        for(const s of [-1,1]){
          block(wood,0,.83,s*d*.85,2*w,.34,.12)
          block(wood,s*(w-.06),.83,0,.12,.34,1.7*d)
        }
      }
      for(const s of [-1,1]) for(const k of [-1,1]){
        const r=tractor&&k<0?.46:.31
        oval(metal,k*w*.59,r,s*(d-.16),r,r,.16)
        oval(gold,k*w*.59,r,s*(d-.03),r*.5,r*.5,.05)
      }
      break
    }
    case 'barn':
    case 'chickenCoop':
    case 'cowshed': {
      const color=kind==='barn'?0xc84c38:kind==='cowshed'?0x578b98:0xe69d40
      const eave=kind==='cowshed' ? h*.86 : h*.7
      block(color,0,eave/2,0,w*2,eave,d*2)
      const rise=h-eave-.06
      for(const s of [-1,1]){
        block(metal,s*w*.5,eave+rise/2,0,Math.hypot(w,rise)+.1,.12,2*d+.15).rotation.z=-s*Math.atan2(rise,w)
        block(cream,s*w*.46,eave*.48,d,.09,eave*.96,.09)
        block(0x384952,s*w*.73,h*.42,d,.32*w,h*.21,.05)
        block(cream,0,eave*.465,d+.07,Math.hypot(.8*w,.83*eave),.07,.05).rotation.z=s*Math.atan2(.83*eave,.8*w)
      }
      block(wood,0,eave*.465,d,.9*w,eave*.93,.08)
      block(cream,0,eave*.95,d,w,.09,.12)
      for(let i=1;i<=5;i++) block(color,0,eave+(i-.5)*rise/5,0,2*w*(1-i/6),rise/5,d*2)
      break
    }
    case 'tree':
      block(wood,0,.83,0,.42,1.66,.42)
      oval(0x37845b,0,2,0,.8,1,.8)
      oval(0x65ab49,0,2.72,0,.67,.78,.67)
      for(const s of [-1,1]) oval(0xe95234,s*.38,2.29,.59,.13,.14,.13)
      break
    case 'bush':
      for(const i of [-1,0,1]) oval(i?0x488344:0x69ad42,i*.32,.35,0,.29,i?.32:.45,.58)
      break
    case 'cropPatch':
      for(const i of [-1,0,1]) for(const j of [-1,0,1]){
        oval(0x548a32,i*.66,.19,j*.66,.3,.2,.29)
        oval(0xb0d843,i*.66,.4,j*.66,.2,.2,.2)
      }
      break
    default: throw new RangeError('Unknown farm prop '+kind)
  }
}

// Bake once per kind so each target remains independently hideable in one draw.
export function bake(T,group){
  const pos=[],norm=[],rgb=[]
  const v=new T.Vector3(), normal=new T.Matrix3()
  for(const mesh of group.children){
    mesh.updateMatrix()
    normal.getNormalMatrix(mesh.matrix)
    const {attributes,index}=mesh.geometry
    for(let i=0;i<(index?.count??attributes.position.count);i++){
      const j=index?index.getX(i):i
      v.fromBufferAttribute(attributes.position,j).applyMatrix4(mesh.matrix).toArray(pos,pos.length)
      v.fromBufferAttribute(attributes.normal,j).applyNormalMatrix(normal).toArray(norm,norm.length)
      mesh.material.color.toArray(rgb,rgb.length)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [key,values] of Object.entries({position:pos,normal:norm,color:rgb}))
    geo.setAttribute(key,new T.Float32BufferAttribute(values,3))
  return new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}))
}
