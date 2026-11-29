export type ToolId =
  | 'hammer'
  | 'chainsaw'
  | 'gun'
  | 'flame'
  | 'paint'
  | 'phaser'
  | 'stamp'
  | 'termite'
  | 'washer'

export type ParticleKind = 'flame' | 'smoke' | 'spark' | 'muzzle'

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  kind: ParticleKind
  hue: number
}

/** Everything a tool needs to leave its mark on the world. */
export interface ToolContext {
  /** Persistent decal layer, drawn above the untouched base image. */
  damage: CanvasRenderingContext2D
  width: number
  height: number
  /** User-controlled effect size multiplier. */
  scale: number
  addParticle: (p: Particle) => void
  addTermite: (x: number, y: number) => void
}

export interface Tool {
  id: ToolId
  name: string
  icon: string
  hint: string
  /** Continuous tools keep firing while the pointer is held. */
  continuous: boolean
  /** Minimum milliseconds between applications, so the rate is independent of refresh rate. */
  rate: number
  apply: (c: ToolContext, x: number, y: number, px: number, py: number) => void
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]

/** A dark hole that reads as a puncture through the image. */
function punchHole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rimColor: string,
) {
  ctx.save()
  // soft charred halo
  const halo = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9)
  halo.addColorStop(0, 'rgba(0,0,0,0.85)')
  halo.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(x, y, r * 1.9, 0, Math.PI * 2)
  ctx.fill()
  // ragged dark core
  ctx.fillStyle = '#08080a'
  ctx.beginPath()
  const points = 10
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2
    const rr = r * rand(0.75, 1.1)
    const px = x + Math.cos(a) * rr
    const py = y + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  // rim highlight
  ctx.strokeStyle = rimColor
  ctx.lineWidth = Math.max(1, r * 0.18)
  ctx.stroke()
  ctx.restore()
}

function crackStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  s: number,
) {
  ctx.save()
  ctx.lineCap = 'round'
  const spokes = Math.floor(rand(6, 10))
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + rand(-0.2, 0.2)
    const len = radius * rand(0.5, 1.3)
    const ex = x + Math.cos(a) * len
    const ey = y + Math.sin(a) * len
    // dark crack
    ctx.strokeStyle = 'rgba(10,10,12,0.9)'
    ctx.lineWidth = rand(1.5, 3.5) * s
    ctx.beginPath()
    ctx.moveTo(x, y)
    // jagged midpoint
    const mx = x + Math.cos(a) * len * 0.55 + rand(-6, 6) * s
    const my = y + Math.sin(a) * len * 0.55 + rand(-6, 6) * s
    ctx.lineTo(mx, my)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    // light edge for a shattered-glass glint
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = s
    ctx.stroke()
  }
  // crushed center
  ctx.fillStyle = 'rgba(10,10,12,0.55)'
  ctx.beginPath()
  ctx.arc(x, y, radius * 0.22, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const STAMPS = ['★', '✗', '☠', '❤', '?', '!', '💥', '👎', 'NO', 'OWNED', 'LOL']
const PAINT_HUES = [0, 30, 55, 120, 200, 280, 320]

export const TOOLS: Tool[] = [
  {
    id: 'hammer',
    name: 'Hammer',
    icon: '🔨',
    hint: 'Smash cracks into the image',
    continuous: false,
    rate: 90,
    apply: (c, x, y) => {
      const s = c.scale
      crackStar(c.damage, x, y, rand(28, 46) * s, s)
      for (let i = 0; i < 6; i++) {
        c.addParticle({
          x,
          y,
          vx: rand(-2.5, 2.5) * s,
          vy: rand(-4, -1) * s,
          life: 1,
          maxLife: rand(0.3, 0.6),
          size: rand(1, 3) * s,
          kind: 'spark',
          hue: 45,
        })
      }
    },
  },
  {
    id: 'chainsaw',
    name: 'Chainsaw',
    icon: '🪚',
    hint: 'Drag to tear a ragged gash',
    continuous: true,
    rate: 16,
    apply: (c, x, y, px, py) => {
      const s = c.scale
      const ctx = c.damage
      ctx.save()
      ctx.strokeStyle = '#0a0a0c'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const dx = x - px
      const dy = y - py
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      // jagged torn edge
      ctx.lineWidth = rand(10, 16) * s
      ctx.beginPath()
      ctx.moveTo(px, py)
      const steps = Math.max(1, Math.floor(len / (6 * s)))
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        const jitter = rand(-5, 5) * s
        ctx.lineTo(px + dx * t + nx * jitter, py + dy * t + ny * jitter)
      }
      ctx.stroke()
      ctx.restore()
      // sawdust / sparks
      for (let i = 0; i < 3; i++) {
        c.addParticle({
          x,
          y,
          vx: rand(-3, 3) * s,
          vy: rand(-3, 0) * s,
          life: 1,
          maxLife: rand(0.2, 0.4),
          size: rand(1, 2.5) * s,
          kind: 'spark',
          hue: 40,
        })
      }
    },
  },
  {
    id: 'gun',
    name: 'Machine gun',
    icon: '🔫',
    hint: 'Hold to spray bullet holes',
    continuous: true,
    rate: 45,
    apply: (c, x, y) => {
      const s = c.scale
      const shots = Math.floor(rand(1, 3))
      for (let i = 0; i < shots; i++) {
        const hx = x + rand(-16, 16) * s
        const hy = y + rand(-16, 16) * s
        punchHole(c.damage, hx, hy, rand(4, 8) * s, 'rgba(120,120,130,0.5)')
      }
      c.addParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        life: 1,
        maxLife: 0.08,
        size: rand(10, 16) * s,
        kind: 'muzzle',
        hue: 45,
      })
    },
  },
  {
    id: 'flame',
    name: 'Flamethrower',
    icon: '🔥',
    hint: 'Hold to scorch and burn',
    continuous: true,
    rate: 16,
    apply: (c, x, y) => {
      const s = c.scale
      const ctx = c.damage
      const r = 28 * s
      ctx.save()
      const g = ctx.createRadialGradient(x, y, 2, x, y, r)
      g.addColorStop(0, 'rgba(0,0,0,0.5)')
      g.addColorStop(0.5, 'rgba(35,18,8,0.28)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      for (let i = 0; i < 5; i++) {
        c.addParticle({
          x: x + rand(-10, 10) * s,
          y: y + rand(-10, 10) * s,
          vx: rand(-1, 1) * s,
          vy: rand(-3.5, -1) * s,
          life: 1,
          maxLife: rand(0.4, 0.8),
          size: rand(8, 18) * s,
          kind: 'flame',
          hue: rand(15, 45),
        })
      }
      if (Math.random() < 0.4) {
        c.addParticle({
          x,
          y,
          vx: rand(-0.6, 0.6) * s,
          vy: rand(-1.4, -0.6) * s,
          life: 1,
          maxLife: rand(0.8, 1.4),
          size: rand(14, 26) * s,
          kind: 'smoke',
          hue: 0,
        })
      }
    },
  },
  {
    id: 'paint',
    name: 'Color thrower',
    icon: '🎨',
    hint: 'Drag to splatter paint',
    continuous: true,
    rate: 70,
    apply: (c, x, y) => {
      const s = c.scale
      const ctx = c.damage
      const hue = pick(PAINT_HUES) + rand(-10, 10)
      ctx.save()
      ctx.fillStyle = `hsla(${hue}, 85%, 55%, 0.9)`
      const blobs = Math.floor(rand(2, 5))
      for (let i = 0; i < blobs; i++) {
        const bx = x + rand(-14, 14) * s
        const by = y + rand(-14, 14) * s
        ctx.beginPath()
        ctx.arc(bx, by, rand(4, 12) * s, 0, Math.PI * 2)
        ctx.fill()
      }
      // a few flung droplets
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.arc(x + rand(-28, 28) * s, y + rand(-28, 28) * s, rand(1, 3) * s, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    },
  },
  {
    id: 'phaser',
    name: 'Phaser',
    icon: '⚡',
    hint: 'Vaporize with a laser blast',
    continuous: false,
    rate: 180,
    apply: (c, x, y) => {
      const s = c.scale
      punchHole(c.damage, x, y, rand(14, 22) * s, 'rgba(80,220,255,0.9)')
      const ctx = c.damage
      ctx.save()
      ctx.strokeStyle = 'rgba(120,230,255,0.6)'
      ctx.lineWidth = 2 * s
      ctx.beginPath()
      ctx.arc(x, y, rand(24, 32) * s, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      for (let i = 0; i < 14; i++) {
        const a = rand(0, Math.PI * 2)
        const sp = rand(2, 7) * s
        c.addParticle({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 1,
          maxLife: rand(0.3, 0.7),
          size: rand(1.5, 3.5) * s,
          kind: 'spark',
          hue: 190,
        })
      }
    },
  },
  {
    id: 'stamp',
    name: 'Stamp',
    icon: '🔖',
    hint: 'Slap on a random stamp',
    continuous: false,
    rate: 220,
    apply: (c, x, y) => {
      const ctx = c.damage
      const text = pick(STAMPS)
      const hue = pick(PAINT_HUES)
      const size = rand(30, 60) * c.scale
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand(-0.5, 0.5))
      ctx.globalAlpha = 0.85
      ctx.font = `bold ${size}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 3 * c.scale
      ctx.strokeStyle = `hsl(${hue}, 80%, 30%)`
      ctx.fillStyle = `hsl(${hue}, 85%, 55%)`
      ctx.strokeText(text, 0, 0)
      ctx.fillText(text, 0, 0)
      ctx.restore()
    },
  },
  {
    id: 'termite',
    name: 'Termites',
    icon: '🐜',
    hint: 'Release termites that eat the image',
    continuous: false,
    rate: 250,
    apply: (c, x, y) => {
      const s = c.scale
      const count = Math.floor(rand(4, 8))
      for (let i = 0; i < count; i++) {
        c.addTermite(x + rand(-12, 12) * s, y + rand(-12, 12) * s)
      }
    },
  },
  {
    id: 'washer',
    name: 'Washer',
    icon: '🧽',
    hint: 'Drag to wipe the damage clean',
    continuous: true,
    rate: 16,
    apply: (c, x, y) => {
      const ctx = c.damage
      const r = 30 * c.scale
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, 'rgba(0,0,0,1)')
      g.addColorStop(0.7, 'rgba(0,0,0,1)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    },
  },
]

export const TOOLS_BY_ID: Record<ToolId, Tool> = Object.fromEntries(
  TOOLS.map((t) => [t.id, t]),
) as Record<ToolId, Tool>

/** A CSS cursor that renders the tool's emoji, so the active tool is obvious. */
function makeCursor(icon: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">` +
    `<text x="20" y="31" font-size="30" text-anchor="middle">${icon}</text></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 20 20, crosshair`
}

export const TOOL_CURSORS: Record<ToolId, string> = Object.fromEntries(
  TOOLS.map((t) => [t.id, makeCursor(t.icon)]),
) as Record<ToolId, string>
