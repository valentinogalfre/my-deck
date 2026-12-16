// Each strand follows the same surface at a different depth. Sample the
// surface once per column and interpolate the threads between its edges.
export function startWave(canvas, paused) {
  const ctx = canvas.getContext('2d')
  const strands = 76
  const steps = 180
  const y = new Float32Array(steps + 1)
  const spread = new Float32Array(steps + 1)
  let width, height, ink, light
  let last = 0
  let elapsed = 0
  let frame
  let inView = true

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const scale = Math.min(devicePixelRatio, 1.5)
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    ctx.scale(scale, scale)
    ink = ctx.createLinearGradient(0, 0, width, 0)
    for (const [x, color] of [
      [0, '#3356bf00'], [.2, '#3356bf45'], [.39, '#4385ff'], [.53, '#94ecff'],
      [.66, '#438fff'], [.79, '#71ddff'], [.91, '#5373fc'], [1, '#98eaff'],
    ]) ink.addColorStop(x, color)
    light = ctx.createRadialGradient(width * .74, height * .62, 0, width * .74, height * .62, width * .34)
    light.addColorStop(0, '#0d58da44')
    light.addColorStop(1, '#0c328600')
    paint()
  }

  function paint() {
    const t = elapsed * .00038
    const dx = width / steps
    const { cos, sin, PI } = Math
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = light
    ctx.fillRect(0, 0, width, height)
    for (let i = 0; i <= steps; i++) {
      const x = i / steps
      y[i] = height * (.61 + .2 * sin(x * 11.7 - .42 * sin(t) - .47) + .075 * sin(x * 18 + t * .64) + .035 * cos(x * 7 - t))
      spread[i] = height * (.25 * cos(x * 10 + .8 * sin(t * .72)) + .067 * sin(x * 21 - t))
    }
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = ink
    ctx.fillStyle = ink
    for (let j = 0; j < strands; j++) {
      const z = j / (strands - 1)
      const offset = cos(z * PI)
      const fold = height * sin(z * PI)
      const crest = .5 + .5 * cos(z * 12 - t * 1.4)
      ctx.globalAlpha = .09 + .16 * crest + .15 * Math.abs(offset) ** 12
      ctx.lineWidth = j % 8 === 0 ? 1.1 : .64
      ctx.beginPath()
      for (let i = 0; i <= steps; i++) {
        const x = i / steps
        const py = y[i] + spread[i] * offset + fold * (.21 * sin(12.2 * x + t * .45 + z * 3) - .11)
        ctx.lineTo(i * dx, py)
        if (j % 3 === 0 && i % 2 === 0) {
          const size = 1 + .9 * cos(i * .08 - t * 3 + z * 6)
          ctx.fillRect(i * dx, py, size, size)
        }
      }
      ctx.stroke()
    }
    for (let i = 0; i < 200; i++) {
      const x = (i * .618034 + t * .005 * (1 + i % 4)) % 1
      const py = .5 + .46 * sin(i * 47.4) + .07 * sin(i + t)
      ctx.globalAlpha = .36 + .34 * cos(i * 13 + t * 2)
      const size = i % 7 === 0 ? 2 : 1
      ctx.fillRect(x * width, py * height, size, size)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }

  function animate(now) {
    if (now - last >= 1000 / 24) {
      elapsed += Math.min(now - last, 80)
      last = now
      paint()
    }
    frame = requestAnimationFrame(animate)
  }

  function sync() {
    cancelAnimationFrame(frame)
    if (!paused() && !document.hidden && inView) frame = requestAnimationFrame(animate)
  }
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    sync()
  }).observe(canvas)
  document.addEventListener('visibilitychange', sync)
  sync()
  return sync
}
