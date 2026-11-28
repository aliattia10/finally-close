export type MoveInput = { x: number; z: number }

const keys = new Set<string>()

export function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    keys.add(e.code)
    if (e.code === 'Tab') e.preventDefault()
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
}

export function readWasd(): MoveInput {
  let x = 0
  let z = 0
  if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1
  if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1
  return normalize(x, z)
}

export function readIjkl(): MoveInput {
  let x = 0
  let z = 0
  if (keys.has('KeyI')) z -= 1
  if (keys.has('KeyK')) z += 1
  if (keys.has('KeyJ')) x -= 1
  if (keys.has('KeyL')) x += 1
  return normalize(x, z)
}

export function consumeSwitchKey(): boolean {
  if (keys.has('Tab')) {
    keys.delete('Tab')
    return true
  }
  return false
}

function normalize(x: number, z: number): MoveInput {
  const len = Math.hypot(x, z)
  if (len < 0.01) return { x: 0, z: 0 }
  return { x: x / len, z: z / len }
}

export type StickState = { active: boolean; x: number; z: number }

export function bindTouchStick(
  stickEl: HTMLElement,
  knobEl: HTMLElement,
  state: StickState,
) {
  const setFromEvent = (clientX: number, clientY: number) => {
    const rect = stickEl.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    let dx = clientX - cx
    let dy = clientY - cy
    const max = rect.width * 0.35
    const len = Math.hypot(dx, dy)
    if (len > max) {
      dx = (dx / len) * max
      dy = (dy / len) * max
    }
    knobEl.style.transform = `translate(${dx}px, ${dy}px)`
    state.x = dx / max
    state.z = dy / max
    state.active = true
  }

  const end = () => {
    state.active = false
    state.x = 0
    state.z = 0
    knobEl.style.transform = 'translate(0, 0)'
  }

  stickEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    stickEl.setPointerCapture(e.pointerId)
    setFromEvent(e.clientX, e.clientY)
  })
  stickEl.addEventListener('pointermove', (e) => {
    if (!state.active) return
    e.stopPropagation()
    setFromEvent(e.clientX, e.clientY)
  })
  stickEl.addEventListener('pointerup', end)
  stickEl.addEventListener('pointercancel', end)
}
