import {ENV_CONFIG} from 'common/envs/constants'
import {HOUR_MS} from 'common/util/time'
import pgPromise, {IDatabase, ITask} from 'pg-promise'
import {IClient, type IConnectionParameters} from 'pg-promise/typescript/pg-subset'
import {getMonitoringContext} from 'shared/monitoring/context'
import {METRICS_INTERVAL_MS} from 'shared/monitoring/metric-writer'

import {log, metrics} from '../utils'

export type {SupabaseClient} from 'common/supabase/utils'

export const pgp = pgPromise({
  error(err: any, e: pgPromise.IEventContext) {
    // Read more: https://node-postgres.com/apis/pool#error
    log.error(`pgPromise background error: ${err?.detail}`, {
      error: err,
      event: e,
    })
  },
  query() {
    const ctx = getMonitoringContext()
    if (ctx?.endpoint) {
      metrics.inc('pg/query_count', {endpoint: ctx.endpoint})
    } else if (ctx?.job) {
      metrics.inc('pg/query_count', {job: ctx.job})
    } else {
      metrics.inc('pg/query_count')
    }
  },
})

// This loses precision for large numbers (> 2^53). Beware fetching int8 columns with large values.
pgp.pg.types.setTypeParser(20, (value: any) => parseInt(value, 10))
pgp.pg.types.setTypeParser(1700, parseFloat) // Type Id 1700 = NUMERIC

// Type Id 1082 = DATE. A `date` is a calendar day, not an instant, but the default parser turns it
// into a JS `Date` at *local* midnight — which then crosses the wire as the previous day anywhere
// east of UTC ('1997-07-01' leaves a CET server as '1997-06-30T22:00:00.000Z'). Hand back the
// 'YYYY-MM-DD' string the column actually holds, which is also what the generated row types say.
pgp.pg.types.setTypeParser(1082, (value: any) => value)

export type SupabaseTransaction = ITask<object>
export type SupabaseDirectClient = IDatabase<object, IClient> | SupabaseTransaction

export function getInstanceId() {
  return ENV_CONFIG.supabaseInstanceId
}

export function getSupabasePwd() {
  return ENV_CONFIG.supabasePwd
}

const newClient = (
  props: {
    instanceId?: string
    password?: string
  } & IConnectionParameters,
) => {
  const {instanceId, password, ...settings} = props

  // If DATABASE_URL is provided (e.g., for E2E tests), prefer connecting directly to that Postgres instance.
  const databaseUrl = process.env.DATABASE_URL
  if (process.env.DATABASE_URL) {
    console.log('Creating direct Postgres client (DATABASE_URL)')
  } else {
    console.log('Creating Supabase direct client')
  }

  if (!databaseUrl && process.env.NEXT_PUBLIC_ISOLATED_ENV) {
    throw new Error(
      `You are running isolated tests (NEXT_PUBLIC_ISOLATED_ENV=true), so you do not want to call the remote supabase. ${{
        databaseUrl,
      }}`,
    )
  }

  const config: any = databaseUrl
    ? {
        // Use connection string for local/dev Postgres
        connectionString: databaseUrl,
        // Local Postgres typically doesn't need SSL
        ssl: false,
        ...settings,
      }
    : {
        // Default: connect to Supabase's Postgres
        // This host is IPV4 compatible, for the google cloud VM
        host: 'aws-1-us-west-1.pooler.supabase.com',
        port: 6543, // transaction mode
        user: `postgres.${instanceId}`,
        password: password,
        database: 'postgres',
        // pool_mode: 'session', // This line is ignored by pg-promise/node-postgres anyway
        ssl: {rejectUnauthorized: false},
        family: 4, // <- forces IPv4
        ...settings,
      }

  // console.debug(config)

  return pgp(config)
}

const DATABASE_CONNECT_TIMEOUT_MS = 15_000

// Use one connection to avoid WARNING: Creating a duplicate database object for the same connection.
let pgpDirect: IDatabase<object, IClient> | null = null

