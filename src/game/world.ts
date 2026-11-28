import * as THREE from 'three'

export type Crystal = { mesh: THREE.Mesh; taken: boolean; id: number }
export type Marker = THREE.Mesh

export type WorldBits = {
  scene: THREE.Scene
  crystals: Crystal[]
  labPoint: THREE.Vector3
  lanternPoint: THREE.Vector3
  rvDoor: THREE.Mesh
  markers: { crystal: Marker[]; lab: Marker; lantern: Marker }
  tick: (t: number) => void
}

/** Soft toony materials — High Gardens–adjacent, still Breaking Bad desert. */
function soft(color: number, opts: { rough?: number; metal?: number; emissive?: number; ei?: number } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.88,
    metalness: opts.metal ?? 0.02,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.ei ?? 0,
  })
}

function makeMarker(color: number) {
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    soft(color, { emissive: color, ei: 0.65, rough: 0.4 }),
  )
  m.scale.set(1, 1.35, 1)
  return m
}

function cloudPuff(x: number, y: number, z: number, s: number) {
  const g = new THREE.Group()
  const mat = soft(0xf4f0ff, { rough: 1 })
  mat.transparent = true
  mat.opacity = 0.82
  for (const [ox, oy, oz, r] of [
    [0, 0, 0, 1],
    [0.7, 0.1, 0.2, 0.75],
    [-0.65, 0.05, -0.15, 0.7],
    [0.15, 0.35, -0.3, 0.55],
  ] as const) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r * s, 10, 10), mat)
    ball.position.set(ox * s, oy * s, oz * s)
    g.add(ball)
  }
  g.position.set(x, y, z)
  return g
}

function cozyCactus(x: number, z: number, h: number) {
  const g = new THREE.Group()
  const green = soft(0x4ec98a)
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, h, 4, 10), green)
  trunk.position.y = h / 2 + 0.28
  trunk.castShadow = true
  g.add(trunk)
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 8), green)
  arm.position.set(0.38, h * 0.55, 0)
  arm.rotation.z = -0.9
  arm.castShadow = true
  g.add(arm)
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), soft(0xff8ec8, { emissive: 0xaa4477, ei: 0.35 }))
  tip.position.set(0, h + 0.45, 0)
  g.add(tip)
  g.position.set(x, 0, z)
  return g
}

