/** @jest-environment jsdom */
import {render, screen} from '@testing-library/react'
import {type StatedMismatch} from 'common/profiles/stated-mismatches'
import {createElement} from 'react'
import {DeclineOffer} from 'web/components/messaging/decline-offer'
import {
  ComposerMismatchNotice,
  useStatedMismatchLines,
} from 'web/components/messaging/stated-mismatches'

// Where the two profiles of a first message differ (docs/first-messages.md): the same list, worded
// for whoever reads it.
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string, params?: Record<string, unknown>) =>
    fallback.replace(/\{(\w+)\}/g, (_, name) => String(params?.[name] ?? '')),
}))
jest.mock('web/hooks/use-profile', () => ({useProfile: () => null}))
let measurementSystem = 'imperial'
jest.mock('web/hooks/use-measurement-system', () => ({
  useMeasurementSystem: () => ({measurementSystem}),
}))
jest.mock('web/hooks/use-api-getter', () => ({useAPIGetter: () => ({data: undefined})}))

const AGE: StatedMismatch = {key: 'age', age: 43, min: 24, max: 36}
const KIDS: StatedMismatch = {key: 'wants_kids'}

function Lines(props: {mismatches: StatedMismatch[]; reader: 'writer' | 'recipient'}) {
  const lines = useStatedMismatchLines(props.mismatches, props.reader, 'Jamie')
  return createElement('div', {'data-testid': 'lines'}, lines.join(' | '))
}
const linesFor = (mismatches: StatedMismatch[], reader: 'writer' | 'recipient') => {
  const {container} = render(createElement(Lines, {mismatches, reader}))
  return container.textContent
}

describe('the mismatch sentences', () => {
  it('name what was left out, and by whom, when the gender mismatch is about trans people', () => {
    const leftOut: StatedMismatch = {
      key: 'gender',
      transLeftOutBy: 'recipient',
      transGender: 'trans-woman',
    }
    expect(linesFor([leftOut], 'writer')).toBe(
      'They have not included trans women in who they want to meet',
    )
    expect(linesFor([leftOut], 'recipient')).toBe(
      'You have not included trans women in who you want to meet',
    )
    expect(
      linesFor([{key: 'gender', transLeftOutBy: 'writer', transGender: 'trans-man'}], 'writer'),
    ).toBe('You have not included trans men in who you want to meet')
    expect(linesFor([{key: 'gender'}], 'writer')).toBe("You are not each other's preferred gender")
  })

  it('tell the writer whose range it is', () => {
    expect(linesFor([AGE], 'writer')).toBe('Jamie is looking for ages 24 to 36, and you are 43')
  })

  it('tell the person written to the same thing from their side', () => {
    expect(linesFor([AGE], 'recipient')).toBe('You are looking for ages 24 to 36, and Jamie is 43')
  })

  it('word a range with one end', () => {
    expect(linesFor([{key: 'age', age: 21, min: 24, max: null}], 'writer')).toBe(
      'Jamie is looking for ages 24 and over, and you are 21',
    )
    expect(linesFor([{key: 'age', age: 43, min: null, max: 36}], 'recipient')).toBe(
      'You are looking for ages up to 36, and Jamie is 43',
    )
  })

  it('give the distance and the maximum in the reader’s unit, to the nearest 10', () => {
    const far: StatedMismatch = {key: 'distance', miles: 242.4, max: 100}
    measurementSystem = 'imperial'
    expect(linesFor([far], 'writer')).toBe(
      'Jamie is looking for people within 100 miles, and you live about 240 miles away',
    )
    measurementSystem = 'metric'
    expect(linesFor([far], 'recipient')).toBe(
      'You are looking for people within 160 km, and Jamie lives about 390 km away',
    )
    measurementSystem = 'imperial'
  })

  it('use the words of the compatibility score for its dealbreakers', () => {
    expect(linesFor([KIDS], 'writer')).toBe('You gave opposite answers about wanting children')
  })
})

describe('ComposerMismatchNotice', () => {
  it('draws nothing when the profiles agree', () => {
    const {container} = render(
      createElement(ComposerMismatchNotice, {mismatches: [], name: 'Jamie'}),
    )
    expect(container.textContent).toBe('')
  })

  it('lists the differences and says the message can still be written', () => {
    render(createElement(ComposerMismatchNotice, {mismatches: [KIDS, AGE], name: 'Jamie'}))
    const notice = screen.getByTestId('composer-mismatch-notice')
    expect(notice.textContent).toContain('Before you write to Jamie')
    expect(notice.querySelectorAll('li')).toHaveLength(2)
    expect(notice.textContent).toContain('You can still write.')
    expect(notice.textContent).toContain('Jamie is shown the same list with your message.')
  })
})

describe('DeclineOffer', () => {
  const offer = (mismatchLines?: string[]) =>
    render(
      createElement(DeclineOffer, {
        name: 'Darren',
        reviewPassed: true,
        shortNoWelcome: null,
        mismatchLines,
        onReply: () => {},
        onDecline: () => {},
      }),
    )

  it('shows the differences first, above the two ways to answer', () => {
    offer(['You are looking for ages 24 to 36, and Darren is 43'])
    const card = screen.getByTestId('decline-offer')
    const list = screen.getByTestId('decline-offer-mismatches')
    expect(list.textContent).toContain('Darren is 43')
    expect(card.firstElementChild).toBe(list)
  })

  it('says nothing of them when there are none', () => {
    offer([])
    expect(screen.queryByTestId('decline-offer-mismatches')).toBeNull()
  })
})
