import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, type VRM } from '@pixiv/three-vrm'

export type AvatarId = 'ali' | 'ella'

export type PlayerAvatar = {
  id: AvatarId
  root: THREE.Group
  vrm: VRM | null
  height: number
  update: (dt: number, moving: boolean) => void
}

const textureLoader = new THREE.TextureLoader()

function mat(color: number, rough = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 })
}

function box(
  w: number,
  h: number,
  d: number,
  color: number,
  y: number,
  parent: THREE.Object3D,
  x = 0,
  z = 0,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color))
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

async function faceTexture(url: string) {
  const tex = await textureLoader.loadAsync(url)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** High-likeness Roblox-lite with photo face card (fallback if no .vrm). */
async function createPhotoLikeness(id: AvatarId): Promise<PlayerAvatar> {
  const g = new THREE.Group()
  g.name = id
  const isAli = id === 'ali'
  const scale = isAli ? 1 : 0.86
  const skin = isAli ? 0xc49a78 : 0xf0d5c0
  const hair = isAli ? 0x1a1210 : 0xe8c878
  const torso = isAli ? 0xc4a574 : 0x111111
  const pants = isAli ? 0x2a2420 : 0x1a1a1a

  box(0.52 * scale, 0.72 * scale, 0.32 * scale, torso, 1.1 * scale, g)
  if (isAli) box(0.46 * scale, 0.26 * scale, 0.3 * scale, 0x3d4a2e, 0.92 * scale, g)
  const headY = 1.72 * scale
  box(0.4 * scale, 0.4 * scale, 0.38 * scale, skin, headY, g)
  // short hair
  if (isAli) {
    box(0.42 * scale, 0.14 * scale, 0.42 * scale, hair, headY + 0.22 * scale, g)
  } else {
    box(0.42 * scale, 0.12 * scale, 0.42 * scale, hair, headY + 0.2 * scale, g)
    box(0.1 * scale, 0.18 * scale, 0.08 * scale, hair, headY - 0.02 * scale, g, -0.2 * scale, 0.04)
    box(0.1 * scale, 0.18 * scale, 0.08 * scale, hair, headY - 0.02 * scale, g, 0.2 * scale, 0.04)
  }

  const photoUrl = isAli
    ? `${import.meta.env.BASE_URL}avatars/ali-ref.jpg`
    : `${import.meta.env.BASE_URL}avatars/ella-ref.jpg`
  try {
    const tex = await faceTexture(photoUrl)
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34 * scale, 0.4 * scale),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }),
    )
    face.position.set(0, headY, 0.2 * scale)
    g.add(face)
  } catch {
    // painted features if photo missing
    const eyeColor = isAli ? 0x1a1210 : 0x6eb6e8
    box(0.07 * scale, 0.07 * scale, 0.04 * scale, eyeColor, headY + 0.04 * scale, g, -0.09 * scale, 0.2)
    box(0.07 * scale, 0.07 * scale, 0.04 * scale, eyeColor, headY + 0.04 * scale, g, 0.09 * scale, 0.2)
  }

  if (isAli) {
    // round glasses
    const frame = mat(0xc0c8d0, 0.35)
    frame.metalness = 0.45
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11 * scale, 0.016 * scale, 8, 18), frame)
      ring.position.set(side * 0.12 * scale, headY + 0.04 * scale, 0.22 * scale)
      g.add(ring)
    }
    box(0.1 * scale, 0.02 * scale, 0.02 * scale, 0xc0c8d0, headY + 0.04 * scale, g, 0, 0.22)
    box(0.16 * scale, 0.07 * scale, 0.07 * scale, 0x1a1210, headY - 0.16 * scale, g, 0, 0.18)
  } else {
    const hoopMat = mat(0xd4af37, 0.3)
    hoopMat.metalness = 0.7
    for (const side of [-1, 1]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.055 * scale, 0.01 * scale, 6, 14), hoopMat)
      hoop.position.set(side * 0.2 * scale, headY - 0.02 * scale, 0)
      hoop.rotation.y = Math.PI / 2
      g.add(hoop)
    }
  }

  box(0.16 * scale, 0.5 * scale, 0.16 * scale, skin, 1.15 * scale, g, -0.38 * scale, 0)
  box(0.16 * scale, 0.5 * scale, 0.16 * scale, skin, 1.15 * scale, g, 0.38 * scale, 0)
  box(0.18 * scale, 0.52 * scale, 0.2 * scale, pants, 0.32 * scale, g, -0.12 * scale, 0)
  box(0.18 * scale, 0.52 * scale, 0.2 * scale, pants, 0.32 * scale, g, 0.12 * scale, 0)

  let bob = 0
  return {
    id,
    root: g,
    vrm: null,
    height: 2.05 * scale,
    update: (dt, moving) => {
      bob += dt * (moving ? 10 : 2)
      g.position.y = moving ? Math.abs(Math.sin(bob)) * 0.06 : 0
    },
  }
}

async function tryLoadVrm(id: AvatarId): Promise<PlayerAvatar | null> {
  const url = `${import.meta.env.BASE_URL}avatars/${id}.vrm`
  try {
    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))
    const gltf = await loader.loadAsync(url)
    const vrm = gltf.userData.vrm as VRM
    const root = new THREE.Group()
    root.name = id
    root.add(vrm.scene)
    vrm.scene.rotation.y = Math.PI
    const scale = id === 'ella' ? 0.88 : 1
    root.scale.setScalar(scale)
    vrm.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return {
      id,
      root,
      vrm,
      height: 1.7 * scale,
      update: (dt) => {
        vrm.update(dt)
      },
    }
  } catch {
    return null
  }
}

export async function loadAvatar(id: AvatarId): Promise<PlayerAvatar> {
  const vrm = await tryLoadVrm(id)
  if (vrm) return vrm
  return createPhotoLikeness(id)
}
