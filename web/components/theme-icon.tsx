import {MoonIcon, SunIcon} from '@heroicons/react/24/outline'
import {Row} from 'web/components/layout/row'
import {useTheme} from 'web/hooks/use-theme'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export default function ThemeIcon(props: {className?: string}) {
  const {className} = props
  const {theme, setTheme} = useTheme()
  const t = useT()

  const toggleTheme = () => {
    setTheme(theme === 'auto' ? 'dark' : theme === 'dark' ? 'light' : 'auto')
  }
  const children =
    theme === 'light' ? (
      t('theme.light', 'Light')
    ) : theme === 'dark' ? (
      t('theme.dark', 'Dark')
    ) : (
      <>
        <span className="hidden dark:inline">{t('theme.dark', 'Dark')}</span>
        <span className="inline dark:hidden">{t('theme.light', 'Light')}</span> (
        {t('theme.auto', 'auto')})
      </>
    )
  const icon = (
    <>
      <MoonIcon className={cn('hidden dark:block', className)} />
      <SunIcon className={cn('block dark:hidden', className)} />
    </>
  )
  return (
    <button
      type={'button'}
      onClick={toggleTheme}
      className={'w-fit'}
      data-testid="settings-dark-light-toggle"
    >
      <Row className="items-center gap-1 border-2 border-line-strong rounded-full p-1 w-fit mx-2 px-3 hover:bg-surface-sunken">
        {icon}
        {children}
      </Row>
    </button>
  )
}