export function createSupabaseDirectClient(password?: string) {
  if (pgpDirect) return pgpDirect
  const hasDatabaseUrl = !!process.env.DATABASE_URL
  password = getSupabasePwd()
  if (!hasDatabaseUrl && !password) {
    throw new Error("Can't connect to Supabase; no process.env.SUPABASE_DB_PASSWORD.")
  }
  const client = newClient({
    instanceId: getInstanceId(),
    password: password,
    query_timeout: HOUR_MS, // mqp: debugging scheduled job behavior
    max: 20,
    // Without it, a connection the network drops waits for the kernel to give up on the TCP
    // handshake: 127 seconds on Linux. On 2026-12-03 one Cloud Run instance lost its route to the
    // pooler and every request it served hung that long before failing with ETIMEDOUT, holding pool
    // slots the whole time. pg-pool applies the same limit to waiting for a free slot when all 20
    // are busy, so it is set well above any healthy handshake or queue wait rather than tight.
    connectionTimeoutMillis: DATABASE_CONNECT_TIMEOUT_MS,
  })
  const pool = client.$pool
  pool.on('connect', () => metrics.inc('pg/connections_established'))
  pool.on('remove', () => metrics.inc('pg/connections_terminated'))
  pool.on('acquire', () => metrics.inc('pg/connections_acquired'))
  pool.on('release', () => metrics.inc('pg/connections_released'))
  setInterval(() => {
    metrics.set('pg/pool_connections', pool.waitingCount, {state: 'waiting'})
    metrics.set('pg/pool_connections', pool.idleCount, {state: 'idle'})
    metrics.set('pg/pool_connections', pool.expiredCount, {state: 'expired'})
    metrics.set('pg/pool_connections', pool.totalCount, {state: 'total'})
  }, METRICS_INTERVAL_MS)
  return (pgpDirect = client)
}

let rateLimitClient: IDatabase<object, IClient> | null = null

/** The connections of the rate limiter's pool. */
export const RATE_LIMIT_POOL_SIZE = 6

/**
 * The rate limiter's own pool (shared/rate-limit/store.ts): six connections, apart from the twenty
 * above. Every request asks the limiter first, so a flood that keeps these six busy makes the
 * limiter's checks time out, which it survives (it falls back to the count in memory), and cannot
 * take a connection from the handlers. On the same pool, the flood would starve the requests the
 * limiter is there to protect.
 *
 * Six and not three since 2026-12-24: a page load sends a dozen calls at once, a check is a round
 * trip of about 30 ms on production, and on three connections the last checks of a page waited
 * behind three rounds of the others.
 *
 * A query is dropped after `timeoutMs`, and so is the wait for a connection, a new one or a free one.
 *
 * An idle connection is kept for ten minutes, not node-postgres's ten seconds: opening one is a TLS
 * and a login round trip, which alone can take longer than a check may (`STORE_TIMEOUT_MS`), so a
 * pool that closed its connections after every quiet spell would make the first check after each
 * one time out. `warmRateLimitStore` opens them all at boot.
 */
export function createRateLimitClient(timeoutMs: number) {
  if (rateLimitClient) return rateLimitClient
  // As above: with neither there is nothing to connect with, and a pool made anyway would knock on
  // the remote database without a password on every check.
  if (!process.env.DATABASE_URL && !getSupabasePwd()) {
    throw new Error("Can't connect to Supabase; no process.env.SUPABASE_DB_PASSWORD.")
  }
  return (rateLimitClient = newClient({
    instanceId: getInstanceId(),
    password: getSupabasePwd(),
    max: RATE_LIMIT_POOL_SIZE,
    query_timeout: timeoutMs,
    connectionTimeoutMillis: timeoutMs,
    idleTimeoutMillis: 10 * 60 * 1000,
    application_name: 'rate-limit',
  }))
}

// let shortTimeoutPgpClient: IDatabase<object, IClient> | null = null
// export const createShortTimeoutDirectClient = () => {
//   if (shortTimeoutPgpClient) return shortTimeoutPgpClient
//   shortTimeoutPgpClient = newClient({
//     instanceId: getInstanceId(),
//     password: getSupabasePwd(),
//     query_timeout: 1000 * 30,
//     max: 20,
//   })
//   return shortTimeoutPgpClient
// }

// export const SERIAL_MODE = new pgp.txMode.TransactionMode({
//   tiLevel: pgp.txMode.isolationLevel.serializable,
//   readOnly: false,
//   deferrable: false,
// })
