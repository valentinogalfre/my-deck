import { poll } from './connection.js'
import { character } from './characters.js'
import { startWave } from './wave.js'
import { duration, percentText, remainingTime, zone } from './format.js'

/** @returns {HTMLElement} */
const get = (id) => document.getElementById(id)
function el(tag, className = '', text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `<use href="#${name}"/>`
  return svg
}

const brands = [
  { id: 'claude', name: 'Claude', source: 'Claude Code · Anthropic', whisper: 'sigo acá.' },
  { id: 'codex', name: 'Codex', source: 'Última sesión con cupo de Codex', whisper: 'compilando el silencio' },
  { id: 'grok', name: 'Grok', source: 'Créditos de Grok CLI', whisper: 'no, no aluciné' },
  { id: 'railway', name: 'Railway', source: 'Gasto del ciclo · Railway CLI', whisper: 'Próxima parada, producción.' },
  { id: 'cursor', name: 'Cursor', source: 'Plan y consumo de Cursor', whisper: 'tab.' },
]
const media = matchMedia('(prefers-reduced-motion: reduce)')
const root = document.documentElement
const dialog = document.querySelector('dialog')
const sheet = get('content')
const clock = get('clock')
const focusButton = get('focus')
const dateFormat = new Intl.DateTimeFormat('es-AR', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' })
const timeFormat = new Intl.DateTimeFormat('es-AR', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })

function preference(key, value = undefined) {
  try {
    if (value === undefined) return localStorage.getItem(key)
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    if (value !== undefined) notice('El navegador no permite guardar cambios al recargar.')
  }
}

let state
let pane = ''
let remaining = preference('quota') === 'available'
let focusEnd = Number(preference('focusEnd')) || 0
let held = Number(preference('held')) || 0
let resting = preference('phase') === 'rest'
const toggleFocus = get('toggle-focus')
let muted = preference('motion') === 'paused'
let noticeTimer
let offline = false
const readings = { state: { at: 0, error: '' }, system: { at: 0, error: '' } }
let activeCharacter
let fpsResult = ''

const paused = () => media.matches || muted
startWave(get('wave'))
function setMotion() {
  root.classList.toggle('still', paused())
  get('motion').hidden = media.matches
  const label = muted ? 'Activar animaciones' : 'Pausar animaciones'
  get('motion').title = label
  get('motion').setAttribute('aria-label', label)
  get('motion').replaceChildren(icon(muted ? 'play' : 'pause'))
}
setMotion()
media.addEventListener('change', setMotion)
get('motion').onclick = () => {
  muted = !muted
  preference('motion', muted ? 'paused' : 'on')
  setMotion()
}

function notice(text) {
  clearTimeout(noticeTimer)
  const message = get('notice')
  if (dialog.open) dialog.append(message)
  else document.querySelector('main').append(message)
  message.textContent = text
  noticeTimer = setTimeout(() => { get('notice').textContent = '' }, 4000)
}

function roll(node, text) {
  if (node.textContent === text) return
  node.textContent = text
  if (!paused()) node.animate([
    { transform: 'translateY(25%)', opacity: .25 },
    { transform: 'translateY(0)', opacity: 1 },
  ], { duration: node.parentNode === clock ? 110 : 200, easing: 'cubic-bezier(.2,.9,.3,1)' })
}

function paintTime() {
  const now = new Date()
  const time = timeFormat.format(now)
  if (!clock.childElementCount) {
    for (const digit of time) clock.append(el('span', digit === ':' ? 'colon' : 'digit'))
  }
  const digits = Array.from(clock.children)
  for (const [index, digit] of [...time].entries()) roll(digits[index], digit)
  clock.setAttribute('aria-label', time)
  const date = dateFormat.format(now)
  if (get('date').textContent !== date) get('date').textContent = date
  if (focusEnd && focusEnd <= now.getTime()) {
    notice(resting ? 'Terminó el descanso.' : 'Terminó el bloque. Podés descansar 5 minutos.')
    setTimer(0, 0, !resting)
    if (pane === 'focus') renderPane()
    return
  }
  paintTimer()
}

function setTimer(end, pausedSeconds, rest) {
  focusEnd = end
  held = pausedSeconds
  resting = rest
  preference('focusEnd', end ? String(end) : null)
  preference('held', held ? String(held) : null)
  preference('phase', rest ? 'rest' : null)
  paintTimer()
}

