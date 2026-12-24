import {SecretManagerServiceClient} from '@google-cloud/secret-manager'
import {IS_DEV} from 'common/envs/constants'
import {refreshConfig} from 'common/envs/prod'
import {IS_LOCAL} from 'common/hosting/constants'
import {debug} from 'common/logger'
import {zip} from 'lodash'

// List of secrets that are available to backend (api, functions, scripts, etc.)
// Edit them at:
// https://console.cloud.google.com/security/secret-manager?project=compass-130ba
export const secrets = (
  [
    // 'STRIPE_APIKEY',
    // 'STRIPE_WEBHOOKSECRET',
    'SUPABASE_KEY',
    'SUPABASE_JWT_SECRET',
    'SUPABASE_DB_PASSWORD',
    'TEST_CREATE_USER_KEY',
    'GEODB_API_KEY',
    'RESEND_KEY',
    'COMPASS_API_KEY',
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'DISCORD_WEBHOOK_MEMBERS',
    'DISCORD_WEBHOOK_GENERAL',
    'DISCORD_WEBHOOK_HEALTH',
    'DISCORD_WEBHOOK_REPORTS',
    'DISCORD_WEBHOOK_CONTACT',
    'DISCORD_WEBHOOK_SUGGESTIONS',
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'DB_ENC_MASTER_KEY_BASE64',
    'GOOGLE_CLIENT_SECRET',
    'GEMINI_API_KEY',
    'OPENAI_API_KEY',
    // Signs the reply token of Android message notifications (backend/shared/src/push-reply-token.ts).
    // Optional, see OPTIONAL_SECRETS.
    'PUSH_REPLY_TOKEN_SECRET',
    // proxycheck.io, for the lookup of a signup IP under "Private info"
    // (backend/shared/src/moderation/ip-lookup.ts). Optional, see OPTIONAL_SECRETS.
    'PROXYCHECK_API_KEY',
    // Didit, the provider of the photo verification (backend/shared/src/photo-verification/didit.ts):
    // the API key and the id of the "Biometric Authentication" workflow made in its console.
    // Optional, see OPTIONAL_SECRETS.
    'DIDIT_API_KEY',
    'DIDIT_WORKFLOW_ID',
    // The key the web server signs its own calls with while it renders a page, so that the rate
    // limiter counts them in a bucket of their own and not by Vercel's addresses
    // (docs/rate-limiting.md). The same value is `WEB_SERVER_KEY` in Vercel. Optional, see
    // OPTIONAL_SECRETS.
    'WEB_SERVER_KEY',
    // Some typescript voodoo to keep the string literal types while being not readonly.
  ] as const
).concat()

type SecretId = (typeof secrets)[number]

// Secrets whose feature turns itself off when they are missing, so a deployment without them still
// starts, in prod too. Without PUSH_REPLY_TOKEN_SECRET, message notifications have no Reply action
// (docs/push-notifications.md). Without PROXYCHECK_API_KEY, the IP lookup runs on the provider's
// keyless allowance (100 a day per calling address, which Cloud Run shares with strangers). Without
// the two DIDIT ones, photo verification is not offered (docs/photo-verification.md). Without
// WEB_SERVER_KEY, the web server's calls are counted by address like a visitor's.
const OPTIONAL_SECRETS: readonly SecretId[] = [
  'PUSH_REPLY_TOKEN_SECRET',
  'PROXYCHECK_API_KEY',
  'DIDIT_API_KEY',
  'DIDIT_WORKFLOW_ID',
  'WEB_SERVER_KEY',
]

// Fetches all secrets from google cloud.
// For deployed google cloud service, no credential is needed.
// For local and Vercel deployments: requires credentials json object.
export const getSecrets = async (credentials?: any, ...ids: SecretId[]) => {
  if (!ids.length && IS_LOCAL) return {}

  // console.debug('Fetching secrets...')
  let client: SecretManagerServiceClient
  if (credentials) {
    const projectId = credentials['project_id']
    client = new SecretManagerServiceClient({
      credentials,
      projectId,
    })
  } else {
    client = new SecretManagerServiceClient()
  }
  const projectId = await client.getProjectId()

  const secretIds = ids.length > 0 ? ids : secrets

  debug('secretIds', secretIds)

  const fullSecretNames = secretIds.map(
    (secret: string) => `${client.projectPath(projectId)}/secrets/${secret}/versions/latest`,
  )

  const secretValues = await Promise.all(
    fullSecretNames.map(async (name, i) => {
      try {
        const [response] = await client.accessSecretVersion({name})
        return response.payload!.data!.toString()
      } catch (err) {
        // In dev, tolerate secrets that haven't been provisioned yet instead of
        // crashing startup. Prod still fails loudly on a missing secret.
        if (IS_DEV) {
          debug(`Missing secret ${name}, skipping (dev).`)
          return undefined
        }
        if (OPTIONAL_SECRETS.includes(secretIds[i] as SecretId)) {
          debug(`Missing optional secret ${name}, skipping.`)
          return undefined
        }
        throw err
      }
    }),
  )
  const pairs = zip(secretIds, secretValues).filter(([, value]) => value != null) as [
    string,
    string,
  ][]
  return Object.fromEntries(pairs)
}

// Fetches all secrets and loads them into process.env.
// Useful for running random backend code.
export const loadSecretsToEnv = async (credentials?: any) => {
  const allSecrets = await getSecrets(credentials)
  for (const [key, value] of Object.entries(allSecrets)) {
    if (key && value) {
      process.env[key] = value
      // console.debug(key, value)
    }
  }
  refreshConfig()
}
