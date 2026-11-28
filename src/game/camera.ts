import * as THREE from 'three'

/** Third-person orbit that does not spin when the player walks. */
export class OrbitCamera {
  yaw = 0.35
  pitch = 0.42
  distance = 7.5
  minPitch = 0.12
  maxPitch = 1.2
  target = new THREE.Vector3()
  dragging = false
  lastX = 0
  lastY = 0
  camera: THREE.PerspectiveCamera

  constructor(camera: THREE.PerspectiveCamera, canvas: HTMLElement) {
    this.camera = camera
    canvas.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('#stick, #btn-switch, button, input, a')) return
      this.dragging = true
      this.lastX = e.clientX
      this.lastY = e.clientY
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return
      const dx = e.clientX - this.lastX
      const dy = e.clientY - this.lastY
      this.lastX = e.clientX
      this.lastY = e.clientY
      this.yaw -= dx * 0.005
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, this.minPitch, this.maxPitch)
    })
    const end = () => {
      this.dragging = false
    }
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.distance = THREE.MathUtils.clamp(this.distance + e.deltaY * 0.01, 4, 14)
      },
      { passive: false },
    )
  }

  /** Flat forward on XZ for camera-relative movement. */
  flatForward(out = new THREE.Vector3()) {
    out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize()
    return out
  }

  flatRight(out = new THREE.Vector3()) {
    out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize()
    return out
  }

  update(follow: THREE.Vector3) {
    this.target.lerp(follow, 0.12)
    const x = this.target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance
    const y = this.target.y + Math.sin(this.pitch) * this.distance + 1.2
    const z = this.target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance
    this.camera.position.lerp(new THREE.Vector3(x, y, z), 0.18)
    this.camera.lookAt(this.target.x, this.target.y + 1.1, this.target.z)
  }
}