export function buildWorld(): WorldBits {
  const scene = new THREE.Scene()
  // Dream dusk — soft violet sky, keep desert warmth below
  scene.background = new THREE.Color(0x6b8fd4)
  scene.fog = new THREE.Fog(0x9bb4e0, 28, 68)

  scene.add(new THREE.HemisphereLight(0xffd6f0, 0x6a4a8a, 0.85))
  const sun = new THREE.DirectionalLight(0xffe0b8, 1.05)
  sun.position.set(14, 26, 8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -28
  sun.shadow.camera.right = 28
  sun.shadow.camera.top = 28
  sun.shadow.camera.bottom = -28
  scene.add(sun)
  const rim = new THREE.DirectionalLight(0xb8a0ff, 0.45)
  rim.position.set(-12, 10, -8)
  scene.add(rim)

  // Soft sand disk + pastel patches
  const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 64), soft(0xe8c896))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
  for (const [x, z, r, c] of [
    [6, 4, 3.2, 0xf0d4a8],
    [-8, -2, 2.6, 0xdcb878],
    [2, -10, 2.2, 0xf5c4d8],
    [-12, 8, 2.8, 0xd4e8c8],
  ] as const) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(r, 24), soft(c))
    patch.rotation.x = -Math.PI / 2
    patch.position.set(x, 0.02, z)
    patch.receiveShadow = true
    scene.add(patch)
  }

  // Layered soft mesas (illustration-like stacks)
  for (const [x, z, layers] of [
    [-20, -16, [[9, 2.2, 0xb8895c], [6.5, 1.6, 0xc9a078], [4, 1.2, 0xd8b890]]],
    [18, -14, [[10, 2.8, 0xa87850], [7, 1.8, 0xc09870], [4.5, 1.1, 0xe0c0a0]]],
    [-6, -22, [[11, 1.8, 0xb89068], [7.5, 1.4, 0xd0a880]]],
  ] as const) {
    let y = 0
    for (const [w, h, c] of layers) {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.5, h, 8), soft(c))
      mesa.position.set(x, y + h / 2, z)
      mesa.castShadow = true
      mesa.receiveShadow = true
      scene.add(mesa)
      y += h * 0.92
    }
  }

  // Clouds
  const clouds: THREE.Object3D[] = []
  for (const [x, y, z, s] of [
    [-10, 9, -12, 1.4],
    [8, 11, -18, 1.8],
    [14, 8, 6, 1.1],
    [-16, 10, 4, 1.3],
    [0, 12, -8, 1.6],
  ] as const) {
    const c = cloudPuff(x, y, z, s)
    scene.add(c)
    clouds.push(c)
  }

  // RV — soft rounder body, hazmat yellow stripe, glowing blue windows
  const rv = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.15, 2.25), soft(0xf2ebe0))
  body.position.y = 1.35
  body.castShadow = true
  rv.add(body)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.45, 2.2), soft(0xe8e0d4))
  cab.position.set(2.35, 1.1, 0)
  rv.add(cab)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.28, 2.32), soft(0xf0d24a, { emissive: 0xaa8800, ei: 0.15 }))
  stripe.position.set(0, 1.45, 0)
  rv.add(stripe)
  const winMat = soft(0x7ad8ff, { emissive: 0x3a90c8, ei: 0.7, rough: 0.35 })
  for (const z of [-0.55, 0.55]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.06), winMat)
    win.position.set(-0.4, 1.65, z > 0 ? 1.14 : -1.14)
    rv.add(win)
  }
  const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.9), winMat)
  cabinWin.position.set(3.1, 1.25, 0)
  rv.add(cabinWin)
  const rvDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.72), soft(0x6a7a9a))
  rvDoor.position.set(-2.05, 1.15, 0.6)
  rvDoor.name = 'rvDoor'
  rv.add(rvDoor)
  const porchLight = new THREE.PointLight(0xffc8a0, 0.55, 8)
  porchLight.position.set(-2.2, 2.2, 0.6)
  rv.add(porchLight)
  rv.position.set(-2, 0, -4)
  rv.rotation.y = 0.4
  scene.add(rv)

  // Lab table + soft glass flasks (BB nod, soft)
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.85), soft(0x8a6a4a))
  table.position.set(1.5, 0.85, -1.2)
  table.castShadow = true
  scene.add(table)
  const flask = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    soft(0x5ec8ff, { emissive: 0x2a80b0, ei: 0.55, rough: 0.25 }),
  )
  flask.position.set(1.35, 1.15, -1.15)
  scene.add(flask)
  const flask2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.35, 10),
    soft(0xffb45c, { emissive: 0xaa6620, ei: 0.4 }),
  )
  flask2.position.set(1.7, 1.12, -1.25)
  scene.add(flask2)

  const labPoint = new THREE.Vector3(1.5, 0, -1.2)
  const lanternPoint = new THREE.Vector3(4.5, 0, 2.5)

  // Hanging lantern string (illustration vibe) + main farewell lantern
  const hanging: THREE.Object3D[] = []
  for (let i = 0; i < 5; i++) {
    const lx = 2.2 + i * 0.55
    const lz = 1.2 + i * 0.35
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), soft(0x5a4030))
    pole.position.set(lx, 1.7, lz)
    scene.add(pole)
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      soft(0xffd28a, { emissive: 0xff9944, ei: 0.8 }),
    )
    glow.position.set(lx, 1.15, lz)
    scene.add(glow)
    hanging.push(glow)
    const pl = new THREE.PointLight(0xffb060, 0.25, 4)
    pl.position.copy(glow.position)
    scene.add(pl)
  }

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.65, 8), soft(0x5a4030))
  pole.position.set(lanternPoint.x, 0.82, lanternPoint.z)
  scene.add(pole)
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 14, 14),
    soft(0xffc45c, { emissive: 0xff8833, ei: 0.55 }),
  )
  lamp.position.set(lanternPoint.x, 1.75, lanternPoint.z)
  lamp.name = 'lantern'
  scene.add(lamp)
  const lampLight = new THREE.PointLight(0xffb45a, 0.55, 12)
  lampLight.position.copy(lamp.position)
  lampLight.name = 'lanternLight'
  scene.add(lampLight)

  scene.add(cozyCactus(8, 6, 1.4))
  scene.add(cozyCactus(-10, 4, 1.1))
  scene.add(cozyCactus(6, -10, 1.6))
  scene.add(cozyCactus(-3, 9, 0.9))

  for (const [x, z] of [
    [-5, 3],
    [3, 5],
  ] as const) {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.95, 16),
      soft(0xf0d24a, { metal: 0.25, rough: 0.45, emissive: 0x886600, ei: 0.12 }),
    )
    barrel.position.set(x, 0.48, z)
    barrel.name = 'barrel'
    barrel.userData.ping = 0
    barrel.castShadow = true
    scene.add(barrel)
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 16), soft(0xd4b020))
    lid.position.set(x, 0.98, z)
    scene.add(lid)
  }

  // Soft floating dust / sparkles
  const sparkCount = 80
  const sparkGeo = new THREE.BufferGeometry()
  const sparkPos = new Float32Array(sparkCount * 3)
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = (Math.random() - 0.5) * 40
    sparkPos[i * 3 + 1] = 0.4 + Math.random() * 8
    sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 40
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      color: 0xffe8ff,
      size: 0.08,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  )
  scene.add(sparks)

  const crystalMat = soft(0x6ad8ff, { emissive: 0x2a90c8, ei: 0.75, rough: 0.2 })
  const spots: [number, number][] = [
    [7, -2],
    [-6, -8],
    [10, 8],
  ]
  const crystalMarkers: Marker[] = []
  const crystals: Crystal[] = spots.map(([x, z], i) => {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), crystalMat.clone())
    mesh.position.set(x, 0.6, z)
    mesh.castShadow = true
    mesh.name = `crystal-${i}`
    scene.add(mesh)
    const glow = new THREE.PointLight(0x5ec8ff, 0.35, 5)
    glow.position.set(x, 0.9, z)
    scene.add(glow)
    const mk = makeMarker(0x7ad8ff)
    mk.position.set(x, 1.7, z)
    scene.add(mk)
    crystalMarkers.push(mk)
    return { mesh, taken: false, id: i }
  })

  const labMarker = makeMarker(0xf0d24a)
  labMarker.position.set(labPoint.x, 1.9, labPoint.z)
  labMarker.visible = false
  scene.add(labMarker)

  const lanternMarker = makeMarker(0xffc45c)
  lanternMarker.position.set(lanternPoint.x, 2.4, lanternPoint.z)
  lanternMarker.visible = false
  scene.add(lanternMarker)

  function tick(t: number) {
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].position.x += Math.sin(t * 0.15 + i) * 0.002
      clouds[i].position.y = clouds[i].userData.baseY ?? clouds[i].position.y
      if (clouds[i].userData.baseY == null) clouds[i].userData.baseY = clouds[i].position.y
      clouds[i].position.y = clouds[i].userData.baseY + Math.sin(t * 0.4 + i * 1.3) * 0.15
    }
    for (let i = 0; i < hanging.length; i++) {
      hanging[i].position.y = 1.15 + Math.sin(t * 2 + i) * 0.04
    }
    sparks.rotation.y = t * 0.02
    for (const c of crystals) {
      if (!c.taken) {
        c.mesh.rotation.y = t * 0.8
        c.mesh.position.y = 0.6 + Math.sin(t * 2 + c.id) * 0.08
      }
    }
  }

  return {
    scene,
    crystals,
    labPoint,
    lanternPoint,
    rvDoor,
    markers: { crystal: crystalMarkers, lab: labMarker, lantern: lanternMarker },
    tick,
  }
}
