import * as Sentry from '@sentry/node'
import {reportApiError} from 'api/helpers/report-error'

jest.mock('@sentry/node', () => ({captureException: jest.fn()}))

const captureException = Sentry.captureException as jest.Mock

const request = (method = 'POST', path = '/update-profile') => ({method, path}) as any
const response = (locals: Record<string, unknown>) => ({locals}) as any

describe('reportApiError', () => {
  beforeEach(() => captureException.mockClear())

  it('sends the error with the endpoint and the member', () => {
    const error = new Error('boom')
    reportApiError(error, request(), response({apiEndpoint: 'update-profile', apiUserId: 'user-1'}))
    expect(captureException).toHaveBeenCalledWith(error, {
      user: {id: 'user-1'},
      tags: {'api.endpoint': 'update-profile', 'api.method': 'POST'},
      extra: {path: '/update-profile'},
    })
  })

  it('sets no user for a request that was not signed in', () => {
    reportApiError(new Error('boom'), request('GET', '/health'), response({apiEndpoint: 'health'}))
    const context = captureException.mock.calls[0][1]
    expect(context).not.toHaveProperty('user')
    expect(context.tags).toEqual({'api.endpoint': 'health', 'api.method': 'GET'})
  })

  it('still reports when the endpoint was never noted', () => {
    reportApiError(new Error('boom'), request(), response({}))
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(captureException.mock.calls[0][1].tags['api.method']).toBe('POST')
  })
})
