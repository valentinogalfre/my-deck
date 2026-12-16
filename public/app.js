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
let focusEnd = Number(preference('focusEnd'))
let muted = preference('motion') === 'paused'
let noticeTimer
let offline = false
let activeCharacter

const paused = () => media.matches || muted
const syncWave = startWave(get('wave'), paused)
function setMotion() {
  root.classList.toggle('still', paused())
  get('motion').hidden = media.matches
  const label = muted ? 'Activar animaciones' : 'Pausar animaciones'
  get('motion').title = label
  get('motion').setAttribute('aria-label', label)
  get('motion').replaceChildren(icon(muted ? 'play' : 'pause'))
  syncWave()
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
    { transform: 'translateY(25%)', opacity: .25, filter: 'blur(1px)' },
    { transform: 'translateY(0)', opacity: 1, filter: 'blur(0)' },
  ], { duration: node.parentNode === clock ? 140 : 380, easing: 'cubic-bezier(.2,.9,.3,1)' })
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
  const seconds = Math.ceil((focusEnd - Date.now()) / 1000)
  if (focusEnd && seconds <= 0) {
    focusEnd = 0
    preference('focusEnd', null)
    notice('Terminó tu bloque de enfoque.')
    if (pane === 'focus') renderPane()
  }
  const countdown = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
  focusButton.classList.toggle('active', Boolean(focusEnd))
  focusButton.querySelector('span').textContent = focusEnd ? countdown : 'Enfoque'
  if (focusEnd && pane === 'focus') get('countdown').textContent = countdown
}

function meterTitle(label) {
  const title = label.replace('sesión de 5 h', 'Sesión · 5 h')
  return title.charAt(0).toUpperCase() + title.slice(1)
}

