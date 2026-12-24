import {EnvConfig, PROD_CONFIG} from './prod'

export const DEV_CONFIG: EnvConfig = {
  ...PROD_CONFIG,
  domain: 'dev.compassmeet.com',
  backendDomain: 'api.dev.compassmeet.com',
  supabaseInstanceId: 'zbspxezubpzxmuxciurg',
  dbEncryptionKey: 'MIWD5LuZ6KoRNChcmOn762MKJRHhH4rLUGYse7+GeS4=',
  supabasePwd: 'ZTNlifGKofSKhu8c', // For database write access (dev). A 16-character password with digits and letters.
  supabaseAnonKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpic3B4ZXp1YnB6eG11eGNpdXJnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2ODM0MTMsImV4cCI6MjA3MzI1OTQxM30.ZkM7zlawP8Nke0T3KJrqpOQ4DzqPaXTaJXLC2WU8Y7c',
  googleApplicationCredentials: 'googleApplicationCredentials-dev.json',
  firebaseConfig: {
    apiKey: 'AIzaSyBspL9glBXWbMsjmtt36dgb2yU0YGGhzKo',
    authDomain: 'compass-57c3c.firebaseapp.com',
    projectId: 'compass-57c3c',
    storageBucket: 'compass-57c3c.firebasestorage.app',
    privateBucket: 'compass-57c3c-private',
    messagingSenderId: '297460199314',
    appId: '1:297460199314:web:c45678c54285910e255b4b',
    measurementId: 'G-N6LZ64EMJ2',
    region: 'us-west1',
  },
  adminIds: [
    'ULxLz04VW1V4vbnj5XLwvzCSkYd2', // Martin
    // The test administrator, "Test Admin" (`SHOWCASE_ADMIN` in tests/e2e/utils/showcase-profiles.ts):
    // seeded on the local stack and on dev, so that admin features can be checked in a browser by
    // anyone running the app, next to an ordinary member. This list also serves the local stack and
    // the tests; the production list (prod.ts) does not have it and must not. Kept after Martin's id:
    // tests take `adminIds[0]` as "an administrator".
    'showcase597f5441e7d174b60787',
  ],
}
