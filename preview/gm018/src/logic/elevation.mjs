// DS-016-R4 integration. Ground vertices every 0.5 m, water cells every metre.
const finite = Number.isFinite
function check(ok) {
  if (!ok) throw new RangeError('Invalid elevation data')
}
function hash2(x,z,seed) {
  let h=(x*374761393+z*668265263+seed*2147483647)>>>0
  h=(h^(h>>>13))*1274126177>>>0
  return ((h^(h>>>16))>>>0)/4294967296
}
function phases(seed) {
  let a=seed^0x51ed270b
  return ()=>{
    a=(a+0x6d2b79f5)>>>0
    let t=Math.imul(a^(a>>>15),a|1)
    t^=t+Math.imul(t^(t>>>7),t|61)
    return ((t^(t>>>14))>>>0)/4294967296*Math.PI*2
  }
}
export function generateElevation(options) {
  const {terrain,footprints=[]}=options??{}
  const {seed,halfSize:h,size:n,cells,cellSize}=terrain??{}
  check([32,48].includes(h)&&n===2*h&&cellSize===1&&Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff)
  check(Array.isArray(cells)&&cells.length===n*n&&Array.isArray(footprints))
  const gridSize=n*2, stride=gridSize+1
  const heights=new Array(stride**2), water=new Array(n*n).fill(null)
  const vertex=(x,z)=>(z+n)*stride+x+n
  const cell=(x,z)=>(z+h)*n+x+h
  const next=phases(seed), px=next(), pz=next()
  // Broad grades and one shallow, continuous swale across the field. No mound stamps.
  const angle=next(), phase=next()
  const dx=Math.cos(angle)*Math.PI/40, dz=Math.sin(angle)*Math.PI/40
  for(let z=-n;z<=n;z++) for(let x=-n;x<=n;x++) {
    const grade=Math.sin(x/n*Math.PI*0.7+px)+Math.cos(z/n*Math.PI*0.6+pz)
    heights[vertex(x,z)]=.6*grade+.3*Math.sin(x*dx+z*dz+phase)
  }
  const offsets=[0,1,2,stride,stride+1,stride+2,2*stride,2*stride+1,2*stride+2]
  const sum=new Float64Array(heights.length), count=new Uint8Array(heights.length)
  for(let z=-h;z<h;z++) for(let x=-h;x<h;x++) {
    if(cells[cell(x,z)]!=='mud') continue
    const sink=0.05+hash2(x,z,seed)*0.07
    for(const offset of offsets) {
      const i=vertex(2*x,2*z)+offset
      sum[i]+=sink
      count[i]++
    }
  }
  for(let i=0;i<heights.length;i++) if(count[i]) heights[i]-=sum[i]/count[i]

  // Merge footprints sharing mesh vertices, then smooth only unprotected ground.
  const pads=[{x:0,z:1,w:0,d:0},...footprints]
  const parents=pads.map((_,i)=>i)
  const owner=new Int32Array(heights.length).fill(-1)
  const dry=new Uint8Array(n*n)
  function root(i) {
    while(parents[i]!==i) i=parents[i]=parents[parents[i]]
    return i
  }
  pads.forEach(({x,z,w,d},id)=>{
    check([x,z,w,d].every(finite)&&(!id||w>0&&d>0))
    const [l,r,t,b]=id?[x-w,x+w,z-d,z+d]:[-2,3,-3,7]
    check(l>=-h&&r<=h&&t>=-h&&b<=h)
    for(let j=Math.floor(t);j<b;j++) for(let i=Math.floor(l);i<r;i++) dry[cell(i,j)]=1
    const box=[Math.floor(2*l),Math.ceil(2*r),Math.floor(2*t),Math.ceil(2*b)]
    for(let j=box[2];j<=box[3];j++) for(let i=box[0];i<=box[1];i++) {
      const v=vertex(i,j)
      if(owner[v]>=0) parents[root(id)]=root(owner[v])
      owner[v]=id
    }
  })
  const totals=pads.map(()=>0), counts=pads.map(()=>0)
  pads.forEach(({x,z},i)=>{
    totals[root(i)]+=heights[vertex(Math.round(2*x),Math.round(2*z))]
    counts[root(i)]++
  })
  const levels=pads.map((_,i)=>root(i)===root(0)?heights[vertex(0,2)]:totals[root(i)]/counts[root(i)])
  for(let i=0;i<owner.length;i++) if(owner[i]>=0) heights[i]=levels[owner[i]]
  // Ease the grade into fixed pads over three metres. Combine overlapping falloffs.
  sum.fill(0)
  const weights=new Float64Array(heights.length)
  const strongest=new Float64Array(heights.length)
  for(let z=-n;z<=n;z++) for(let x=-n;x<=n;x++){
    const id=owner[vertex(x,z)]
    if(id<0) continue
    if(x>-n&&x<n&&z>-n&&z<n&&owner[vertex(x-1,z)]===id&&owner[vertex(x+1,z)]===id&&
       owner[vertex(x,z-1)]===id&&owner[vertex(x,z+1)]===id) continue
    for(let j=Math.max(-n,z-5);j<=Math.min(n,z+5);j++)
      for(let i=Math.max(-n,x-5);i<=Math.min(n,x+5);i++){
        const v=vertex(i,j)
        if(owner[v]>=0) continue
        const u=((i-x)**2+(j-z)**2)/36
        if(u>=1) continue
        const weight=(1-u)**2
        sum[v]+=weight*levels[id]
        weights[v]+=weight
        strongest[v]=Math.max(strongest[v],weight)
      }
  }
  for(let i=0;i<heights.length;i++) if(weights[i])
    heights[i]+=(sum[i]/weights[i]-heights[i])*strongest[i]

  // Rebuild connected basins after drainage. Exposed edges include new pad borders.
  const wet=(x,z)=>x>=-h&&x<h&&z>=-h&&z<h&&!dry[cell(x,z)]&&cells[cell(x,z)]==='puddle'
  const basins=[]
  const seen=new Uint8Array(n*n)
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]]
  for(let z=-h;z<h;z++) for(let x=-h;x<h;x++) {
    if(!wet(x,z)||seen[cell(x,z)]) continue
    const block=[[x,z]], vertices=new Set(), shore=new Set()
    seen[cell(x,z)]=1
    for(const [a,b] of block) {
      const origin=vertex(2*a,2*b)
      for(const offset of offsets) vertices.add(origin+offset)
      for(const [dx,dz] of dirs) {
        const i=a+dx,j=b+dz
        if(wet(i,j)) {
          if(!seen[cell(i,j)]) {
            block.push([i,j])
            seen[cell(i,j)]=1
          }
        } else {
          const mid=vertex(2*a+1+dx,2*b+1+dz),step=dx?stride:1
          shore.add(mid-step); shore.add(mid); shore.add(mid+step)
        }
      }
    }
    const queue=[...shore], distance=new Map()
    let level=Infinity,maxDepth=0
    for(const v of shore) {
      distance.set(v,0)
      level=Math.min(level,heights[v])
    }
    for(const v of queue) {
      for(const step of [-1,1,-stride,stride]) {
        const u=v+step
        if(Math.abs(step)===1&&Math.floor(u/stride)!==Math.floor(v/stride)) continue
        if(!vertices.has(u)||distance.has(u)) continue
        const depth=distance.get(v)+1
        maxDepth=Math.max(maxDepth,depth)
        distance.set(u,depth)
        queue.push(u)
      }
    }
    const depth=0.08+hash2(x,z,seed)*0.1
    const bed=[]
    for(const [v,d] of distance) if(d && owner[v]<0){
      const t=d/maxDepth
      bed.push([v,depth*t*t*(3-2*t)])
    }
    basins.push({shore,bed,block,level})
    for(const [v,drop] of bed) heights[v]=level-drop
  }
  // Propagate a grade limit in both axes. Each pass bounds the drop from
  // any low point by its Manhattan distance, without wrapping between rows.
  const fixed=[]
  for(let i=0;i<owner.length;i++) if(owner[i]>=0) fixed.push([i,root(owner[i])])
  // Resolve pad heights as groups (including spawn), never per corner.
  // Keep the same depth profile when an adjacent bank changes the water level.
  const step=.19
  const cap=new Float64Array(heights.length)
  for(let pass=0;pass<16;pass++){
    cap.set(heights)
    const relax=(v,u)=>{cap[v]=Math.min(cap[v],cap[u]+step)}
    for(let i=0;i<cap.length;i++){
      if(i%stride) relax(i,i-1)
      if(i>=stride) relax(i,i-stride)
    }
    for(let i=cap.length-1;i>=0;i--){
      if((i+1)%stride) relax(i,i+1)
      if(i+stride<cap.length) relax(i,i+stride)
    }
    let changed=false
    for(let i=0;i<cap.length;i++) heights[i]=cap[i]
    for(const [v,id] of fixed) if(cap[v]<levels[id]-1e-9){
      levels[id]=cap[v]
      changed=true
    }
    for(const [v,id] of fixed){
      heights[v]=levels[id]
    }
    for(const basin of basins){
      const {bed,shore}=basin
      let level=basin.level
      for(const v of shore) level=Math.min(level,heights[v])
      for(const [v,drop] of bed) level=Math.min(level,cap[v]+drop)
      if(basin.level-level>1e-9) changed=true
      basin.level=level
      for(const [v,drop] of bed) heights[v]=level-drop
    }
    if(!changed) break
  }
  for(const {block,level} of basins)
    for(const [a,b] of block) water[cell(a,b)]=level
  return {halfSize:h,size:n,resolution:2,gridSize,heights,water}
}

export function sampleElevation(field,x,z) {
  const {halfSize:h,size:n,resolution,gridSize:g,heights,water}=field??{}
  check([32,48].includes(h)&&n===2*h&&resolution===2&&g===2*n&&finite(x)&&finite(z))
  check(Array.isArray(heights)&&heights.length===(g+1)**2&&Array.isArray(water)&&water.length===n*n)
  const sx=Math.max(-n,Math.min(n,2*x)), sz=Math.max(-n,Math.min(n,2*z))
  const i=Math.min(n-1,Math.floor(sx)),j=Math.min(n-1,Math.floor(sz))
  const u=sx-i,v=sz-j,k=(j+n)*(g+1)+i+n
  const a=heights[k],b=heights[k+1],c=heights[k+g+1],d=heights[k+g+2]
  const groundY=u>=v?a+u*(b-a)+v*(d-b):a+v*(c-a)+u*(d-c)
  const y=water[(Math.floor(j/2)+h)*n+Math.floor(i/2)+h]
  check(finite(groundY)&&(y===null||finite(y)))
  return {groundY,waterY:y!==null&&y>groundY?y:null}
}
