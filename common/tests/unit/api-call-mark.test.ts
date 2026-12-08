import {APIError, getApiCall, markApiCall} from 'common/api/utils'

describe('markApiCall', () => {
  const call = {endpoint: 'get-profiles', method: 'GET'}

  it('returns the same error, with the call readable through getApiCall', () => {
    const error = new APIError(429, 'Too Many Requests: rate limit exceeded.')
    expect(markApiCall(error, call)).toBe(error)
    expect(getApiCall(error)).toEqual(call)
  })

  it('marks an error that is not an APIError, such as a failed fetch', () => {
    const error = new TypeError('Failed to fetch')
    markApiCall(error, call)
    expect(getApiCall(error)).toEqual(call)
  })

  it('leaves the message, the JSON form and the enumerable keys as they were', () => {
    const error = new APIError(404, 'User not found')
    const json = JSON.stringify(error)
    const keys = Object.keys(error)
    markApiCall(error, call)
    expect(error.message).toBe('User not found')
    expect(JSON.stringify(error)).toBe(json)
    expect(Object.keys(error)).toEqual(keys)
  })

  it('lets a later call replace the mark', () => {
    const error = new Error('x')
    markApiCall(error, call)
    markApiCall(error, {endpoint: 'me', method: 'POST'})
    expect(getApiCall(error)).toEqual({endpoint: 'me', method: 'POST'})
  })

  it.each([[undefined], [null], ['Failed to fetch'], [42]])(
    'passes %p through untouched',
    (thrown) => {
      expect(markApiCall(thrown, call)).toBe(thrown)
      expect(getApiCall(thrown)).toBeUndefined()
    },
  )

  it('passes a frozen error through without throwing', () => {
    const error = Object.freeze(new Error('frozen'))
    expect(() => markApiCall(error, call)).not.toThrow()
    expect(getApiCall(error)).toBeUndefined()
  })
})

describe('getApiCall', () => {
  it('is undefined for an error nobody marked', () => {
    expect(getApiCall(new Error('x'))).toBeUndefined()
  })

  it('ignores an apiCall property of another shape', () => {
    expect(getApiCall({apiCall: 'get-profiles'})).toBeUndefined()
    expect(getApiCall({apiCall: {endpoint: 'get-profiles'}})).toBeUndefined()
  })
})
