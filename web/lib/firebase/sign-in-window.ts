import {type Auth, browserPopupRedirectResolver, type PopupRedirectResolver} from 'firebase/auth'

/**
 * The part of Firebase that opens the Google and Apple sign-in windows on the website, kept out of
 * Firebase's start-up.
 *
 * It loads `apis.google.com/js/api.js` and an iframe. Given to Firebase at start-up, which is what
 * `getAuth()` does, phones and Safari load it at once, on every page, and Firebase says who is signed
 * in only after it has loaded. When Google's script does not answer, it never says it: a member stays
 * on the loading mark (COMPASS-99; reproduced on 2026-12-30 by holding the script back).
 *
 * So `web/lib/firebase/users.ts` starts Firebase without it, and gives it to the calls that open a
 * window. The pages with those buttons load it ahead of the tap (`preloadSignInWindow`): iPhones allow
 * a window only right after a tap, and block one that has to wait for the script first (COMPASS-70).
 */

/** The method of Firebase's own class that loads the script. Not in its public types. */
type LoadableResolver = {_initialize(auth: Auth): Promise<unknown>}

let resolver: PopupRedirectResolver | undefined
let instance: LoadableResolver | undefined

/** The resolver to pass to `signInWithPopup` and `reauthenticateWithPopup`. Browser-only. */
export function signInWindowResolver(): PopupRedirectResolver {
  if (!resolver) {
    // Firebase takes a class, makes one instance of it and keeps it to itself. What was loaded is
    // held by that instance, so the preload has to go through the same one: this class hands it over.
    const Base = browserPopupRedirectResolver as unknown as new () => LoadableResolver
    resolver = class extends Base {
      constructor() {
        super()
        // Whichever comes first, the preload or Firebase, the other uses the same instance.
        if (instance) return instance as this
        // eslint-disable-next-line @typescript-eslint/no-this-alias -- handing it over is the point
        instance = this
      }
    } as unknown as PopupRedirectResolver
  }
  return resolver
}

/**
 * Loads what the sign-in window needs, without waiting for it and without opening anything. A failure
 * is left alone: Firebase forgets it, and tries again at the tap.
 */
export function preloadSignInWindow(auth: Auth) {
  const Resolver = signInWindowResolver() as unknown as new () => LoadableResolver
  // Called through a promise, so that a method missing after a Firebase update is a failure like any
  // other and does not take the page down.
  void Promise.resolve()
    .then(() => new Resolver()._initialize(auth))
    .catch(() => undefined)
}
