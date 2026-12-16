import { execFile } from 'node:child_process'
import { statfs } from 'node:fs/promises'
import { cpus, totalmem, uptime, homedir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)

function ticks() {
  let total = 0
  let idle = 0
  for (const { times } of cpus()) {
    total += times.user + times.sys + times.nice + times.idle + times.irq
    idle += times.idle
  }
  return { total, idle }
}

export function batteryInfo(output) {
  const level = output.match(/(\d+)%/)
  if (!level || Number(level[1]) > 100) return null
  return { percent: Number(level[1]), plugged: output.includes('AC Power') }
}

export function memoryInfo(output, total) {
  const size = Number(output.match(/page size of (\d+)/)?.[1])
  const active = Number(output.match(/Pages active:\s+(\d+)/)?.[1])
  const wired = Number(output.match(/Pages wired down:\s+(\d+)/)?.[1])
  const compressed = Number(output.match(/Pages occupied by compressor:\s+(\d+)/)?.[1])
  const used = (active + wired + compressed) * size
  return used >= 0 && used <= total ? { used, total } : null
}

async function sample() {
  const before = ticks()
  const [memory, battery, disk] = await Promise.all([
    run('vm_stat', [], { timeout: 2000 }).then(({ stdout }) => memoryInfo(stdout, totalmem())).catch(() => null),
    run('pmset', ['-g', 'batt'], { timeout: 2000 }).then(({ stdout }) => batteryInfo(stdout)).catch(() => null),
    statfs(homedir()).then(({ blocks, bavail, bsize }) =>
      blocks > 0 ? { used: (blocks - bavail) * bsize, total: blocks * bsize } : null
    ).catch(() => null),
    delay(300),
  ])
  const after = ticks()
  const elapsed = after.total - before.total
  const cpu = elapsed > 0 ? Math.round(100 * (1 - (after.idle - before.idle) / elapsed)) : null
  return { cpu, memory, disk, battery, uptime: Math.floor(uptime()) }
}

let reading
let expires = 0
export function readSystem() {
  if (!reading || Date.now() >= expires) {
    expires = Date.now() + 5000
    reading = sample()
  }
  return reading
}
