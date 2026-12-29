/** @jest-environment jsdom */
import {act, renderHook} from '@testing-library/react'
import {type ChangeEvent, type FocusEvent} from 'react'
import {TYPED_TEXT_DELAY_MS, useTypedText} from 'web/hooks/use-typed-text'

type Props = Parameters<typeof useTypedText<HTMLTextAreaElement>>[0]

// The field: `onChange` reads `e.target.value` when it is called, as the form's handlers do.
const field = document.createElement('textarea')
type Typed = ReturnType<typeof useTypedText<HTMLTextAreaElement>>
const type = (result: {current: Typed}, text: string) =>
  act(() => {
    field.value = text
    result.current.onChange({target: field} as ChangeEvent<HTMLTextAreaElement>)
  })

/** A form that keeps the text, as the profile form does. */
const renderInForm = (initial: string | null = '') => {
  const told: string[] = []
  let props: Props = {value: initial}
  let gone = false
  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    told.push(e.target.value)
    props = {...props, value: e.target.value}
    if (!gone) hook.rerender(props)
  }
  props = {...props, onChange}
  const hook = renderHook((p: Props) => useTypedText<HTMLTextAreaElement>(p), {initialProps: props})
  const unmount = () => {
    gone = true
    hook.unmount()
  }
  return {...hook, unmount, told, set: (value: string) => hook.rerender({...props, value})}
}

describe('useTypedText', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('shows each letter at once and tells the form once, after the last', () => {
    const {result, told} = renderInForm()
    type(result, 'a')
    type(result, 'ab')
    type(result, 'abc')
    expect(result.current.value).toBe('abc')
    expect(told).toEqual([])
    act(() => void jest.advanceTimersByTime(TYPED_TEXT_DELAY_MS))
    expect(told).toEqual(['abc'])
    expect(result.current.value).toBe('abc')
  })

  it('tells the form when the field loses focus, before the delay, and once', () => {
    const {result, told} = renderInForm()
    type(result, 'why')
    act(() => result.current.onBlur({} as FocusEvent<HTMLTextAreaElement>))
    expect(told).toEqual(['why'])
    act(() => void jest.advanceTimersByTime(TYPED_TEXT_DELAY_MS))
    expect(told).toEqual(['why'])
  })

  it("calls the field's own onBlur", () => {
    const onBlur = jest.fn()
    const {result} = renderHook(() => useTypedText<HTMLTextAreaElement>({value: '', onBlur}))
    act(() => result.current.onBlur({} as FocusEvent<HTMLTextAreaElement>))
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('tells the form when the field goes away', () => {
    const {result, told, unmount} = renderInForm()
    type(result, 'left')
    unmount()
    expect(told).toEqual(['left'])
  })

  it('shows a value set from outside', () => {
    const {result, set} = renderInForm(null)
    expect(result.current.value).toBe('')
    act(() => set('restored'))
    expect(result.current.value).toBe('restored')
  })

  it('keeps what is being typed over a value set from outside', () => {
    const {result, set, told} = renderInForm('old')
    type(result, 'old and new')
    act(() => set('from outside'))
    expect(result.current.value).toBe('old and new')
    act(() => void jest.advanceTimersByTime(TYPED_TEXT_DELAY_MS))
    expect(told).toEqual(['old and new'])
    expect(result.current.value).toBe('old and new')
  })
})