function paintTimer() {
  const seconds = focusEnd ? Math.max(0, Math.ceil((focusEnd - Date.now()) / 1000)) : held || (resting ? 300 : 1500)
  const countdown = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
  const phase = resting ? 'Descanso' : 'Pomodoro'
  const label = (focusEnd ? 'Pausar ' : held ? 'Reanudar ' : 'Iniciar ') + phase
  const value = get('timer-value')
  if (value.textContent !== countdown) value.textContent = countdown
  if (toggleFocus.title !== label) {
    get('phase').textContent = held ? 'En pausa' : phase
    toggleFocus.title = label
    toggleFocus.setAttribute('aria-label', label)
    toggleFocus.replaceChildren(icon(focusEnd ? 'pause' : 'play'))
    focusButton.classList.toggle('active', Boolean(focusEnd))
  }
  if (pane === 'focus' && get('countdown')) get('countdown').textContent = countdown
}

toggleFocus.onclick = () => {
  const now = Date.now()
  if (focusEnd && focusEnd <= now) return paintTime()
  if (focusEnd) setTimer(0, Math.ceil((focusEnd - now) / 1000), resting)
  else setTimer(now + (held || (resting ? 300 : 1500)) * 1000, 0, resting)
}

function meterTitle(label) {
  const title = label.replace('sesión de 5 h', 'Sesión · 5 h')
  return title.charAt(0).toUpperCase() + title.slice(1)
}

function usd(amount) {
  return 'USD ' + amount.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })
}

function updateMeters(container, ai) {
  const meters = ai.meters.slice(0, 2)
  while (container.children.length > meters.length) container.lastElementChild.remove()
  meters.forEach((meter, index) => {
    let row = container.children[index]
    if (!row) {
      row = el('span', 'meter')
      const track = el('span', 'track')
      track.append(el('span', 'fill'))
      row.append(el('span', 'label'), el('strong'), track, el('span', 'reset'))
      container.append(row)
    }
    row.querySelector('.label').textContent = meterTitle(meter.label)
    const value = remaining ? 100 - meter.percent : meter.percent
    row.classList.toggle('limit', meter.percent >= 90)
    roll(row.querySelector('strong'), percentText(meter.percent, remaining))
    row.style.setProperty('--fill', String(value / 100))
    const reset = row.querySelector('.reset')
    if (ai.id === 'railway') {
      const limit = meter.label === 'Alerta' ? ai.soft : ai.hard
      row.querySelector('.label').textContent = meter.label + ' · ' + usd(limit)
      reset.textContent = ai.spent >= limit ? 'Umbral alcanzado' : 'Quedan ' + usd(limit - ai.spent)
    } else reset.textContent = meter.resetsAt ? remainingTime(meter.resetsAt, Date.now()) : meter.reset || ''
  })
}

function buildCard(brand, index) {
  const card = el('button', 'ai loading')
  card.dataset.id = brand.id
  card.style.setProperty('--index', index)
  const head = el('span', 'name')
  const mark = el('img')
  mark.alt = ''
  mark.src = '/brand/' + (brand.id === 'codex' ? 'openai' : brand.id) + '.svg'
  head.append(mark, brand.name)
  const top = el('span', 'top')
  top.append(head, el('span', 'plan'), character(brand.id))
  const footer = el('span', 'foot')
  footer.append(el('i'), el('span', 'activity', 'Leyendo cupo…'), icon('next'))
  card.append(top, el('span', 'meters'), footer)
  card.onclick = () => show(brand.id, card)
  card.disabled = true
  get('ais').append(card)
  return card
}

const cards = brands.slice(0, 4).map(buildCard)

