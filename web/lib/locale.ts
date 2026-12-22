import {defaultLocale} from 'common/constants'
import {getTranslationMethod} from 'common/translate'
import {createContext, useContext, useEffect, useState} from 'react'

export type I18nContextType = {
  locale: string
  setLocale: (locale: string) => void
}

export const I18nContext = createContext<I18nContextType>({
  locale: defaultLocale,
  setLocale: () => {},
})

export function useLocale() {
  return useContext(I18nContext)
}

const messageCache: Record<string, Record<string, string>> = {}

export function useT() {
  const {locale} = useLocale()
  return useTFor(locale)
}

/**
 * `t` for a language that is not necessarily the reader's: the one a member picks for a flyer they
 * print (`web/pages/flyer.tsx`), which is read where it hangs and not where its maker reads the
 * site. Until the language's messages have loaded it answers in English, as `useT` does.
 */
export function useTFor(locale: string) {
  const [messages, setMessages] = useState<Record<string, string>>(messageCache[locale] ?? {})

  useEffect(() => {
    if (locale === defaultLocale) return
    if (messageCache[locale]) {
      setMessages(messageCache[locale])
      return
    }

    import(`common/messages/${locale}.json`)
      .then((mod) => {
        messageCache[locale] = mod.default
        setMessages(mod.default)
      })
      .catch(() => setMessages({}))
  }, [locale])

  return getTranslationMethod(locale, messages)
}
