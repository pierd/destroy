import type { Particle } from './tools'

/** Advance a particle. Returns false when it should be removed. */
export function updateParticle(p: Particle, dt: number): boolean {
  const f = dt * 60
  p.x += p.vx * f
  p.y += p.vy * f
  if (p.kind === 'spark') {
    p.vy += 0.35 * f // gravity
  } else if (p.kind === 'flame') {
    p.vy -= 0.05 * f // buoyancy
    p.vx *= 0.96
  } else if (p.kind === 'smoke') {
    p.vx *= 0.98
    p.vy *= 0.99
  }
  p.life -= dt / p.maxLife
  return p.life > 0
}

export function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const a = Math.max(0, Math.min(1, p.life))
  switch (p.kind) {
    case 'flame': {
      ctx.globalCompositeOperation = 'lighter'
      const r = p.size * (0.5 + p.life)
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
      g.addColorStop(0, `hsla(${p.hue + 20}, 100%, 75%, ${a})`)
      g.addColorStop(0.4, `hsla(${p.hue}, 100%, 55%, ${a * 0.8})`)
      g.addColorStop(1, `hsla(${p.hue - 10}, 100%, 45%, 0)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      break
    }
    case 'smoke': {
      const r = p.size * (1.2 - p.life * 0.4)
      ctx.fillStyle = `rgba(60,60,66,${a * 0.35})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'spark': {
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = `hsla(${p.hue}, 100%, 70%, ${a})`
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      break
    }
    case 'muzzle': {
      ctx.globalCompositeOperation = 'lighter'
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size)
      g.addColorStop(0, `hsla(50, 100%, 85%, ${a})`)
      g.addColorStop(1, 'hsla(40, 100%, 50%, 0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      break
    }
  }
}

export interface Termite {
  x: number
  y: number
  angle: number
  speed: number
  life: number
  maxLife: number
  biteTimer: number
  wiggle: number
  scale: number
}

const rand = (min: number, max: number) => min + Math.random() * (max - min)

export function createTermite(x: number, y: number, scale = 1): Termite {
  const maxLife = rand(6, 12)
  return {
    x,
    y,
    angle: rand(0, Math.PI * 2),
    speed: rand(18, 36) * scale,
    life: maxLife,
    maxLife,
    biteTimer: 0,
    wiggle: rand(0, Math.PI * 2),
    scale,
  }
}

/** Move a termite, chewing bites into the damage layer. Returns false when dead. */
export function updateTermite(
  t: Termite,
  dt: number,
  damage: CanvasRenderingContext2D,
  width: number,
  height: number,
): boolean {
  t.wiggle += dt * 12
  t.angle += Math.sin(t.wiggle) * dt * 3 + rand(-0.4, 0.4) * dt * 6
  t.x += Math.cos(t.angle) * t.speed * dt
  t.y += Math.sin(t.angle) * t.speed * dt

  // bounce off edges
  if (t.x < 4) {
    t.x = 4
    t.angle = Math.PI - t.angle
  } else if (t.x > width - 4) {
    t.x = width - 4
    t.angle = Math.PI - t.angle
  }
  if (t.y < 4) {
    t.y = 4
    t.angle = -t.angle
  } else if (t.y > height - 4) {
    t.y = height - 4
    t.angle = -t.angle
  }

  t.biteTimer -= dt
  if (t.biteTimer <= 0) {
    t.biteTimer = rand(0.06, 0.14)
    bite(damage, t.x, t.y, t.scale)
  }

  t.life -= dt
  return t.life > 0
}

function bite(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  const r = rand(3, 6) * scale
  ctx.save()
  ctx.fillStyle = '#0a0a0c'
  ctx.beginPath()
  const points = 7
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2
    const rr = r * rand(0.7, 1.2)
    const px = x + Math.cos(a) * rr
    const py = y + Math.sin(a) * rr
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function drawTermite(ctx: CanvasRenderingContext2D, t: Termite) {
  const fade = Math.min(1, t.life / 1.5)
  ctx.save()
  ctx.globalAlpha = fade
  ctx.translate(t.x, t.y)
  ctx.rotate(t.angle)
  ctx.scale(t.scale, t.scale)
  // body segments
  ctx.fillStyle = '#3a2a1e'
  for (const [ox, r] of [
    [-4, 2.4],
    [-1, 3],
    [3, 2.2],
  ] as const) {
    ctx.beginPath()
    ctx.ellipse(ox, 0, r, r * 0.8, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // legs
  ctx.strokeStyle = '#2a1c12'
  ctx.lineWidth = 0.8
  const legWiggle = Math.sin(t.wiggle * 2) * 1.5
  for (const lx of [-2, 0, 2]) {
    ctx.beginPath()
    ctx.moveTo(lx, -2)
    ctx.lineTo(lx + legWiggle, -4)
    ctx.moveTo(lx, 2)
    ctx.lineTo(lx - legWiggle, 4)
    ctx.stroke()
  }
  ctx.restore()
}
