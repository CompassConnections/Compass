/** @jest-environment jsdom */
import {act, renderHook} from '@testing-library/react'
import {range} from 'lodash'
import {createElement, ReactNode} from 'react'
import {ChoicesProvider, useChoicesContext} from 'web/hooks/use-choices'
import {api} from 'web/lib/api'

jest.mock('web/lib/api', () => ({api: jest.fn()}))
jest.mock('web/lib/locale', () => ({useLocale: () => ({locale: 'en'})}))

const wrapper = ({children}: {children: ReactNode}) =>
  createElement(ChoicesProvider, null, children)
const ids = range(1, 151).map(String)

describe('the names of options already ticked', () => {
  it('are all fetched, past the 100 the API takes as a limit', async () => {
    ;(api as jest.Mock).mockImplementation(async (_, {ids = []}) => ({
      options: ids.map((id: string) => ({id, name: `Option ${id}`})),
      total: 0,
    }))
    const {result} = renderHook(() => useChoicesContext(), {wrapper})
    await act(async () => {})
    await act(() => result.current.tables.interests.hydrate(ids))

    expect(api).toHaveBeenLastCalledWith('search-options', {table: 'interests', locale: 'en', ids})
    expect(result.current.interests['150']).toBe('Option 150')
  })

  it('do not raise an error when they cannot be fetched', async () => {
    const {result} = renderHook(() => useChoicesContext(), {wrapper})
    await act(async () => {})
    ;(api as jest.Mock).mockRejectedValue(new Error('no answer'))
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})
    await act(async () => {
      await expect(result.current.tables.causes.hydrate(['999'])).resolves.toBeUndefined()
    })
    error.mockRestore()
  })
})
