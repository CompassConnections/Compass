/** @jest-environment jsdom */
import {fireEvent, render, screen} from '@testing-library/react'
import {GENDERS_PLURAL} from 'common/choices'
import {createElement} from 'react'
import {GendersPicker} from 'web/components/genders-picker'

// Who a member wants to meet, and the search's gender filter: Women / Men / Non-binary and one
// "Trans too" switch, in place of two more checkboxes behind a link.
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string, vars?: Record<string, string>) =>
    fallback.replace(/\{(\w+)\}/g, (match, name) => vars?.[name] ?? match),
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

  // Proposal 82 of /vote: someone open to trans men and not to cis men had no way to say it.
  describe('cis and trans separately', () => {
    const labels = () => screen.getAllByRole('checkbox').map((c) => c.parentElement?.textContent)
    const separately = () => screen.getByRole('button', {name: 'Cis and trans separately'})
    const fewer = () => screen.queryByRole('button', {name: 'Fewer options'})
    const checked = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).checked

    it('keeps cis as what one click on a gender stores, with the link in sight', () => {
      const onChange = setup([])
      expect(separately()).toBeTruthy()
      fireEvent.click(screen.getByLabelText('Women'))
      expect(onChange).toHaveBeenCalledWith(['female'])
    })

    it('opens the five options, the bases named cis, without changing what is chosen', () => {
      const onChange = setup(['male'])
      fireEvent.click(separately())
      expect(onChange).not.toHaveBeenCalled()
      expect(labels()).toEqual([
        'Women (cis)',
        'Women (trans)',
        'Men (cis)',
        'Men (trans)',
        'Non-binary',
      ])
      expect(checked('Men (cis)')).toBe(true)
      expect(checked('Men (trans)')).toBe(false)
      expect(transSwitch()).toBeNull()
    })

    it('lets trans men be chosen without cis men', () => {
      const onChange = setup([])
      fireEvent.click(separately())
      fireEvent.click(screen.getByLabelText('Men (trans)'))
      expect(onChange).toHaveBeenCalledWith(['trans-man'])
    })

    it('goes back to the three options only while the switch can say the list', () => {
      setup(['male', 'trans-man'])
      fireEvent.click(separately())
      fireEvent.click(fewer()!)
      expect(labels()).toEqual(['Women', 'Men', 'Non-binary'])
      expect(transSwitch()?.getAttribute('aria-checked')).toBe('true')
    })

    it('offers no way back from a list the switch cannot say', () => {
      setup(['trans-man', 'female'])
      expect(labels()).toHaveLength(5)
      expect(fewer()).toBeNull()
    })
  })
})
