import {Request, Response} from 'express'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient, SupabaseDirectClient} from 'shared/supabase/init'

/**
 * Cloud Run's liveness probe (`liveness_probe` in main.tf). A failing instance is restarted.
 *
 * It asks the database for `select 1` because that is the failure that needs a restart: on
 * 2026-12-03 one instance lost its route to the Supabase pooler for hours while the others were fine,
 * and with only a TCP startup probe nothing replaced it — every request it took hung and failed. The
 * public `health` endpoint deliberately stays database-free; it says the process is up, this says the
 * instance can do its job.
 *
 * A database that is down for everyone fails every instance's probe too, and Cloud Run restarts them
 * all. That costs nothing they could have served, and the probe's failure threshold keeps a short
 * blip from restarting anything.
 */
export const LIVENESS_QUERY_TIMEOUT_MS = 5_000

export async function checkDatabaseLiveness(
  pg: SupabaseDirectClient = createSupabaseDirectClient(),
  timeoutMs = LIVENESS_QUERY_TIMEOUT_MS,
) {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`database did not answer within ${timeoutMs} ms`)),
      timeoutMs,
    )
  })
  try {
    await Promise.race([pg.one('select 1'), timeout])
  } finally {
    clearTimeout(timer)
  }
}

export async function livenessProbe(_req: Request, res: Response) {
  try {
    await checkDatabaseLiveness()
    res.status(200).json({status: 'ok'})
  } catch (e) {
    log.error('Liveness probe failed: database unreachable from this instance', {
      error: String(e),
    })
    res.status(503).json({status: 'unavailable'})
  }
}
