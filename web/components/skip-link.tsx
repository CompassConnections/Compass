import {useT} from 'web/lib/locale'

export function SkipLink() {
  const t = useT()
  return (
    <>
      <a
        href="#main-content"
        className="absolute -top-10 left-4 z-50 bg-page px-4 py-2 transition-all focus:top-4"
      >
        {t('skip_link.main', 'Skip to main content')}
      </a>
      <a
        href="#main-navigation"
        className="absolute -top-10 left-4 z-50 bg-page px-4 py-2 transition-all focus:top-4"
      >
        {t('skip_link.navigation', 'Skip to navigation')}
      </a>
    </>
  )
}
