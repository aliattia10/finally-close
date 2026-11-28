import './style.css'
import * as THREE from 'three'
import { loadAvatar, type AvatarId, type PlayerAvatar } from './game/avatars'
import { buildWorld } from './game/world'
import { OrbitCamera } from './game/camera'
import {
  bindKeyboard,
  bindTouchStick,
  consumeSwitchKey,
  readIjkl,
  readWasd,
  type StickState,
} from './game/controls'
import { CoopNet, shareUrl, type NetMsg, type QuestMsg } from './game/net'

const DEDICATION =
  'Three months of distance. Tonight we finally close it — same desert sky, same quest, same us. I built this for the first time we meet. — Ali ♥ Ella'

const CHAPTERS = [
  { title: 'Chapter 1 — Miles apart', text: 'Collect the three blue crystals scattered in the desert' },
  { title: 'Chapter 2 — The RV', text: 'Bring them to the lab table — both of you, stand close together' },
  { title: 'Chapter 3 — Finally close', text: 'Light the farewell lantern together' },
]

const canvas = document.querySelector<HTMLCanvasElement>('#c')!
const titleEl = document.querySelector('#title')!
const endEl = document.querySelector('#end')!
const hudEl = document.querySelector('#hud')!
const touchEl = document.querySelector('#touch')!
const objectiveEl = document.querySelector('#objective')!
const chapterEl = document.querySelector('#chapter')!
const dedicationEl = document.querySelector('#dedication')!
const netStatusEl = document.querySelector('#net-status')!
const shareLine = document.querySelector('#share-line')!
const btnAli = document.querySelector<HTMLButtonElement>('#btn-ali')!
const btnElla = document.querySelector<HTMLButtonElement>('#btn-ella')!
const roomInput = document.querySelector<HTMLInputElement>('#room-input')!

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.15
renderer.outputColorSpace = THREE.SRGBColorSpace

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120)
const orbit = new OrbitCamera(camera, canvas)
const { scene, crystals, labPoint, lanternPoint, rvDoor, markers, tick: tickWorld } = buildWorld()

let ali: PlayerAvatar
let ella: PlayerAvatar
let focus: AvatarId = 'ali'
let chapter = 0
let playing = false
let lanternLit = false
let doorOpen = false
let localWho: AvatarId = 'ali'
const net = new CoopNet()

const stick: StickState = { active: false, x: 0, z: 0 }
bindKeyboard()
bindTouchStick(document.querySelector('#stick')!, document.querySelector('#knob')!, stick)

const remotePose = { x: 0, z: 0, rot: 0, has: false }
let poseAcc = 0

