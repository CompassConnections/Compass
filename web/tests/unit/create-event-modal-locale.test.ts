/** @jest-environment jsdom */
import {fireEvent, render, screen, waitFor} from '@testing-library/react'
import {createElement, ReactNode} from 'react'
import {CreateEventModal} from 'web/components/events/create-event-modal'
import {I18nContext} from 'web/lib/locale'

jest.mock('react-datepicker/dist/react-datepicker.css', () => ({}), {virtual: true})
jest.mock('web/lib/api', () => ({api: jest.fn()}))
jest.mock('web/components/layout/modal', () => ({
  MODAL_CLASS: '',
  SCROLLABLE_MODAL_CLASS: '',
  Modal: ({children}: {children: ReactNode}) => children,
}))

// Missing from jsdom; the calendar's positioning asks for it.
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// The date picker's language is loaded by the dialog itself, not by `_app`, so that the picker stays
// out of what every page loads. Nothing else registers it here either.
it('shows the calendar in the language of the reader', async () => {
  const noop = () => {}
  const event = {
    title: 'x',
    location_type: 'online',
    event_start_time: '2027-02-10T12:00:00Z',
  } as any
  render(
    createElement(
      I18nContext.Provider,
      {value: {locale: 'fr', setLocale: noop}},
      createElement(CreateEventModal, {
        open: true,
        setOpen: noop,
        onClose: noop,
        onSuccess: noop,
        event,
      }),
    ),
  )
  fireEvent.click(document.querySelector('.react-datepicker__input-container input')!)
  await waitFor(() => expect(screen.getAllByText(/février/i).length).toBeGreaterThan(0))
})
