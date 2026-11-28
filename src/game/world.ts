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
}

function sandMat(color: number) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 })
}

function makeMarker(color: number) {
  const m = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.4, 4),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.9,
    }),
  )
  m.rotation.x = Math.PI
  return m
}

export function buildWorld(): WorldBits {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x7a9bb8)
  scene.fog = new THREE.Fog(0x7a9bb8, 32, 75)

  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x4a3728, 0.9))
  const sun = new THREE.DirectionalLight(0xffd29a, 1.2)
  sun.position.set(18, 28, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -30
  sun.shadow.camera.right = 30
  sun.shadow.camera.top = 30
  sun.shadow.camera.bottom = -30
  scene.add(sun)

  const ground = new THREE.Mesh(new THREE.CircleGeometry(32, 48), sandMat(0xc2a06a))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  for (const [x, z, w, h, d, c] of [
    [-22, -18, 8, 5, 4, 0x8a6a45],
    [20, -16, 10, 6, 5, 0x7a5a38],
    [-8, -24, 12, 4, 6, 0x94704c],
  ] as const) {
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sandMat(c))
    mesa.position.set(x, h / 2, z)
    mesa.castShadow = true
    scene.add(mesa)
  }

  const rv = new THREE.Group()
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 2.2), sandMat(0xd8d2c4))
  body.position.y = 1.4
  body.castShadow = true
  rv.add(body)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 2.15), sandMat(0xc8c2b4))
  cab.position.set(2.4, 1.15, 0)
  rv.add(cab)
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.25, 2.25),
    new THREE.MeshStandardMaterial({ color: 0x3a6ea5 }),
  )
  stripe.position.set(0, 1.5, 0)
  rv.add(stripe)
  const rvDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.4, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x5a6a7a }),
  )
  rvDoor.position.set(-2.05, 1.2, 0.6)
  rvDoor.name = 'rvDoor'
  rv.add(rvDoor)
  rv.position.set(-2, 0, -4)
  rv.rotation.y = 0.4
  scene.add(rv)

  const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.8), sandMat(0x5a4634))
  table.position.set(1.5, 0.85, -1.2)
  table.castShadow = true
  scene.add(table)

  const labPoint = new THREE.Vector3(1.5, 0, -1.2)
  const lanternPoint = new THREE.Vector3(4.5, 0, 2.5)

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 8), sandMat(0x4a3a2a))
  pole.position.set(lanternPoint.x, 0.8, lanternPoint.z)
  scene.add(pole)
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffc45c,
      emissive: 0xaa6620,
      emissiveIntensity: 0.35,
    }),
  )
  lamp.position.set(lanternPoint.x, 1.7, lanternPoint.z)
  lamp.name = 'lantern'
  scene.add(lamp)
  const lampLight = new THREE.PointLight(0xffb45a, 0.4, 10)
  lampLight.position.copy(lamp.position)
  lampLight.name = 'lanternLight'
  scene.add(lampLight)

  for (const [x, z] of [
    [8, 6],
    [-10, 4],
    [6, -10],
  ] as const) {
    const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.8, 8), sandMat(0x3f6b45))
    cactus.position.set(x, 0.9, z)
    cactus.castShadow = true
    scene.add(cactus)
  }
  for (const [x, z] of [
    [-5, 3],
    [3, 5],
  ] as const) {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: 0xd6b23a, roughness: 0.7 }),
    )
    barrel.position.set(x, 0.45, z)
    barrel.name = 'barrel'
    barrel.userData.ping = 0
    barrel.castShadow = true
    scene.add(barrel)
  }

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x5ec8ff,
    emissive: 0x1a6a9a,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  })
  const spots: [number, number][] = [
    [7, -2],
    [-6, -8],
    [10, 8],
  ]
  const crystalMarkers: Marker[] = []
  const crystals: Crystal[] = spots.map(([x, z], i) => {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), crystalMat.clone())
    mesh.position.set(x, 0.55, z)
    mesh.castShadow = true
    mesh.name = `crystal-${i}`
    scene.add(mesh)
    const mk = makeMarker(0x5ec8ff)
    mk.position.set(x, 1.6, z)
    scene.add(mk)
    crystalMarkers.push(mk)
    return { mesh, taken: false, id: i }
  })

  const labMarker = makeMarker(0xe8b84a)
  labMarker.position.set(labPoint.x, 1.8, labPoint.z)
  labMarker.visible = false
  scene.add(labMarker)

  const lanternMarker = makeMarker(0xffc45c)
  lanternMarker.position.set(lanternPoint.x, 2.3, lanternPoint.z)
  lanternMarker.visible = false
  scene.add(lanternMarker)

  return {
    scene,
    crystals,
    labPoint,
    lanternPoint,
    rvDoor,
    markers: { crystal: crystalMarkers, lab: labMarker, lantern: lanternMarker },
  }
}
