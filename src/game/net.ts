import Peer, { type DataConnection } from 'peerjs'

export type NetRole = 'solo' | 'host' | 'guest'

export type PoseMsg = {
  t: 'pose'
  id: 'ali' | 'ella'
  x: number
  z: number
  rot: number
}

export type QuestMsg = {
  t: 'quest'
  crystals: boolean[]
  chapter: number
  lantern: boolean
  doorOpen: boolean
}

export type HelloMsg = { t: 'hello'; who: 'ali' | 'ella' }
export type NetMsg = PoseMsg | QuestMsg | HelloMsg

function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += alphabet[(Math.random() * alphabet.length) | 0]
  return s
}

export class CoopNet {
  role: NetRole = 'solo'
  code = ''
  peer: Peer | null = null
  conn: DataConnection | null = null
  onMessage: ((msg: NetMsg) => void) | null = null
  onStatus: ((s: string) => void) | null = null
  connected = false

  private emitStatus(s: string) {
    this.onStatus?.(s)
  }

  async host(): Promise<string> {
    this.code = roomCode()
    this.role = 'host'
    await this.openPeer(`fc-${this.code}-host`)
    this.peer!.on('connection', (c) => {
      this.conn = c
      this.wire(c)
      this.emitStatus('Ella joined — you are together')
    })
    this.emitStatus(`Room ${this.code} — waiting for Ella…`)
    return this.code
  }

  async join(code: string): Promise<void> {
    this.code = code.trim().toUpperCase()
    this.role = 'guest'
    await this.openPeer(`fc-${this.code}-guest-${Math.random().toString(36).slice(2, 6)}`)
    const c = this.peer!.connect(`fc-${this.code}-host`, { reliable: true })
    this.conn = c
    this.wire(c)
    this.emitStatus('Connecting to Ali…')
  }

  private openPeer(id: string) {
    return new Promise<void>((resolve, reject) => {
      const peer = new Peer(id, { debug: 0 })
      this.peer = peer
      peer.on('open', () => resolve())
      peer.on('error', (err) => {
        this.emitStatus(`Network: ${err.type}`)
        reject(err)
      })
    })
  }

  private wire(c: DataConnection) {
    c.on('open', () => {
      this.connected = true
      if (this.role === 'guest') this.emitStatus('Connected to Ali')
      this.send({ t: 'hello', who: this.role === 'host' ? 'ali' : 'ella' })
    })
    c.on('data', (data) => {
      this.onMessage?.(data as NetMsg)
    })
    c.on('close', () => {
      this.connected = false
      this.emitStatus('Partner disconnected')
    })
  }

  send(msg: NetMsg) {
    if (this.conn?.open) this.conn.send(msg)
  }

  destroy() {
    this.conn?.close()
    this.peer?.destroy()
    this.peer = null
    this.conn = null
    this.role = 'solo'
    this.connected = false
  }
}

export function shareUrl(code: string) {
  const u = new URL(window.location.href)
  u.searchParams.set('room', code)
  return u.toString()
}