function updateCards() {
  get('used').setAttribute('aria-pressed', String(!remaining))
  get('available').setAttribute('aria-pressed', String(remaining))
  get('available').parentElement.classList.toggle('right', remaining)
  const fourth = state?.ais.find(a => a.id === 'railway' || a.id === 'cursor')
  if (fourth && fourth.id !== cards[3].dataset.id) {
    if (pane === cards[3].dataset.id) {
      pane = ''
      dialog.close()
    }
    cards[3].remove()
    cards[3] = buildCard(brands.find(b => b.id === fourth.id), 3)
  }
  cards.forEach(card => {
    const ai = state?.ais.find(a => a.id === card.dataset.id)
    if (!state && !offline) return
    card.classList.remove('loading')
    card.disabled = !ai
    const railway = ai?.id === 'railway' && Number.isFinite(ai.spent)
    card.querySelector('.plan').textContent = railway ? (ai.alias ? ai.alias + ' · ' : '') + usd(ai.spent) : ai?.alias || ai?.plan || ''
    const meters = card.querySelector('.meters')
    const detail = ai?.detail || ''
    const available = Boolean(ai?.meters.length)
    const activity = detail.match(/(última actividad .+|(?:\d+ )?trabajando)/)?.[0]
    const reason = detail.split(' · ')[0]
    const rejected = reason.includes('(401)') || reason.includes('no fue aceptada')
    let note = reason || 'Reintentando…'
    if (rejected) note = 'Revisá la sesión en la Mac'
    if (reason === 'sin sesión' || reason === 'sin sesiones') note = 'Abrí ' + ai.name + ' en la Mac'
    if (reason.includes('(429)')) note = 'Se reintenta en unos minutos'
    if (ai?.loading) {
      meters.replaceChildren(el('strong', '', 'Consultando…'), el('span', '', 'Gastos de Railway'))
    } else if (available) {
      if (meters.classList.contains('empty')) meters.replaceChildren()
      updateMeters(meters, ai)
    } else {
      meters.replaceChildren(el('strong', '', ai ? (reason.startsWith('sin sesi') ? 'Sin sesión' : 'Cupo no disponible') : 'Sin lectura'), el('span', '', note))
    }
    meters.classList.toggle('empty', !available)
    const full = ai?.meters.some(m => m.percent >= 100)
    const high = ai?.meters.some(m => m.percent >= 90)
    const footer = card.querySelector('.foot')
    let label = full ? 'Límite alcanzado' : high ? 'Cerca del límite' :
      activity?.replace('última actividad ', 'Activo ') || (available ? 'Conectado' : 'Sin medición')
    if (railway && available) {
      label = ai.hard > 0 && ai.spent >= ai.hard ? 'Tope alcanzado' :
        ai.soft > 0 && ai.spent >= ai.soft ? 'Alerta alcanzada' :
        ai.forecast != null ? 'Proyección ' + usd(ai.forecast) : 'Ciclo en curso'
    }
    const secondary = ai?.others?.[0]
    if (secondary) {
      const cost = Number.isFinite(secondary.spent) ? usd(secondary.spent) : secondary.loading ? '…' : 'Sin lectura'
      label = secondary.alias + ' · ' + cost + (secondary.stale ? ' *' : '')
    }
    if (ai?.stale) label = 'Lectura de las ' + timeFormat.format(new Date(ai.measuredAt))
    if (offline) label = state ? 'Última lectura · ' + timeFormat.format(new Date(ai?.measuredAt || state.updatedAt)) : 'Buscando la Mac'
    footer.dataset.tone = offline || ai?.stale ? 'off' : secondary ? 'workspace' :
      high ? 'warn' : available || activity ? 'ok' : 'off'
    footer.querySelector('.activity').textContent = label
  })
}

for (const key of ['used', 'available']) {
  get(key).onclick = () => {
    remaining = key === 'available'
    preference('quota', key)
    updateCards()
  }
}

function facts(hq) {
  const list = el('dl', 'facts')
  for (const [label, value] of [
    ['A cobrar', hq.aCobrar], ['Facturado este mes', hq.facturado], ['Tareas hoy', hq.tareasHoy],
    ['Vencidas', hq.vencidas], ['Cuotas vencidas', hq.cuotas], ['Incidentes abiertos', hq.incidentes], ['Leads nuevos', hq.leads],
  ]) {
    const item = el('div')
    item.append(el('dt', '', label), el('dd', '', String(value ?? '—')))
    list.append(item)
  }
  return list
}

function action(label, callback) {
  const button = el('button', 'action', label)
  button.onclick = callback
  return button
}

