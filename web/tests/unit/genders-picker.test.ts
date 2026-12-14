/** @jest-environment jsdom */
import {fireEvent, render, screen} from '@testing-library/react'
import {GENDERS_PLURAL} from 'common/choices'
import {createElement} from 'react'
import {GendersPicker} from 'web/components/genders-picker'

// Who a member wants to meet, and the search's gender filter: Women / Men / Non-binary and one
// "Trans too" switch, in place of two more checkboxes behind a link.
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string) => fallback,
}))

const setup = (selected: string[]) => {
  const onChange = jest.fn()
  render(createElement(GendersPicker, {selected, onChange, choices: GENDERS_PLURAL}))
  return onChange
}
const transSwitch = () => screen.queryByRole('switch', {name: 'Trans too'})

describe('GendersPicker', () => {
  it('shows the three options, and no switch until Women or Men is ticked', () => {
    setup([])
    expect(screen.getAllByRole('checkbox').map((c) => c.parentElement?.textContent)).toEqual([
      'Women',
      'Men',
      'Non-binary',
    ])
    expect(transSwitch()).toBeNull()
  })

  it('stores Men alone from one click', () => {
    const onChange = setup([])
    fireEvent.click(screen.getByLabelText('Men'))
    expect(onChange).toHaveBeenCalledWith(['male'])
  })

  it('shows the switch off next to Men, and adds trans men when it is pressed', () => {
    const onChange = setup(['male'])
    expect(transSwitch()?.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(transSwitch()!)
    expect(onChange).toHaveBeenCalledWith(['male', 'trans-man'])
  })

  it('reads a gender stored with its trans counterpart as the switch on', () => {
    const onChange = setup(['female', 'trans-woman'])
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
    expect(transSwitch()?.getAttribute('aria-checked')).toBe('true')
    // Ticking Men while it is on brings trans men with it.
    fireEvent.click(screen.getByLabelText('Men'))
    expect(onChange).toHaveBeenCalledWith(['female', 'trans-woman', 'male', 'trans-man'])
    // Turning it off keeps the genders.
    fireEvent.click(transSwitch()!)
    expect(onChange).toHaveBeenCalledWith(['female'])
  })

  it('empties the list when the last gender is unticked, switch on or not', () => {
    const onChange = setup(['female', 'trans-woman'])
    fireEvent.click(screen.getByLabelText('Women'))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('keeps a choice the switch cannot say as five checkboxes', () => {
    const onChange = setup(['trans-woman'])
    expect(screen.getAllByRole('checkbox')).toHaveLength(5)
    expect(transSwitch()).toBeNull()
    expect((screen.getByLabelText('Women (trans)') as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByLabelText('Men (trans)'))
    expect(onChange).toHaveBeenCalledWith(['trans-woman', 'trans-man'])
  })
})
