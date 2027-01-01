// Only scenery and props participate. Do not mutate shared game materials.
export function createFollowCamera(T, camera, obstacles) {
  const ray = new T.Ray()
  const point = new T.Vector3()
  const aim = new T.Vector3()
  const offset = new T.Vector3()
  let zoom = 1
  const entries = obstacles.map(root => {
    const parts = []
    root.traverse(node => {
      if (node.isMesh) parts.push({node, original: node.material})
    })
    return {root, parts, box: new T.Box3(), tilt: NaN, alpha: 1}
  })

  function fade(entry, alpha) {
    if (alpha === entry.alpha) return
    entry.alpha = alpha
    for (const part of entry.parts) {
      if (alpha === 1) {
        part.node.material = part.original
        continue
      }
      if (!part.ghost) {
        part.ghost = part.original.clone()
        part.ghost.transparent = true
        part.ghost.depthWrite = false
      }
      part.ghost.opacity = alpha
      part.node.material = part.ghost
    }
  }

  function update(focus, subject, pose, dt, first, mode, floorAt) {
    aim.copy(focus)
    aim.y += .48
    if(first){
      for(const entry of entries) fade(entry,1)
      camera.position.copy(subject)
      camera.position.y+=.75
      camera.lookAt(aim.copy(camera.position).add(pose.direction))
      return
    }
    offset.copy(pose.offset).multiplyScalar(mode==='overhead' ? .9 : .78)
    // Test the full boom even during zoom, so the camera never hunts.
    ray.origin.copy(subject)
    ray.origin.y += .55
    ray.direction.copy(aim).add(offset).sub(ray.origin)
    const distance = ray.direction.length()
    ray.direction.normalize()
    let desired = 1
    for (const entry of entries) {
      const {root, box} = entry
      if (!root.visible) {
        fade(entry, 1)
        continue
      }
      // Static map. Only the damage tilt can change an obstacle's bounds.
      if (entry.tilt !== root.rotation.z) {
        box.setFromObject(root).expandByScalar(.55)
        // A fixed full sweep avoids flicker as the blades turn.
        if(root.userData.rotor){
          const {x,y}=root.position
          box.min.x=x-4.55
          box.max.x=x+4.55
          box.max.y=y+12.55
        }
        entry.tilt = root.rotation.z
      }
      const blocked = box.containsPoint(ray.origin) ||
        (ray.intersectBox(box, point) && point.distanceTo(ray.origin) <= distance)
      if (blocked) {
        desired = .82
        fade(entry, Math.max(.055, entry.alpha - dt*16))
      } else {
        fade(entry, Math.min(1, entry.alpha + dt*3.5))
      }
    }
    zoom += (desired-zoom)*(1-Math.exp(-dt*(desired<zoom ? 12 : 5)))
    camera.position.copy(aim).addScaledVector(offset,zoom)
    if(floorAt) camera.position.y=Math.max(camera.position.y,floorAt(camera.position.x,camera.position.z)+.32)
    camera.lookAt(aim)
  }

  function dispose() {
    for (const entry of entries) {
      fade(entry,1)
      for (const part of entry.parts) part.ghost?.dispose()
    }
  }
  return {update, dispose}
}

