import {APIRequestContext, request, test as base} from '@playwright/test'
import {createSupabaseDirectClient} from 'shared/supabase/init'

export type TestOptions = {
  backendPage: {
    api: APIRequestContext
    db: any
  }
}

export const test = base.extend<TestOptions>({
  backendPage: async ({}, use) => {
    // The API of the stack under test (`.env.test`, loaded by playwright.config.ts), never the
    // production one: a run must not pass or fail on what is deployed, or on the network.
    const apiContext = await request.newContext({
      baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8088',
    })

    const helpers = {
      api: apiContext,
      db: createSupabaseDirectClient(),
    }
    await use(helpers)
    await apiContext.dispose()
  },
})

export {expect} from '@playwright/test'
