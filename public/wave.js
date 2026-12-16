// Render the two meshes only when their size changes. The compositor moves
// their textures independently, even on tablets with a slow main thread.
export function startWave(field) {
  const layers = [document.createElement('canvas'), document.createElement('canvas')]
  field.append(...layers)
  const { sin, cos, PI } = Math
  function resize() {
    const width = field.clientWidth
    const height = field.clientHeight
    if (!width || !height) return
    const scale = Math.min(devicePixelRatio, 2)
    layers.forEach((canvas, layer) => {
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext('2d')
      ctx.scale(scale, scale)
      const ink = ctx.createLinearGradient(0, 0, width, 0)
      /** @type {[number, string][]} */
      const colors = [
        [0, '#3356bf00'], [.21, '#415ef055'], [.4, '#4385ff'], [.55, '#94ecff'],
        [.68, '#438fff'], [.79, '#71ddff'], [.91, '#5373fc'], [1, '#98eaff'],
      ]
      for (const [x, color] of colors) ink.addColorStop(x, color)
      ctx.strokeStyle = ink
      ctx.fillStyle = ink
      ctx.globalCompositeOperation = 'lighter'
      const turns = layer ? 12 : 10
      const steps = Math.max(100, Math.ceil(width / 5))
      for (let j = 0; j < 36; j++) {
        const z = j / 35
        const depth = cos(z * PI)
        ctx.globalAlpha = .14 + .16 * Math.abs(depth) ** 8
        ctx.lineWidth = j % 9 === 0 ? 1.1 : .7
        ctx.beginPath()
        for (let i = 0; i <= steps; i++) {
          const x = i / steps
          const center = .54 + .17 * sin(x * turns + layer * .52) + .06 * sin(x * 18)
          const spread = .2 * cos(x * 10 + layer * 2) + .04 * sin(x * 23)
          const y = center + spread * depth + .1 * sin(z * PI) * sin(14 * x + z * 3)
          ctx.lineTo(x * width, y * height)
          if (j % 5 === 0 && i % 3 === 0) ctx.fillRect(x * width, y * height, 1.4, 1.4)
        }
        ctx.stroke()
      }
      for (let i = 1; i <= 95; i++) {
        const x = (i * .618034 + layer * .1) % 1
        const y = .5 + .47 * sin(i * 47.4 + layer)
        ctx.globalAlpha = .32 + .29 * cos(i * 13)
        const size = i % 7 === 0 ? 1.8 : 1
        ctx.fillRect(x * width, y * height, size, size)
      }
    })
  }
  new ResizeObserver(resize).observe(field)
}
