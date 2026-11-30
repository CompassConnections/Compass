import {initAdmin} from 'shared/init-admin'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'
import {refreshConfig} from 'common/envs/prod'
import {debug} from 'common/logger'
import * as admin from 'firebase-admin'

export const runScript = async (
  main: (services: {pg: SupabaseDirectClient}) => Promise<any> | any,
  logEnv = false,
) => {
  // The env first: against prod the path of the Firebase key comes from `.env`
  // (GOOGLE_APPLICATION_CREDENTIALS), and `initAdmin` skips the init when it is not set yet. Every
  // push to a phone then failed with `app/no-app`, each one caught and logged, so the script went on.
  await initEnvVariables()
  initAdmin()
  if (logEnv) {
    debug('[runScript] Environment variables:')
    for (const k of Object.keys(process.env)) debug(`${k}=${process.env[k]}`)
  }

  debug('[runScript] Creating Supabase client...')
  const pg = createSupabaseDirectClient()

  debug('[runScript] Running script...')
  await main({pg})

  process.exit(0)
}

export async function initEnvVariables() {
  const {config} = await import('dotenv')
  config({path: __dirname + '/../../.env'})
  refreshConfig()
}

/**
 * For a script that sends pushes to phones: stops it before it changes anything when Firebase is not
 * initialised. `sendPushToToken` catches the error of each push, so without this a whole run can
 * pass with no phone reached.
 */
export const assertFirebaseAdmin = () => {
  if (!admin.apps.length) {
    throw new Error(
      'Firebase is not initialised, so no push would reach a phone. Set GOOGLE_APPLICATION_CREDENTIALS in .env to the key of the Firebase project of this ENVIRONMENT.',
    )
  }
  debug(`[runScript] Firebase project: ${admin.app().options.projectId}`)
}
