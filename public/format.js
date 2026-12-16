export const zone = 'America/Argentina/Cordoba'

export function percentText(percent, remaining) {
  const value = remaining ? 100 - percent : percent
  return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(value) + '%'
}

export function remainingTime(at, now) {
  const minutes = Math.ceil((at - now) / 60000)
  if (minutes <= 0) return 'Esperando lectura'
  if (minutes < 60) return `En ${minutes} min`
  if (minutes < 1440) return `En ${Math.floor(minutes / 60)} h ${minutes % 60} min`
  return `En ${Math.floor(minutes / 1440)} d ${Math.floor(minutes % 1440 / 60)} h`
}

export function duration(seconds) {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
  return `${Math.floor(minutes / 1440)} d ${Math.floor(minutes % 1440 / 60)} h`
}