function updateMeters(container, meters) {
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
    row.style.setProperty('--fill', value + '%')
    const reset = row.querySelector('.reset')
    reset.textContent = meter.resetsAt ? remainingTime(meter.resetsAt, Date.now()) : meter.reset || ''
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

const cards = brands.map(buildCard)

function updateCards() {
  get('used').setAttribute('aria-pressed', String(!remaining))
  get('available').setAttribute('aria-pressed', String(remaining))
  get('available').parentElement.classList.toggle('right', remaining)
  cards.forEach((card, i) => {
    const ai = state?.ais.find(a => a.id === brands[i].id)
    if (!state && !offline) return
    card.classList.remove('loading')
    card.disabled = !ai
    card.querySelector('.plan').textContent = ai?.plan || ''
    const meters = card.querySelector('.meters')
    const detail = ai?.detail || ''
    const available = Boolean(ai?.meters.length)
    const activity = detail.match(/(última actividad .+|(?:\d+ )?trabajando)/)?.[0]
    const reason = detail.split(' · ')[0]
    const rejected = reason.includes('(401)') || reason.includes('no fue aceptada')
    const note = rejected ? 'Revisá la sesión en la Mac' : reason || 'Reintentá la conexión'
    if (available) {
      if (meters.classList.contains('empty')) meters.replaceChildren()
      updateMeters(meters, ai.meters)
    } else {
      meters.replaceChildren(el('strong', '', ai ? 'Cupo no disponible' : 'Sin conexión'), el('span', '', note))
    }
    meters.classList.toggle('empty', !available)
    const full = ai?.meters.some(m => m.percent >= 100)
    const high = ai?.meters.some(m => m.percent >= 90)
    const footer = card.querySelector('.foot')
    footer.dataset.tone = offline ? 'off' : full || high ? 'warn' : available || activity ? 'ok' : 'off'
    footer.querySelector('.activity').textContent = offline ? 'Sin conexión' : full ? 'Límite alcanzado' :
      high ? 'Cerca del límite' : activity?.replace('última actividad ', 'Activo ') || (available ? 'Conectado' : 'Sin medición')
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
    ['A cobrar', hq.aCobrar], ['Facturado', hq.facturado], ['Tareas hoy', hq.tareasHoy],
    ['Vencidas', hq.vencidas], ['Cuotas vencidas', hq.cuotas], ['Sitios caídos', hq.incidentes], ['Leads', hq.leads],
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

function renderPane() {
  const title = el('h2')
  title.id = 'title'
  sheet.replaceChildren(title)
  if (pane === 'focus') {
    title.textContent = 'Enfoque'
    if (focusEnd) {
      const counter = el('p', 'counter', focusButton.querySelector('span').textContent)
      counter.id = 'countdown'
      sheet.append(counter, action('Terminar bloque', () => {
        focusEnd = 0
        preference('focusEnd', null)
        paintTime()
        dialog.close()
      }))
    } else {
      sheet.append(el('p', '', 'Elegí cuánto tiempo querés dedicarle a esta tarea.'))
      const options = el('div', 'options')
      for (const minutes of [15, 25, 50]) options.append(action(minutes + ' min', () => {
        focusEnd = Date.now() + minutes * 60000
        preference('focusEnd', String(focusEnd))
        dialog.close()
        pane = ''
        paintTime()
      }))
      sheet.append(options)
    }
    return
  }
  if (pane === 'hq') {
    title.textContent = 'Hoy en galfredev HQ'
    const hq = state?.hq
    if (hq?.connected) {
      sheet.append(facts(hq))
      if (hq.tarea) sheet.append(el('p', '', hq.tarea))
    } else {
      const missing = hq?.detail?.startsWith('falta')
      sheet.append(el('p', '', missing ? 'Creá un token en HQ → Ajustes → Integraciones → MCP y guardalo en la Mac en ~/.config/my-deck/hq-token.' : hq?.detail || 'Esperando conexión con la Mac.'))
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
        ], { duration: 540, easing: 'ease-out' })
      }
      heading.prepend(mascot)
    }
    sheet.append(heading)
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
    if (ai.detail) sheet.append(el('p', 'activity', ai.detail.includes('(401)') ? `${brand.name} rechazó la consulta de cupo (401). Revisá la sesión en la Mac.` : ai.detail))
    sheet.append(action('Actualizar lectura', () => refresh(true)))
  }
  if (state) sheet.append(el('small', '', 'Última lectura · ' + timeFormat.format(new Date(state.updatedAt))))
}

function show(key, trigger) {
  get('notice').textContent = ''
  pane = key
  activeCharacter = trigger.querySelector('.character')
  dialog.dataset.id = key
  renderPane()
  dialog.showModal()
  if (!paused()) {
    const a = trigger.getBoundingClientRect()
    const b = dialog.getBoundingClientRect()
    const x = a.x + a.width / 2 - b.x - b.width / 2
    const y = a.y + a.height / 2 - b.y - b.height / 2
    dialog.animate([
      { opacity: 0, transform: `translate(${x * .55}px, ${y * .55}px) scale(.68)`, filter: 'blur(5px)' },
      { opacity: 1, transform: 'scale(1.015)', offset: .75 },
      { transform: 'scale(1)' },
    ], { duration: 410, easing: 'cubic-bezier(.2,.75,.22,1)' })
  }
}

get('dismiss').onclick = () => dialog.close()
dialog.onclick = e => { if (e.target === dialog) dialog.close() }
dialog.onclose = () => {
  if (dialog.open) return
  if (activeCharacter) {
    const home = document.querySelector(`.ai[data-id="${dialog.dataset.id}"] .top`)
    home.append(activeCharacter)
    if (!paused()) activeCharacter.animate([
      { scale: .7, rotate: '-14deg' }, { scale: 1.13, rotate: '5deg' }, { scale: 1, rotate: '0deg' },
    ], { duration: 480, easing: 'ease-out' })
    activeCharacter = null
  }
  pane = ''
}
focusButton.onclick = () => show('focus', focusButton)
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

async function read(path, timeout) {
  const response = await fetch('/api/' + path, { cache: 'no-store', signal: AbortSignal.timeout(timeout) })
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}

let systemBusy = false
async function pollSystem() {
  if (systemBusy || document.hidden) return
  systemBusy = true
  try { updateSystem(await read('system', 6000)) }
  catch { updateSystem(null) }
  finally { systemBusy = false }
}

let busy = false
async function refresh(manual = false) {
  if (busy || document.hidden) return
  busy = true
  const button = get('refresh-data')
  button.setAttribute('aria-busy', 'true')
  if (manual) pollSystem()
  try {
    const next = await read('state', 22000)
    if (!Array.isArray(next.ais) || !next.hq || !Date.parse(next.updatedAt)) throw new Error('Invalid state')
    offline = false
    const changed = state?.updatedAt !== next.updatedAt
    state = next
    get('status').textContent = 'En línea'
    get('status').parentElement.title = 'Última lectura · ' + timeFormat.format(new Date(state.updatedAt))
    if (changed || manual) {
      get('today').hidden = !state.hq.connected
      if (state.hq.connected) {
        get('today').replaceChildren(el('h2', '', 'Hoy en HQ'), facts(state.hq))
        if (state.hq.tarea) get('today').append(el('p', '', state.hq.tarea))
      }
      if (pane && pane !== 'focus') {
        const focused = document.activeElement?.matches('#content .action')
        renderPane()
        const nextAction = sheet.querySelector('.action')
        if (focused && nextAction instanceof HTMLElement) nextAction.focus()
      }
      if (manual) notice(changed ? 'Lectura actualizada' : 'Ya tenés la última lectura')
    }
  } catch {
    offline = true
    get('status').textContent = 'Sin conexión'
    if (manual) notice('No se pudo consultar el agente de la Mac.')
  } finally {
    get('status').parentElement.dataset.online = String(!offline)
    updateCards()
    button.removeAttribute('aria-busy')
    busy = false
  }
}

get('refresh-data').onclick = () => refresh(true)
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
  refresh()
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() })
window.addEventListener('online', sync)
sync()
setInterval(() => { if (!document.hidden) paintTime() }, 1000)
setInterval(pollSystem, 10000)
setInterval(refresh, 30000)
