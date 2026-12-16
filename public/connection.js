function validAssistant(ai) {
  if (ai?.id === 'railway' && Array.isArray(ai.meters) && ai.meters.length) {
    if (!Number.isFinite(ai.spent) || ai.spent < 0 || (ai.forecast != null && !Number.isFinite(ai.forecast))) return false
    if (!ai.meters.every(m => {
      const limit = m?.label === 'Alerta' ? ai.soft : m?.label === 'Tope' ? ai.hard : null
      return Number.isFinite(limit) && limit > 0
    })) return false
  }
  return typeof ai?.id === 'string' && typeof ai.name === 'string' &&
    (ai.plan == null || typeof ai.plan === 'string') &&
    (ai.detail == null || typeof ai.detail === 'string') &&
    Array.isArray(ai.meters) && ai.meters.every(m =>
      typeof m?.label === 'string' && Number.isFinite(m.percent) && m.percent >= 0 && m.percent <= 100
    )
}

// Older Android WebViews expose AbortController but not AbortSignal.timeout().
export async function read(path, timeout) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch('/api/' + path, { cache: 'no-store', signal: controller.signal })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const data = await response.json()
    if (path === 'state') {
      if (!Array.isArray(data?.ais) || !data.hq || !Date.parse(data.updatedAt) ||
        !data.ais.every(validAssistant) ||
        data.ais.length !== 4 || !data.ais.some(ai => ai.id === 'railway' || ai.id === 'cursor') ||
        !['claude', 'codex', 'grok'].every(id => data.ais.some(ai => ai.id === id))) throw new Error('Respuesta inválida')
    } else if (!Number.isFinite(data?.uptime)) throw new Error('Respuesta inválida')
    return data
  } finally {
    clearTimeout(timer)
  }
}

export function poll(path, interval, timeout, onData, onError) {
  let timer
  let busy = false
  let failures = 0
  return async function refresh(manual = false) {
    if (busy || document.hidden) return
    clearTimeout(timer)
    busy = true
    try {
      let data
      try {
        data = await read(path, timeout)
      } catch (error) {
        failures++
        const reason = error.name === 'AbortError' ? 'Tiempo de espera agotado'
          : error instanceof TypeError ? 'Sin respuesta de la Mac' : error.message
        onError(reason, manual)
        return
      }
      failures = 0
      onData(data, manual)
    } finally {
      busy = false
      const delay = failures ? Math.min(interval, 15000, 1000 * 2 ** Math.min(failures, 4)) : interval
      timer = setTimeout(refresh, delay)
    }
  }
}
