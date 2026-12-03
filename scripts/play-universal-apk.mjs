#!/usr/bin/env node
/**
 * Downloads the universal APK that Google Play generated from one uploaded app bundle, signed with
 * Play's app signing key, so the APK we publish on GitHub Releases has the same signature as a Play
 * install and can update over it (and the reverse). See docs/apk-distribution.md.
 *
 * Usage (from .github/workflows/cd-android-apk.yml):
 *
 *   PLAY_SERVICE_ACCOUNT_JSON='{...}' node scripts/play-universal-apk.mjs <versionCode> <out.apk>
 *
 * Optional env:
 *   PACKAGE_NAME                 default com.compassconnections.app
 *   WAIT_MINUTES                 how long to keep asking while Play has no APKs for the version
 *                                code yet (default 0). The release push can carry the versionCode
 *                                bump, in which case cd-android.yml is still building and uploading
 *                                the bundle when this starts.
 *   PLAY_APP_SIGNING_CERT_SHA256 pick this signing key when Play returns more than one (hex, colons
 *                                optional). Without it, more than one is an error rather than a guess.
 *
 * API (Android Publisher v3, scope https://www.googleapis.com/auth/androidpublisher):
 *   generatedapks.list      GET  /androidpublisher/v3/applications/{pkg}/generatedApks/{versionCode}
 *   generatedapks.download  GET  /download/androidpublisher/v3/applications/{pkg}/generatedApks/
 *                                {versionCode}/downloads/{downloadId}:download?alt=media
 * The download goes through the media download service (`useMediaDownloadService` in the API's
 * discovery document), hence the `/download` prefix and `alt=media`.
 *
 * No dependencies: Node 22's fetch and crypto sign the service account's JWT themselves, so this
 * runs on a bare runner without `yarn install`. Every failure exits non-zero with what went wrong.
 */
import {createSign} from 'node:crypto'
import {writeFile} from 'node:fs/promises'

const API = 'https://androidpublisher.googleapis.com'
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher'

function fail(message) {
  process.stderr.write(`play-universal-apk: ${message}\n`)
  process.exit(1)
}

const [versionCode, outPath] = process.argv.slice(2)
if (!/^\d+$/.test(versionCode ?? '') || !outPath) {
  fail('usage: play-universal-apk.mjs <versionCode> <out.apk>')
}
const packageName = process.env.PACKAGE_NAME || 'com.compassconnections.app'
const waitMinutes = Number(process.env.WAIT_MINUTES || '0')
const wantedCert = (process.env.PLAY_APP_SIGNING_CERT_SHA256 || '').replace(/:/g, '').toLowerCase()

let account
try {
  account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON || '')
} catch {
  fail('PLAY_SERVICE_ACCOUNT_JSON is missing or is not JSON')
}
if (!account.client_email || !account.private_key) {
  fail('PLAY_SERVICE_ACCOUNT_JSON has no client_email or private_key')
}

const base64url = (input) => Buffer.from(input).toString('base64url')

async function accessToken() {
  const tokenUri = account.token_uri || 'https://oauth2.googleapis.com/token'
  const now = Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({alg: 'RS256', typ: 'JWT'}))
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: SCOPE,
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    }),
  )
  const signature = createSign('RSA-SHA256')
    .update(`${header}.${claims}`)
    .sign(account.private_key)
    .toString('base64url')
  const res = await fetch(tokenUri, {
    method: 'POST',
    headers: {'content-type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || !body.access_token) {
    fail(`token request failed: HTTP ${res.status} ${JSON.stringify(body)}`)
  }
  return body.access_token
}

const listUrl = `${API}/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/generatedApks/${versionCode}`

/** The `generatedApks` entries, or undefined when Play has none for this version code (yet). */
async function listGenerated(token) {
  const res = await fetch(listUrl, {headers: {authorization: `Bearer ${token}`}})
  const text = await res.text()
  // 401/403 will not fix themselves by waiting: the service account lacks a permission.
  if (res.status === 401 || res.status === 403) {
    fail(`list refused: HTTP ${res.status} ${text}`)
  }
  if (!res.ok) {
    process.stderr.write(`play-universal-apk: list: HTTP ${res.status} ${text.slice(0, 500)}\n`)
    return undefined
  }
  const entries = JSON.parse(text).generatedApks ?? []
  return entries.some((e) => e.generatedUniversalApk?.downloadId) ? entries : undefined
}

const token = await accessToken()
const deadline = Date.now() + waitMinutes * 60_000
let entries = await listGenerated(token)
while (!entries && Date.now() < deadline) {
  process.stderr.write(
    `play-universal-apk: no universal APK for ${versionCode} yet, asking again in 60s\n`,
  )
  await new Promise((resolve) => setTimeout(resolve, 60_000))
  entries = await listGenerated(token)
}
if (!entries) {
  fail(
    `Play has no universal APK for ${packageName} versionCode ${versionCode}` +
      (waitMinutes ? ` after ${waitMinutes} minutes` : '') +
      '. Was the bundle uploaded (cd-android.yml)?',
  )
}

const withUniversal = entries.filter((e) => e.generatedUniversalApk?.downloadId)
const normalise = (hash) => (hash || '').replace(/:/g, '').toLowerCase()
let chosen
if (wantedCert) {
  chosen = withUniversal.find((e) => normalise(e.certificateSha256Hash) === wantedCert)
  if (!chosen) {
    fail(
      `no universal APK signed with ${wantedCert}; Play has: ` +
        withUniversal.map((e) => e.certificateSha256Hash).join(', '),
    )
  }
} else if (withUniversal.length === 1) {
  chosen = withUniversal[0]
} else {
  fail(
    'Play returned universal APKs for more than one signing key; set PLAY_APP_SIGNING_CERT_SHA256 ' +
      'to one of: ' +
      withUniversal.map((e) => e.certificateSha256Hash).join(', '),
  )
}

const downloadId = chosen.generatedUniversalApk.downloadId
const downloadUrl =
  `${API}/download/androidpublisher/v3/applications/${encodeURIComponent(packageName)}` +
  `/generatedApks/${versionCode}/downloads/${encodeURIComponent(downloadId)}:download?alt=media`
const res = await fetch(downloadUrl, {headers: {authorization: `Bearer ${token}`}})
if (!res.ok) {
  fail(`download failed: HTTP ${res.status} ${(await res.text()).slice(0, 1000)}`)
}
const bytes = Buffer.from(await res.arrayBuffer())
// An APK is a zip: anything else (an error page, a JSON body) must not be published.
if (bytes.length < 1024 || bytes.readUInt32LE(0) !== 0x04034b50) {
  fail(
    `download is not an APK (${bytes.length} bytes, starts ${bytes.subarray(0, 16).toString('hex')})`,
  )
}
await writeFile(outPath, bytes)
process.stdout.write(
  `Wrote ${outPath}: ${bytes.length} bytes, signed with certificate SHA-256 ${chosen.certificateSha256Hash}\n`,
)
