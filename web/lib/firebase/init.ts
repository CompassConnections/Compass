import {FIREBASE_CONFIG, IS_FIREBASE_EMULATOR} from 'common/envs/constants'
import {getApp, getApps, initializeApp} from 'firebase/app'
import {connectStorageEmulator, getStorage} from 'firebase/storage'

// Initialize Firebase
export const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG)

// Initialize storage with emulator support
export const storage = getStorage()
export const privateStorage = getStorage(app, 'gs://' + FIREBASE_CONFIG.privateBucket)
// The SDK keeps retrying a failed upload for ten minutes before it says anything, so a bucket that
// does not answer (missing, or refusing the browser's preflight) left the "Get verified" form on
// its spinner with no error. Twenty seconds of retries covers a connection that drops for a
// moment; an upload that is under way is not cut short by it, only the retries after a failure.
privateStorage.maxUploadRetryTime = 20_000

// Connect to storage emulator if in emulator mode
if (IS_FIREBASE_EMULATOR) {
  connectStorageEmulator(storage, '127.0.0.1', 9199)
  connectStorageEmulator(privateStorage, '127.0.0.1', 9199)
}