function railwayDetail(item) {
  const row = el('section', 'workspace')
  row.append(el('h3', '', item.workspaceName || item.alias))
  if (!Number.isFinite(item.spent)) {
    row.append(el('small', '', item.detail))
    return row
  }
  const line = el('div', 'bill')
  line.append(el('strong', '', usd(item.spent)))
  if (item.forecast != null) line.append(el('span', '', 'Proyección ' + usd(item.forecast)))
  row.append(line)
  if (item.meters.length) {
    const limits = el('div', 'meters')
    updateMeters(limits, item)
    row.append(limits)
  } else row.append(el('small', '', 'Sin alerta ni tope configurados'))
  if (item.cycleEnd) {
    const date = new Date(item.cycleEnd).toLocaleString('es-AR', {
      timeZone: zone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
    row.append(el('small', '', 'Cierre · ' + date))
  }
  if (item.stale) row.append(el('small', '', 'Última lectura válida · ' + timeFormat.format(new Date(item.measuredAt))))
  return row
}

function renderPane() {
  const title = el('h2')
  title.id = 'title'
  sheet.replaceChildren(title)
  if (pane === 'focus') {
    title.textContent = resting ? 'Descanso' : 'Pomodoro'
    if (focusEnd || held) {
      const counter = el('p', 'counter', get('timer-value').textContent)
      counter.id = 'countdown'
      sheet.append(counter, action(focusEnd ? 'Pausar' : 'Reanudar', () => {
        toggleFocus.click()
        renderPane()
      }), action('Terminar bloque', () => {
        setTimer(0, 0, false)
        dialog.close()
      }))
    } else {
      const options = el('div', 'options')
      const start = (minutes, rest) => {
        setTimer(Date.now() + minutes * 60000, 0, rest)
        dialog.close()
      }
      for (const minutes of [15, 25, 50]) options.append(action(minutes + ' min', () => start(minutes, false)))
      sheet.append(el('p', '', 'Elegí un bloque de enfoque.'), options, action('Descansar 5 min', () => start(5, true)))
    }
    return
  }
  if (pane === 'connection') {
    title.textContent = 'Conexión con la Mac'
    for (const [key, label] of [['system', 'Sistema'], ['state', 'Uso y límites']]) {
      const row = el('div', 'detail-row')
      row.id = 'source-' + key
      row.append(el('b', '', label), el('span'), el('small'))
      sheet.append(row)
    }
    const fps = el('p', '', fpsResult || 'Medí el ritmo del navegador durante 3 segundos.')
    sheet.append(fps, action('Medir fluidez', () => {
      dialog.close()
      notice('Midiendo fluidez…')
      let frames = 0
      let start
      function frame(now) {
        if (dialog.open || document.hidden) {
          notice('Medición interrumpida')
          return
        }
        if (start === undefined) start = now
        if (now - start < 3000) {
          frames++
          requestAnimationFrame(frame)
          return
        }
        fpsResult = Math.round(frames * 1000 / (now - start)) + ' fps · ritmo del navegador'
        notice(fpsResult)
      }
      requestAnimationFrame(frame)
    }), action('Volver a consultar', refresh))
    updateStatus()
    return
  }
  if (pane === 'hq') {
    title.textContent = 'Hoy en galfredev HQ'
    const hq = state?.hq
    if (hq?.connected) {
      sheet.append(facts(hq))
    } else {
      sheet.append(el('p', '', hq?.detail || 'Esperando conexión con la Mac.'))
    }
    const link = el('a', 'action', 'Abrir HQ')
    link.href = 'https://hq.galfredev.com'
    link.target = '_blank'
    link.rel = 'noreferrer'
    sheet.append(link)
  } else {
    const ai = state.ais.find(a => a.id === pane)
    const brand = brands.find(b => b.id === pane)
    title.textContent = [brand.name, ai.plan?.replace(/^./, c => c.toUpperCase())].filter(Boolean).join(' · ')
    const heading = el('div', 'detail-head')
    heading.append(title, el('p', '', brand.source))
    if (activeCharacter) {
      const mascot = el('button', 'mascot')
      mascot.setAttribute('aria-label', 'Saludar a ' + brand.name)
      mascot.append(activeCharacter)
      mascot.onclick = () => {
        notice(brand.whisper)
        if (!paused()) mascot.animate([
          { transform: 'scale(1)' },
          { transform: 'translateY(-7px) rotate(-13deg) scale(1.18)' },
          { transform: 'rotate(9deg) scale(.93)' },
          { transform: 'scale(1)' },
        ], { duration: 320, easing: 'ease-out' })
      }
      heading.prepend(mascot)
    }
    sheet.append(heading)
    if (ai.id === 'railway') {
      for (const item of [ai, ...(ai.others || [])]) sheet.append(railwayDetail(item))
      sheet.append(el('small', '', 'La alerta envía un aviso. Si superás el tope de un workspace, Railway detiene sus servicios.'))
    } else {
      for (const m of ai.meters) {
        const row = el('div', 'detail-row')
        row.append(el('b', '', meterTitle(m.label)),
          el('span', '', `${percentText(m.percent, false)} usado · ${percentText(m.percent, true)} disponible`))
        const date = m.resetsAt && new Date(m.resetsAt).toLocaleString('es-AR', {
          timeZone: zone, hourCycle: 'h23', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
        })
        row.append(el('small', '', date ? `Reinicio · ${date}` : m.reset || 'Sin fecha de reinicio'))
        sheet.append(row)
      }
    }
    if (ai.stale) sheet.append(el('p', '', 'Se muestra la última lectura válida. Deck vuelve a consultar automáticamente.'))
    if (ai.id !== 'railway' && ai.detail) sheet.append(el('p', 'activity', ai.detail.includes('(401)') ? `${brand.name} rechazó la consulta de cupo (401). Revisá la sesión en la Mac.` : ai.detail))
    sheet.append(action('Actualizar lectura', refresh))
  }
  if (state) {
    const measuredAt = state.ais.find(ai => ai.id === pane)?.measuredAt || state.updatedAt
    sheet.append(el('small', '', 'Última lectura · ' + timeFormat.format(new Date(measuredAt))))
  }
}

function show(key, trigger) {
  get('notice').textContent = ''
  pane = key
  activeCharacter = trigger.querySelector('.character')
  dialog.dataset.id = key
  renderPane()
  root.classList.add('viewing')
  dialog.showModal()
  if (!paused()) {
    const a = trigger.getBoundingClientRect()
    const b = dialog.getBoundingClientRect()
    const x = a.x + a.width / 2 - b.x - b.width / 2
    const y = a.y + a.height / 2 - b.y - b.height / 2
    dialog.animate([
      { opacity: 0, transform: `translate(${x * .55}px, ${y * .55}px) scale(.68)` },
      { opacity: 1, transform: 'scale(1.015)', offset: .75 },
      { transform: 'scale(1)' },
    ], { duration: 220, easing: 'cubic-bezier(.2,.75,.22,1)' })
  }
}

get('dismiss').onclick = () => dialog.close()
dialog.onclick = e => { if (e.target === dialog) dialog.close() }
dialog.onclose = () => {
  if (dialog.open) return
  root.classList.remove('viewing')
  if (activeCharacter) {
    const home = document.querySelector(`.ai[data-id="${dialog.dataset.id}"] .top`)
    home?.append(activeCharacter)
    if (!paused()) activeCharacter.animate([
      { transform: 'translateY(-50%) scale(.86) rotate(-10deg)' },
      { transform: 'translateY(-50%) scale(1.05) rotate(4deg)' },
      { transform: 'translateY(-50%)' },
    ], { duration: 260, easing: 'ease-out' })
    activeCharacter = null
  }
  pane = ''
}
focusButton.onclick = () => show('focus', focusButton)
get('connection').onclick = () => show('connection', get('connection'))
get('hq').onclick = () => show('hq', get('hq'))

const system = get('system')
const metrics = [
  ['chip', 'CPU'], ['ram', 'Memoria'], ['drive', 'Disco'], ['power', 'Batería'],
].map(([symbol, label]) => {
  const node = el('div', 'metric')
  const ring = el('span', 'ring')
  ring.append(icon(symbol))
  const info = el('div')
  info.append(el('span', '', label), el('strong', '', '—'))
  node.append(ring, info)
  system.append(node)
  return node
})

function updateSystem(data) {
  const size = (bytes, unit) => (bytes / unit).toLocaleString('es-AR', { maximumFractionDigits: 1 })
  const values = [
    [data?.cpu, data?.cpu + '%'],
    ...[data?.memory, data?.disk].map((m, i) => {
      const unit = i ? 1e9 : 2 ** 30
      return m ? [m.used * 100 / m.total, size(m.used, unit) + ' GB', 'de ' + size(m.total, unit) + ' GB'] : []
    }),
    [data?.battery?.percent, data?.battery?.percent + '%', data?.battery?.plugged ? 'Enchufada' : 'En uso'],
  ]
  metrics.forEach((node, i) => {
    const [percent, text, hint] = values[i]
    node.style.setProperty('--value', (percent ?? 0) + '%')
    const value = node.querySelector('strong')
    value.textContent = percent == null ? '—' : text
    if (hint && percent != null) value.append(el('small', '', hint))
    node.title = percent == null ? 'Sin lectura' : text + (hint ? ' ' + hint : '')
  })
  get('uptime').textContent = data ? 'Encendida hace ' + duration(data.uptime) : 'Sin conexión con la Mac'
}

function updateStatus() {
  const { system, state: quotas } = readings
  const bothFailed = system.error && quotas.error
  const partial = system.error || quotas.error
  const connected = system.at || quotas.at
  const status = get('status')
  status.textContent = bothFailed ? 'Reconectando' : !connected ? 'Conectando' :
    partial ? (system.error ? 'Sin métricas' : 'Sin cupos') : 'En línea'
  const link = get('connection')
  link.dataset.online = bothFailed ? 'false' : partial ? 'partial' : connected ? 'true' : ''
  link.title = status.textContent + ' · Ver conexión y fluidez'
  if (pane !== 'connection') return
  for (const [key, reading] of Object.entries(readings)) {
    const row = get('source-' + key)
    row.querySelector('span').textContent = reading.error || (reading.at ? 'En línea' : 'Consultando…')
    row.querySelector('small').textContent = reading.at ? 'Última lectura · ' + timeFormat.format(new Date(reading.at)) : ''
  }
}

const pollSystem = poll('system', 10000, 6000, data => {
  readings.system = { at: Date.now(), error: '' }
  updateSystem(data)
  updateStatus()
}, reason => {
  readings.system.error = reason
  get('uptime').textContent = readings.system.at
    ? 'Última lectura · ' + timeFormat.format(new Date(readings.system.at)) : 'Reconectando…'
  updateStatus()
})

const pollQuotas = poll('state', 30000, 22000, (next, manual) => {
  const changed = state?.updatedAt !== next.updatedAt ||
    JSON.stringify(state?.ais[3]) !== JSON.stringify(next.ais[3])
  readings.state = { at: Date.parse(next.updatedAt), error: '' }
  offline = false
  state = next
  updateStatus()
  updateCards()
  if (changed) {
    const today = get('today')
    const hq = state.hq
    today.hidden = !hq.connected || !Number.isInteger(hq.tareasHoy)
    today.textContent = hq.connected ? String(hq.tareasHoy) : ''
    get('hq').title = hq.connected ? 'HQ · Tareas para hoy · ' + hq.tareasHoy : 'Hoy en galfredev HQ'
    get('hq').setAttribute('aria-label', get('hq').title)
    if (pane === 'hq' || state.ais.some(ai => ai.id === pane)) {
      const focused = document.activeElement?.matches('#content .action')
      renderPane()
      const nextAction = sheet.querySelector('.action')
      if (focused && nextAction instanceof HTMLElement) nextAction.focus()
    }
  }
  if (manual) notice(changed ? 'Lectura actualizada' : 'Ya tenés la última lectura')
}, (reason, manual) => {
  readings.state.error = reason
  offline = true
  updateStatus()
  updateCards()
  if (manual) notice(reason + ' · Reintentando…')
})

async function refresh() {
  const button = get('refresh-data')
  if (button.hasAttribute('aria-busy')) return
  button.setAttribute('aria-busy', 'true')
  try {
    await Promise.all([pollSystem(true), pollQuotas(true)])
  } finally {
    button.removeAttribute('aria-busy')
  }
}

get('refresh-data').onclick = refresh
const full = get('full')
full.hidden = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await root.requestFullscreen()
  } catch { notice('Para usar pantalla completa, agregá Deck al inicio.') }
}
document.addEventListener('fullscreenchange', () => {
  const active = Boolean(document.fullscreenElement)
  full.title = active ? 'Salir de pantalla completa' : 'Pantalla completa'
  full.setAttribute('aria-label', full.title)
  full.replaceChildren(icon(active ? 'collapse' : 'expand'))
})
function sync() {
  paintTime()
  pollSystem()
  pollQuotas()
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() })
window.addEventListener('online', sync)
sync()
setInterval(() => { if (!document.hidden) paintTime() }, 1000)
window.addEventListener('pageshow', event => { if (event.persisted) sync() })
