import { execFile } from 'node:child_process'
import { open, readFile, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const home = homedir()

function exec(cmd, args, timeout = 5000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, maxBuffer: 2_000_000 }, (err, stdout) => {
      resolve(err ? null : String(stdout || ''))
    })
  })
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return null
  }
}

async function tail(path, bytes = 180_000) {
  const fh = await open(path, 'r')
  try {
    const info = await fh.stat()
    const start = Math.max(0, info.size - bytes)
    const buf = Buffer.alloc(info.size - start)
    await fh.read(buf, 0, buf.length, start)
    return buf.toString('utf8')
  } finally {
    await fh.close()
  }
}

function num(obj, key) {
  const v = obj?.[key]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

function clampPct(n) {
  if (n == null) return null
  return Math.max(0, Math.min(100, n))
}

export function resetLabel(isoOrMs) {
  if (isoOrMs == null) return null
  const t = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs)
  if (!Number.isFinite(t)) return null
  const delta = t - Date.now()
  if (delta <= 0) return null
  const mins = Math.round(delta / 60000)
  if (mins < 60) return `reinicia en ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 36) return `reinicia en ${hours} h`
  const days = Math.round(hours / 24)
  return `reinicia en ${days} d`
}

function tone(percent) {
  if (percent == null) return 'quiet'
  if (percent >= 90) return 'hot'
  if (percent >= 75) return 'warm'
  return 'ok'
}

function asMeters(list) {
  const byLabel = new Map()
  for (const item of list) {
    if (!Number.isFinite(item.percent)) continue
    const label = item.label || 'cupo'
    const prev = byLabel.get(label)
    if (!prev || item.percent > prev.percent) byLabel.set(label, item)
  }
  return [...byLabel.values()].slice(0, 3).map((item) => ({
    label: item.label || 'cupo',
    percent: Math.round(clampPct(item.percent) * 10) / 10,
    reset: item.reset ? resetLabel(item.reset) : null,
    resetsAt: typeof item.reset === 'number' ? item.reset : Date.parse(item.reset) || null,
    tone: tone(item.percent),
  }))
}

function card(partial) {
  const rows = asMeters(partial.meters || [])
  const hottest = rows.reduce((best, row) => (row.percent > (best?.percent ?? -1) ? row : best), null)
  return {
    id: partial.id,
    name: partial.name,
    plan: partial.plan || null,
    detail: partial.detail || null,
    meters: rows,
    tone: partial.tone || hottest?.tone || 'quiet',
  }
}

async function claudeToken() {
  const file = await readJson(join(home, '.claude', '.credentials.json'))
  const fromFile = file?.claudeAiOauth?.accessToken
  if (typeof fromFile === 'string' && fromFile.length > 20) {
    return { token: fromFile, plan: file.claudeAiOauth.subscriptionType || null }
  }
  const raw = await exec('security', ['find-generic-password', '-s', 'Claude Code-credentials', '-w'], 8000)
  if (!raw) return { token: null, plan: null }
  const trimmed = raw.trim()
  try {
    const parsed = JSON.parse(trimmed)
    const oauth = parsed.claudeAiOauth || parsed
    if (typeof oauth.accessToken === 'string') {
      return { token: oauth.accessToken, plan: oauth.subscriptionType || null }
    }
  } catch {
    /* the keychain item is the token itself */
  }
  return { token: trimmed.length > 20 ? trimmed : null, plan: null }
}

export function parseClaudeLimits(body) {
  const limits = []
  if (Array.isArray(body.limits)) {
    for (const item of body.limits) {
      const pct = clampPct(num(item, 'percent'))
      if (pct == null) continue
      const kind = item.kind
      const model = item.scope?.model?.display_name
      const window =
        kind === 'session'
          ? 'sesión de 5 h'
          : kind === 'weekly_scoped'
            ? model
              ? `semana · ${model}`
              : 'semana · modelo'
            : kind === 'weekly_all'
              ? 'semana'
              : 'cupo'
      limits.push({ percent: pct, label: window, reset: item.resets_at || null })
    }
  }
  if (limits.length === 0) {
    for (const [key, window] of [
      ['five_hour', 'sesión de 5 h'],
      ['seven_day', 'semana'],
    ]) {
      const block = body[key]
      if (!block || typeof block !== 'object') continue
      const pct = clampPct(num(block, 'utilization') ?? num(block, 'percent'))
      if (pct == null) continue
      limits.push({ percent: pct, label: window, reset: block.resets_at || null })
    }
  }
  if (limits.length === 0 && body.spend && typeof body.spend === 'object') {
    const pct = clampPct(num(body.spend, 'percent'))
    if (pct != null) limits.push({ percent: pct, label: 'gasto del mes', reset: null })
  }
  return limits
}

async function claudePlanName() {
  const cfg = await readJson(join(home, '.claude.json'))
  return cfg?.oauthAccount?.planDisplayName || null
}

export async function readClaude() {
  const planName = await claudePlanName()
  const { token, plan } = await claudeToken()
  if (!token) {
    return card({
      id: 'claude',
      name: 'Claude',
      plan: planName,
      detail: planName ? 'sin token para medir el cupo' : 'sin sesión',
    })
  }
  try {
    const res = await fetch('https://api.anthropic.com/api/oauth/usage', {
      signal: AbortSignal.timeout(10000),
      headers: {
        authorization: `Bearer ${token}`,
        'anthropic-beta': 'oauth-2025-04-20',
      },
    })
    if (!res.ok) {
      return card({
        id: 'claude',
        name: 'Claude',
        plan: planName || plan,
        detail: res.status === 401 ? 'la sesión no fue aceptada' : `sin medición (${res.status})`,
      })
    }
    const body = await res.json()
    const limits = parseClaudeLimits(body)
    return card({
      id: 'claude',
      name: 'Claude',
      plan: planName || plan,
      meters: limits,
      detail: limits.length ? null : 'la respuesta no trae un cupo',
    })
  } catch {
    return card({ id: 'claude', name: 'Claude', plan: planName, detail: 'no llegué a Anthropic' })
  }
}

function pickGrokEntry(auth) {
  const entries = Object.values(auth || {}).filter((v) => v && typeof v === 'object' && typeof v.key === 'string')
  entries.sort((a, b) => Date.parse(b.expires_at || 0) - Date.parse(a.expires_at || 0))
  return entries.find((e) => !e.expires_at || Date.parse(e.expires_at) > Date.now()) || null
}

export async function readGrok() {
  const auth = await readJson(join(process.env.GROK_HOME || join(home, '.grok'), 'auth.json'))
  const entry = pickGrokEntry(auth)
  if (!entry) return card({ id: 'grok', name: 'Grok', detail: 'sin sesión' })
  try {
    const headers = { authorization: `Bearer ${entry.key}` }
    const [billingRes, settingsRes] = await Promise.all([
      fetch('https://cli-chat-proxy.grok.com/v1/billing?format=credits', { headers, signal: AbortSignal.timeout(10000) }),
      fetch('https://cli-chat-proxy.grok.com/v1/settings', { headers, signal: AbortSignal.timeout(10000) }),
    ])
    if (!billingRes.ok) {
      return card({ id: 'grok', name: 'Grok', detail: `sin medición (${billingRes.status})` })
    }
    const billing = await billingRes.json()
    const settings = settingsRes.ok ? await settingsRes.json() : {}
    const config = billing.config || billing
    const pct = clampPct(
      num(config, 'creditUsagePercent') ?? num(billing, 'usedPercent') ?? num(billing, 'creditUsagePercent'),
    )
    const plan = settings.subscription_tier_display || settings.plan || null
    const reset = config.resetsAt || config.resetAt || billing.resetsAt || billing.periodEnd || null
    return card({
      id: 'grok',
      name: 'Grok',
      plan,
      meters: pct == null ? [] : [{ label: 'créditos incluidos', percent: pct, reset }],
      detail: pct == null ? 'la respuesta no trae un porcentaje' : null,
    })
  } catch {
    return card({ id: 'grok', name: 'Grok', detail: 'no llegué a Grok' })
  }
}

async function newestRollouts(dir, limit = 6) {
  const found = []
  async function walk(current, depth) {
    if (depth > 5) return
    let names = []
    try {
      names = await readdir(current)
    } catch {
      return
    }
    for (const name of names) {
      const path = join(current, name)
      let info
      try {
        info = await stat(path)
      } catch {
        continue
      }
      if (info.isDirectory()) await walk(path, depth + 1)
      else if (name.startsWith('rollout-') && name.endsWith('.jsonl')) found.push({ path, mtime: info.mtimeMs })
    }
  }
  await walk(dir, 0)
  found.sort((a, b) => b.mtime - a.mtime)
  return found.slice(0, limit)
}

export async function readCodex() {
  const root = join(home, '.codex', 'sessions')
  const files = await newestRollouts(root)
  if (files.length === 0) return card({ id: 'codex', name: 'Codex', detail: 'sin sesiones' })
  for (const file of files) {
    let text = ''
    try {
      text = await tail(file.path)
    } catch {
      continue
    }
    const lines = text.split('\n')
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i].includes('"rate_limits"')) continue
      let row
      try {
        row = JSON.parse(lines[i])
      } catch {
        continue
      }
      const rl = row?.payload?.rate_limits
      if (!rl) continue
      const windows = ['primary', 'secondary']
        .map((key) => rl[key])
        .filter(Boolean)
        .map((w) => ({
          percent: clampPct(num(w, 'used_percent')),
          minutes: num(w, 'window_minutes'),
          resetsAt: num(w, 'resets_at') ? num(w, 'resets_at') * 1000 : null,
        }))
        .filter((w) => w.percent != null)
      if (windows.length === 0) continue
      const plan = typeof rl.plan_type === 'string' ? rl.plan_type : null
      const labelFor = (minutes) =>
        minutes === 300 ? 'sesión de 5 h' : minutes === 10080 ? 'semana' : minutes > 0 ? 'ventana' : 'cupo'
      return card({
        id: 'codex',
        name: 'Codex',
        plan,
        meters: windows.map((w) => ({
          label: labelFor(w.minutes),
          percent: w.percent,
          reset: w.resetsAt,
        })),
      })
    }
  }
  return card({ id: 'codex', name: 'Codex', detail: 'las sesiones no traen cupo' })
}

async function cursorSessions() {
  const root = join(home, '.cursor', 'projects')
  let slugs = []
  try {
    slugs = await readdir(root)
  } catch {
    return []
  }
  const sessions = []
  for (const slug of slugs) {
    const dir = join(root, slug, 'agent-transcripts')
    let ids = []
    try {
      ids = await readdir(dir)
    } catch {
      continue
    }
    for (const id of ids) {
      const folder = join(dir, id)
      let info
      try {
        info = await stat(folder)
      } catch {
        continue
      }
      if (!info.isDirectory()) continue
      let files = []
      try {
        files = await readdir(folder)
      } catch {
        continue
      }
      const jsonl = files.find((name) => name.endsWith('.jsonl'))
      if (!jsonl) continue
      const path = join(folder, jsonl)
      let st
      try {
        st = await stat(path)
      } catch {
        continue
      }
      if (Date.now() - st.mtimeMs > 6 * 3600_000) continue
      let role = null
      try {
        const text = await tail(path, 6000)
        const lines = text.split('\n').filter((line) => line.startsWith('{'))
        for (let i = lines.length - 1; i >= 0; i--) {
          try {
            const row = JSON.parse(lines[i])
            role = row.role || row.message?.role || role
            if (row.role || row.message?.role) break
          } catch {
            /* partial tail */
          }
        }
      } catch {
        /* unreadable transcript */
      }
      const fresh = Date.now() - st.mtimeMs < 3 * 60_000
      const busy = fresh && role !== 'assistant'
      sessions.push({ busy, mtime: st.mtimeMs })
    }
  }
  return sessions
}

async function cursorValue(key) {
  const db = join(home, 'Library/Application Support/Cursor/User/globalStorage/state.vscdb')
  const sql = `SELECT value FROM ItemTable WHERE key = 'cursorAuth/${key}';`
  const raw = await exec('sqlite3', [`file:${db}?mode=ro`, sql], 4000)
  return raw ? raw.trim() : null
}

async function readCursorQuota() {
  const token = await cursorValue('accessToken')
  const user = await cursorValue('stripeMembershipAuthId')
  const planRaw = await cursorValue('stripeMembershipType')
  const plan = planRaw ? planRaw.charAt(0).toUpperCase() + planRaw.slice(1) : null
  if (!token || !user) return { plan, meters: [], detail: 'sin sesión' }
  const attempts = [
    {
      url: 'https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage',
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{}',
    },
    {
      url: 'https://cursor.com/api/usage-summary',
      method: 'GET',
      headers: { cookie: `WorkosCursorSessionToken=${user}::${token}` },
    },
  ]
  let lastStatus = 0
  try {
    for (const attempt of attempts) {
      const res = await fetch(attempt.url, {
        signal: AbortSignal.timeout(7500),
        method: attempt.method,
        headers: attempt.headers,
        body: attempt.body,
      })
      lastStatus = res.status
      if (!res.ok) continue
      const body = await res.json()
      const planUsage = body.planUsage || body.individualUsage?.plan || {}
      const reset = body.billingCycleEnd || planUsage.billingCycleEnd || null
      const rows = []
      if (typeof planUsage.autoPercentUsed === 'number') {
        rows.push({ label: 'modelos Cursor', percent: planUsage.autoPercentUsed, reset })
      }
      if (typeof planUsage.apiPercentUsed === 'number' && planUsage.apiPercentUsed > 0) {
        rows.push({ label: 'otros modelos', percent: planUsage.apiPercentUsed, reset })
      }
      const limit = Number(planUsage.limit)
      const spent = Number(planUsage.totalSpend)
      if (rows.length === 0 && limit > 0 && Number.isFinite(spent)) {
        rows.push({ label: 'gasto del ciclo', percent: (spent / limit) * 100, reset })
      }
      if (rows.length) return { plan, meters: rows, detail: null }
    }
    return { plan, meters: [], detail: `sesión activa, el cupo no entró (${lastStatus})` }
  } catch {
    return { plan, meters: [], detail: 'no llegué a Cursor' }
  }
}

export async function readCursor() {
  const [sessions, quota] = await Promise.all([cursorSessions(), readCursorQuota()])
  const busy = sessions.filter((s) => s.busy)
  const activity = busy.length > 0 ? `${busy.length} trabajando` : null
  if (quota.meters.length > 0) {
    return card({
      id: 'cursor',
      name: 'Cursor',
      plan: quota.plan,
      meters: quota.meters,
      detail: activity,
    })
  }
  const latest = Math.max(...sessions.map((s) => s.mtime))
  return card({
    id: 'cursor',
    name: 'Cursor',
    plan: quota.plan,
    detail: [quota.detail, activity || (latest > 0 ? `última actividad ${ago(latest)}` : null)].filter(Boolean).join(' · '),
    tone: busy.length > 0 ? 'warm' : 'quiet',
  })
}

function ago(ms) {
  if (!ms) return null
  const mins = Math.round((Date.now() - ms) / 60000)
  if (mins < 2) return 'ahora'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 36) return `hace ${hours} h`
  return `hace ${Math.round(hours / 24)} d`
}

const SKIP_DIRS = new Set(['compaction', 'agent-tools', 'terminals', 'assets', 'node_modules'])

async function recentJsonl(root, depth) {
  const found = []
  async function walk(current, level) {
    if (level > depth) return
    let names = []
    try {
      names = await readdir(current)
    } catch {
      return
    }
    for (const name of names) {
      if (SKIP_DIRS.has(name)) continue
      const path = join(current, name)
      let info
      try {
        info = await stat(path)
      } catch {
        continue
      }
      if (info.isDirectory()) {
        await walk(path, level + 1)
        continue
      }
      if (!name.endsWith('.jsonl')) continue
      if (Date.now() - info.mtimeMs > 6 * 3600_000) continue
      found.push({ path, mtime: info.mtimeMs })
    }
  }
  await walk(root, 0)
  found.sort((a, b) => b.mtime - a.mtime)
  return found.slice(0, 6)
}

async function lastRole(path) {
  try {
    const text = await tail(path, 12_000)
    const lines = text.split('\n').filter((line) => line.startsWith('{'))
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const row = JSON.parse(lines[i])
        const role = row.role || row.message?.role
        if (role) return role
      } catch {
        /* partial tail */
      }
    }
  } catch {
    /* unreadable */
  }
  return null
}

async function activityLine(files) {
  if (!files.length) return null
  const fresh = files.filter((file) => Date.now() - file.mtime < 3 * 60_000)
  let busy = 0
  for (const file of fresh) {
    const role = await lastRole(file.path)
    if (role && role !== 'assistant') busy += 1
  }
  if (busy === 1) return 'trabajando'
  if (busy > 1) return `${busy} trabajando`
  return `última actividad ${ago(files[0].mtime)}`
}

function withActivity(entry, activity) {
  if (!activity) return entry
  if (!entry.detail) return { ...entry, detail: activity }
  return { ...entry, detail: `${entry.detail} · ${activity}` }
}

async function hqToken() {
  if (process.env.HQ_TOKEN) return process.env.HQ_TOKEN.trim()
  const file = await readFile(join(home, '.config', 'my-deck', 'hq-token'), 'utf8').catch(() => null)
  if (file && file.trim()) return file.trim()
  return null
}

function moneyText(value) {
  if (!value) return null
  if (typeof value === 'string') return value
  if (typeof value.texto === 'string') return value.texto
  if (value.ARS?.texto) return value.ARS.texto
  if (value.total?.texto) return value.total.texto
  const totals = value.total || value
  const parts = []
  for (const amount of Object.values(totals)) {
    if (!amount || typeof amount !== 'object') continue
    if (typeof amount.texto === 'string') parts.push(amount.texto)
  }
  return parts[0] || null
}

export async function readHq() {
  const token = await hqToken()
  const empty = {
    connected: false,
    detail: 'falta el token en ~/.config/my-deck/hq-token',
    aCobrar: null,
    facturado: null,
    tareasHoy: null,
    vencidas: null,
    cuotas: null,
    incidentes: null,
    leads: null,
    tarea: null,
  }
  if (!token) return empty
  try {
    const res = await fetch('https://hq.galfredev.com/api/mcp', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'hq_hoy', arguments: {} },
      }),
    })
    if (!res.ok) {
      return { ...empty, detail: res.status === 401 ? 'el token de HQ no entra' : `HQ respondió ${res.status}` }
    }
    const payload = await res.json()
    const text = payload?.result?.content?.find((c) => c.type === 'text')?.text
    const data = text ? JSON.parse(text) : payload?.result
    if (!data || payload?.result?.isError) {
      return { ...empty, detail: 'HQ no devolvió el día' }
    }
    const lista = data.tareas?.lista
    const first = Array.isArray(lista) ? lista[0] : null
    return {
      connected: true,
      detail: null,
      aCobrar: moneyText(data.cobros?.total),
      facturado: moneyText(data.facturado_mes),
      tareasHoy: data.tareas?.hoy ?? null,
      vencidas: data.tareas?.vencidas ?? null,
      cuotas: data.cobros?.cuotas_vencidas ?? null,
      incidentes: data.incidentes_abiertos ?? null,
      leads: data.leads?.nuevos ?? null,
      tarea: first?.titulo || first?.title || null,
    }
  } catch {
    return { ...empty, detail: 'no llegué a HQ' }
  }
}

export async function collect() {
  const [claude, codex, grok, cursor, hq, claudeFiles, grokFiles, codexFiles] = await Promise.all([
    readClaude(),
    readCodex(),
    readGrok(),
    readCursor(),
    readHq(),
    recentJsonl(join(home, '.claude', 'projects'), 2),
    recentJsonl(join(home, '.grok', 'agent-host-daemon', 'projects'), 4),
    recentJsonl(join(home, '.codex', 'sessions'), 5),
  ])
  const [claudeAct, grokAct, codexAct] = await Promise.all([
    activityLine(claudeFiles),
    activityLine(grokFiles),
    activityLine(codexFiles),
  ])
  return {
    updatedAt: new Date().toISOString(),
    ais: [
      withActivity(claude, claudeAct),
      withActivity(codex, codexAct),
      withActivity(grok, grokAct),
      cursor,
    ],
    hq,
  }
}
