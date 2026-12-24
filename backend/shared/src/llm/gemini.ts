import {APIErrors} from 'common/api/utils'
import {debug} from 'common/logger'
import {log} from 'shared/monitoring/log'
import {announceProviderRefusal} from 'shared/rate-limit/quotas'

/**
 * Tried in order; the first that answers wins. A model being retired, rate-limited or briefly
 * unavailable is the common case, not an exceptional one, so a failure falls through to the next
 * rather than failing the request.
 */
const MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  // Google-maintained alias, so the chain still has a live model after the pinned ones are retired.
  'gemini-flash-latest',
]

/**
 * What Gemini answers when it is the account that is refused: 429 for a quota or a credit that has
 * run out, 403 for billing switched off or a key without the right, 402 for payment.
 */
const ACCOUNT_REFUSAL_STATUSES = [402, 403, 429]

/** Default ceiling on prompt size, inherited from the profile extractor that this was factored out of. */
export const DEFAULT_MAX_CONTEXT_LENGTH = 7 * 10 * 30 * 50

/**
 * One JSON-mode Gemini completion, or `null` when the key is not configured.
 *
 * Returning `null` rather than throwing on a missing key is deliberate: the duplicate-option check
 * in `check-option-name` is an *improvement* on a trigram shortlist, not a requirement, and a
 * deployment without `GEMINI_API_KEY` should still be able to add an interest. Callers that genuinely
 * cannot proceed without a model (the profile extractor) turn the `null` into an error themselves.
 */
export async function callGemini(
  prompt: string,
  opts: {maxContextLength?: number; temperature?: number} = {},
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    log('GEMINI_API_KEY not configured')
    return null
  }

  const {maxContextLength = DEFAULT_MAX_CONTEXT_LENGTH, temperature = 0} = opts

  debug(prompt)

  for (const model of MODELS) {
    debug(`Calling Gemini ${model}...`)
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          contents: [{parts: [{text: prompt.slice(0, maxContextLength)}]}],
          generationConfig: {
            temperature,
            topP: 0.95,
            topK: 40,
            responseMimeType: 'application/json',
          },
        }),
      },
    )

    if (!response.ok) {
      const errorText = await response.text()
      log(`Gemini API error with ${model}`, {status: response.status, error: errorText})
      if (model !== MODELS[MODELS.length - 1]) continue
      // Every model refused, the last one for the account and not for the request: the credit is
      // spent, the monthly cap is reached, or the key is turned down. The features that need the
      // model are off until someone acts, and until now only a log line said so. Posted to Discord
      // once an hour at most, before the caller gets its error.
      if (ACCOUNT_REFUSAL_STATUSES.includes(response.status)) {
        await announceProviderRefusal('gemini', response.status, errorText)
      }
      throw APIErrors.internalServerError('Failed to reach the language model')
    }

    const data = await response.json()
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? null
  }
  return null
}
