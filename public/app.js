const dateEl = document.querySelector('#date')
const clockEl = document.querySelector('#clock')
const lineEl = document.querySelector('#line')
const aisEl = document.querySelector('#ais')
const hqEl = document.querySelector('#hq')

let drawn = ''
const motionOk = !matchMedia('(prefers-reduced-motion: reduce)').matches

const MARK = {
  claude: '/brand/claude.svg',
  codex: '/brand/openai.svg',
  grok: '/brand/grok.svg',
  cursor: '/brand/cursor.svg',
}

const WHISPER = {
  claude: 'sigo acá.',
  codex: 'compilando el silencio',
  grok: 'no, no aluciné',
  cursor: 'tab.',
}

function dateLine(now = new Date()) {
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Argentina/Cordoba',
  }).format(now)
}

function clockLine(now = new Date()) {
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Cordoba',
    hourCycle: 'h23',
  }).format(now)
}

function countUp(el, percent) {
  const target = Math.round(percent)
  if (!motionOk) {
    el.textContent = `${target}%`
    return
  }
  const start = performance.now()
  function frame(now) {
    const t = Math.min(1, (now - start) / 720)
    const eased = 1 - (1 - t) ** 3
    el.textContent = `${Math.round(target * eased)}%`
    if (t < 1) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function sentence(state) {
  const hot = state.ais.find((ai) => ai.tone === 'hot')
  if (hot) {
    const meter = hot.meters.find((item) => item.tone === 'hot') || hot.meters[0]
    return meter ? `${hot.name} · ${meter.label} al ${Math.round(meter.percent)}%.` : `${hot.name} está por llenarse.`
  }
  if (state.hq.incidentes > 0) return 'Hay un sitio caído.'
  if (state.hq.vencidas > 0) return 'Hay tareas vencidas.'
  if (state.hq.cuotas > 0) return 'Hay cuotas vencidas.'
  const working = state.ais.find((ai) => ai.detail && ai.detail.includes('trabajando'))
  if (working) return `${working.name} está trabajando.`
  return 'Los cupos aguantan.'
}

function meterNode(meter) {
  const row = document.createElement('div')
  row.className = `meter ${meter.tone}`
  const top = document.createElement('div')
  top.className = 'meter-top'
  const label = document.createElement('span')
  label.textContent = meter.label
  const value = document.createElement('b')
  if (meter.ghost) value.textContent = '—'
  else countUp(value, meter.percent)
  top.append(label, value)
  const track = document.createElement('div')
  track.className = 'track'
  const fill = document.createElement('span')
  fill.style.setProperty('--p', String(Math.max(0, Math.min(100, meter.percent))))
  track.append(fill)
  row.append(top, track)
  if (meter.reset) {
    const meta = document.createElement('div')
    meta.className = 'meter-meta'
    meta.textContent = meter.reset
    row.append(meta)
  }
  return row
}

function renderAis(ais) {
  aisEl.replaceChildren(
    ...ais.map((ai, index) => {
      const card = document.createElement('article')
      card.className = `ai ${ai.tone}`
      card.dataset.id = ai.id || ''
      card.style.setProperty('--i', String(index))
      const head = document.createElement('header')
      const who = document.createElement('div')
      who.className = 'who'
      const mark = document.createElement('button')
      mark.type = 'button'
      mark.className = 'mark'
      mark.setAttribute('aria-label', ai.name)
      const img = document.createElement('img')
      img.alt = ''
      img.width = 22
      img.height = 22
      img.src = MARK[ai.id] || ''
      mark.append(img)
      if (ai.id === 'grok') {
        const orbit = document.createElement('span')
        orbit.className = 'orbit'
        orbit.append(document.createElement('i'))
        mark.append(orbit)
      }
      const name = document.createElement('p')
      name.className = 'name'
      name.textContent = ai.name
      who.append(mark, name)
      const plan = document.createElement('p')
      plan.className = 'plan'
      plan.textContent = ai.plan || ''
      const whisper = WHISPER[ai.id]
      if (whisper) {
        let timer = 0
        let home = plan.textContent
        mark.addEventListener('click', () => {
          const showing = plan.classList.contains('whispering')
          clearTimeout(timer)
          if (showing) {
            plan.textContent = home
            plan.classList.remove('whispering')
            return
          }
          home = plan.textContent
          plan.textContent = whisper
          plan.classList.add('whispering')
          timer = setTimeout(() => {
            plan.textContent = home
            plan.classList.remove('whispering')
          }, 2400)
        })
      }
      head.append(who, plan)
      card.append(head)
      const meters = ai.meters?.length
        ? ai.meters
        : [{ label: 'cupo', percent: 0, tone: 'quiet', reset: null, ghost: true }]
      const stack = document.createElement('div')
      stack.className = 'meters'
      for (const meter of meters) stack.append(meterNode(meter))
      card.append(stack)
      if (ai.detail) {
        const note = document.createElement('p')
        note.className = 'note'
        note.textContent = (ai.detail || '').replace(
          'sesión activa, el cupo no entró (401)',
          'sesión activa · cupo no disponible',
        )
        card.append(note)
      }
      return card
    }),
  )
}

function fact(label, value, hot = false) {
  const el = document.createElement('div')
  el.className = hot ? 'fact hot' : 'fact'
  const span = document.createElement('span')
  span.textContent = label
  const strong = document.createElement('strong')
  strong.textContent = value == null || value === '' ? '—' : String(value)
  el.append(span, strong)
  return el
}

function renderHq(hq) {
  hqEl.replaceChildren()
  const block = document.createElement('div')
  block.className = 'amount-block'
  const kicker = document.createElement('span')
  kicker.className = 'kicker'
  kicker.textContent = 'A cobrar'
  const amount = document.createElement('p')
  amount.className = 'amount'
  amount.textContent = hq.aCobrar || '—'
  block.append(kicker, amount)
  if (!hq.connected) {
    const note = document.createElement('p')
    note.className = 'note'
    note.textContent = 'HQ sin token'
    block.append(note)
  }
  const facts = document.createElement('div')
  facts.className = 'facts'
  const nodes = [
    fact('Tareas hoy', hq.tareasHoy),
    fact('Vencidas', hq.vencidas, hq.vencidas > 0),
    fact('Cuotas', hq.cuotas, hq.cuotas > 0),
    fact('Caídos', hq.incidentes, hq.incidentes > 0),
    fact('Leads', hq.leads),
    fact('Facturado', hq.facturado),
  ]
  hqEl.append(block, ...nodes)
  if (hq.tarea) {
    const tarea = document.createElement('p')
    tarea.className = 'tarea'
    tarea.textContent = hq.tarea
    hqEl.append(tarea)
  }
  facts.remove()
}

async function tick() {
  dateEl.textContent = dateLine()
  try {
    const res = await fetch('/api/state', { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    const state = await res.json()
    const stamp = JSON.stringify(state.ais) + JSON.stringify(state.hq)
    const nextLine = sentence(state)
    if (lineEl.textContent !== nextLine) {
      lineEl.textContent = nextLine
      if (motionOk) {
        lineEl.classList.remove('in')
        void lineEl.offsetWidth
        lineEl.classList.add('in')
      }
    }
    if (stamp === drawn) return
    drawn = stamp
    renderAis(state.ais)
    renderHq(state.hq)
  } catch {
    lineEl.textContent = 'No llego al agente de esta Mac.'
  }
}

function startField() {
  const canvas = document.querySelector('#field')
  if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const ctx = canvas.getContext('2d')
  const palette = ['231,238,242', '62,224,176', '240,180,41', '224,122,90']
  const dots = Array.from({ length: 36 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.5 + 0.45,
    v: Math.random() * 0.008 + 0.0025,
    a: Math.random() * 0.32 + 0.14,
    color: palette[Math.random() > 0.72 ? Math.ceil(Math.random() * 3) : 0],
  }))
  let w = 0
  let h = 0
  let running = true
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  function frame() {
    if (!running) return
    ctx.clearRect(0, 0, w, h)
    for (const dot of dots) {
      dot.y -= dot.v * 0.0016
      if (dot.y < -0.02) {
        dot.y = 1.02
        dot.x = Math.random()
      }
      ctx.beginPath()
      ctx.fillStyle = `rgba(${dot.color},${dot.a})`
      ctx.arc(dot.x * w, dot.y * h, dot.r, 0, Math.PI * 2)
      ctx.fill()
    }
    requestAnimationFrame(frame)
  }
  size()
  addEventListener('resize', size)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false
      return
    }
    if (!running) {
      running = true
      frame()
    }
  })
  frame()
}

function paintClock() {
  dateEl.textContent = dateLine()
  clockEl.textContent = clockLine()
}

function startFullscreen() {
  const button = document.querySelector('#full')
  if (!button) return
  const installed =
    matchMedia('(display-mode: fullscreen)').matches ||
    matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone
  if (installed) button.hidden = true
  button.addEventListener('click', async () => {
    const root = document.documentElement
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await root.requestFullscreen()
    } catch {
      button.textContent = 'Agregala al inicio'
    }
  })
  document.addEventListener('fullscreenchange', () => {
    button.hidden = Boolean(document.fullscreenElement)
  })
}

paintClock()
setInterval(paintClock, 1000)
startField()
startFullscreen()
tick()
setInterval(tick, 30_000)