function resize() {
  const w = window.innerWidth
  const h = window.innerHeight
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

function setFocus(id: AvatarId) {
  if (net.role === 'guest') return
  if (net.role === 'host' && net.connected) return
  focus = id
  btnAli.classList.toggle('active', id === 'ali')
  btnElla.classList.toggle('active', id === 'ella')
}

btnAli.addEventListener('click', () => setFocus('ali'))
btnElla.addEventListener('click', () => setFocus('ella'))
document.querySelector('#btn-switch')!.addEventListener('click', () => {
  setFocus(focus === 'ali' ? 'ella' : 'ali')
})

function updateHud() {
  chapterEl.textContent = CHAPTERS[chapter]?.title ?? ''
  if (chapter === 0) {
    const n = crystals.filter((c) => c.taken).length
    objectiveEl.textContent = `${CHAPTERS[0].text} · ${n}/3`
  } else {
    objectiveEl.textContent = CHAPTERS[chapter]?.text ?? ''
  }
  for (let i = 0; i < markers.crystal.length; i++) {
    markers.crystal[i].visible = chapter === 0 && !crystals[i].taken
  }
  markers.lab.visible = chapter === 1
  markers.lantern.visible = chapter === 2
}

function applyQuestState(msg: QuestMsg) {
  chapter = msg.chapter
  lanternLit = msg.lantern
  doorOpen = msg.doorOpen
  msg.crystals.forEach((taken, i) => {
    crystals[i].taken = taken
    crystals[i].mesh.visible = !taken
  })
  rvDoor.rotation.y = doorOpen ? -1.2 : 0
  const lamp = scene.getObjectByName('lantern') as THREE.Mesh | undefined
  const light = scene.getObjectByName('lanternLight') as THREE.PointLight | undefined
  if (lamp?.material && 'emissiveIntensity' in lamp.material) {
    ;(lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = lanternLit ? 1.4 : 0.35
  }
  if (light) light.intensity = lanternLit ? 2.2 : 0.4
  updateHud()
  if (lanternLit) finishGame()
}

function broadcastQuest() {
  if (net.role !== 'host') return
  net.send({
    t: 'quest',
    crystals: crystals.map((c) => c.taken),
    chapter,
    lantern: lanternLit,
    doorOpen,
  })
}

net.onStatus = (s) => {
  netStatusEl.textContent = s
}
net.onMessage = (msg: NetMsg) => {
  if (msg.t === 'pose') {
    remotePose.x = msg.x
    remotePose.z = msg.z
    remotePose.rot = msg.rot
    remotePose.has = true
  } else if (msg.t === 'quest' && net.role === 'guest') {
    applyQuestState(msg)
  } else if (msg.t === 'hello' && net.role === 'host') {
    broadcastQuest()
  }
}

function resetWorld() {
  chapter = 0
  lanternLit = false
  doorOpen = false
  rvDoor.rotation.y = 0
  for (const c of crystals) {
    c.taken = false
    c.mesh.visible = true
  }
  const lamp = scene.getObjectByName('lantern') as THREE.Mesh | undefined
  const light = scene.getObjectByName('lanternLight') as THREE.PointLight | undefined
  if (lamp?.material && 'emissiveIntensity' in lamp.material) {
    ;(lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35
  }
  if (light) light.intensity = 0.4
  ali.root.position.set(-1, 0, 2)
  ella.root.position.set(1, 0, 2.2)
  ali.root.rotation.y = 0
  ella.root.rotation.y = 0
  remotePose.has = false
  updateHud()
}

function showGameUi() {
  titleEl.classList.add('hidden')
  endEl.classList.add('hidden')
  hudEl.classList.remove('hidden')
  if (window.matchMedia('(max-width: 899px)').matches) touchEl.classList.remove('hidden')
  playing = true
}

async function startSolo() {
  localWho = 'ali'
  net.destroy()
  net.role = 'solo'
  netStatusEl.textContent = 'Solo · Tab to switch characters'
  resetWorld()
  setFocus('ali')
  showGameUi()
}

async function startHost() {
  localWho = 'ali'
  focus = 'ali'
  try {
    const code = await net.host()
    shareLine.textContent = `Send Ella: ${shareUrl(code)}`
    shareLine.classList.remove('hidden')
    roomInput.value = code
    resetWorld()
    showGameUi()
    btnAli.classList.add('active')
    btnElla.classList.remove('active')
  } catch {
    netStatusEl.textContent = 'Could not create room — try again'
  }
}

async function startJoin(code: string) {
  localWho = 'ella'
  focus = 'ella'
  try {
    await net.join(code)
    resetWorld()
    showGameUi()
    btnElla.classList.add('active')
    btnAli.classList.remove('active')
  } catch {
    netStatusEl.textContent = 'Could not join — check the code'
  }
}

function finishGame() {
  playing = false
  hudEl.classList.add('hidden')
  touchEl.classList.add('hidden')
  dedicationEl.textContent = DEDICATION
  endEl.classList.remove('hidden')
}

document.querySelector('#btn-solo')!.addEventListener('click', () => void startSolo())
document.querySelector('#btn-host')!.addEventListener('click', () => void startHost())
document.querySelector('#btn-join')!.addEventListener('click', () => {
  void startJoin(roomInput.value)
})
document.querySelector('#btn-again')!.addEventListener('click', () => {
  endEl.classList.add('hidden')
  titleEl.classList.remove('hidden')
  shareLine.classList.add('hidden')
})

const fwd = new THREE.Vector3()
const right = new THREE.Vector3()
const wish = new THREE.Vector3()

function moveRelative(who: THREE.Object3D, input: { x: number; z: number }, speed: number, dt: number) {
  if (input.x === 0 && input.z === 0) return false
  orbit.flatForward(fwd)
  orbit.flatRight(right)
  wish.copy(fwd).multiplyScalar(-input.z).addScaledVector(right, input.x)
  if (wish.lengthSq() < 1e-6) return false
  wish.normalize()
  who.position.x += wish.x * speed * dt
  who.position.z += wish.z * speed * dt
  const limit = 26
  who.position.x = THREE.MathUtils.clamp(who.position.x, -limit, limit)
  who.position.z = THREE.MathUtils.clamp(who.position.z, -limit, limit)
  who.rotation.y = Math.atan2(wish.x, wish.z)
  return true
}

function near(a: THREE.Vector3, b: THREE.Vector3, dist: number) {
  return a.distanceTo(b) < dist
}

function questTick() {
  const ap = ali.root.position
  const ep = ella.root.position

  // RV door
  if (!doorOpen && (near(ap, rvDoor.getWorldPosition(new THREE.Vector3()), 2.2) || near(ep, rvDoor.getWorldPosition(new THREE.Vector3()), 2.2))) {
    doorOpen = true
    rvDoor.rotation.y = -1.2
    broadcastQuest()
  }

  // barrels ping
  scene.traverse((o) => {
    if (o.name !== 'barrel') return
    const d = Math.min(o.position.distanceTo(ap), o.position.distanceTo(ep))
    if (d < 1.4) o.userData.ping = 0.4
    if (o.userData.ping > 0) {
      o.userData.ping -= 0.016
      o.scale.setScalar(1 + o.userData.ping * 0.3)
    } else o.scale.setScalar(1)
  })

  if (chapter === 0) {
    for (const c of crystals) {
      if (c.taken) continue
      if (near(ap, c.mesh.position, 1.25) || near(ep, c.mesh.position, 1.25)) {
        c.taken = true
        c.mesh.visible = false
        broadcastQuest()
      }
    }
    updateHud()
    if (crystals.every((c) => c.taken)) {
      chapter = 1
      updateHud()
      broadcastQuest()
    }
  } else if (chapter === 1) {
    updateHud()
    const bothClose =
      near(ap, labPoint, 2.0) && near(ep, labPoint, 2.0)
    const soloClose =
      net.role === 'solo' && (near(ap, labPoint, 1.6) || near(ep, labPoint, 1.6))
    if (bothClose || soloClose) {
      chapter = 2
      updateHud()
      broadcastQuest()
    }
  } else if (chapter === 2 && !lanternLit) {
    updateHud()
    if (near(ap, lanternPoint, 1.8) || near(ep, lanternPoint, 1.8)) {
      lanternLit = true
      applyQuestState({
        t: 'quest',
        crystals: crystals.map((c) => c.taken),
        chapter,
        lantern: true,
        doorOpen,
      })
      broadcastQuest()
    }
  }
}

const clock = new THREE.Clock()

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05)
  const t = clock.elapsedTime

  tickWorld(t)
  markers.lab.position.y = 1.9 + Math.sin(t * 3) * 0.12
  markers.lantern.position.y = 2.4 + Math.sin(t * 3 + 1) * 0.12
  markers.crystal.forEach((mk, i) => {
    mk.position.y = 1.7 + Math.sin(t * 3 + i) * 0.12
  })

  if (playing && ali && ella) {
    if (net.role === 'solo' && consumeSwitchKey()) setFocus(focus === 'ali' ? 'ella' : 'ali')

    const wasd = readWasd()
    const ijkl = readIjkl()
    const stickIn = stick.active ? { x: stick.x, z: stick.z } : { x: 0, z: 0 }
    const primary = wasd.x || wasd.z ? wasd : stickIn

    let aliMoving = false
    let ellaMoving = false

    if (net.role === 'solo') {
      if (focus === 'ali') {
        aliMoving = moveRelative(ali.root, primary, 5.2, dt)
        ellaMoving = moveRelative(ella.root, ijkl, 5.0, dt)
      } else {
        ellaMoving = moveRelative(ella.root, primary.x || primary.z ? primary : ijkl, 5.0, dt)
        aliMoving = moveRelative(ali.root, { x: 0, z: 0 }, 5.2, dt)
      }
    } else if (net.role === 'host') {
      aliMoving = moveRelative(ali.root, primary, 5.2, dt)
      if (remotePose.has) {
        ella.root.position.x = THREE.MathUtils.lerp(ella.root.position.x, remotePose.x, 0.25)
        ella.root.position.z = THREE.MathUtils.lerp(ella.root.position.z, remotePose.z, 0.25)
        ella.root.rotation.y = remotePose.rot
      }
    } else {
      ellaMoving = moveRelative(ella.root, primary, 5.0, dt)
      if (remotePose.has) {
        ali.root.position.x = THREE.MathUtils.lerp(ali.root.position.x, remotePose.x, 0.25)
        ali.root.position.z = THREE.MathUtils.lerp(ali.root.position.z, remotePose.z, 0.25)
        ali.root.rotation.y = remotePose.rot
      }
    }

    ali.update(dt, aliMoving)
    ella.update(dt, ellaMoving)

    if (net.role === 'host' || net.role === 'solo') questTick()

    poseAcc += dt
    if (poseAcc > 0.05 && net.connected) {
      poseAcc = 0
      const me = localWho === 'ali' ? ali.root : ella.root
      net.send({
        t: 'pose',
        id: localWho,
        x: me.position.x,
        z: me.position.z,
        rot: me.rotation.y,
      })
    }

    const follow =
      net.role === 'guest'
        ? ella.root.position
        : net.role === 'host'
          ? ali.root.position
          : focus === 'ali'
            ? ali.root.position
            : ella.root.position
    orbit.update(new THREE.Vector3(follow.x, 1.1, follow.z))
  } else {
    orbit.yaw = t * 0.08
    orbit.update(new THREE.Vector3(0, 1, 0))
  }

  renderer.render(scene, camera)
  requestAnimationFrame(frame)
}

async function boot() {
  netStatusEl.textContent = 'Loading Ali & Ella…'
  ;[ali, ella] = await Promise.all([loadAvatar('ali'), loadAvatar('ella')])
  scene.add(ali.root, ella.root)
  ali.root.position.set(-1, 0, 2)
  ella.root.position.set(1, 0, 2.2)
  netStatusEl.textContent = ''

  const params = new URLSearchParams(window.location.search)
  const room = params.get('room')
  if (room) {
    roomInput.value = room
    shareLine.textContent = `Room ${room.toUpperCase()} ready — tap Join`
    shareLine.classList.remove('hidden')
  }

  frame()
}

void boot()
