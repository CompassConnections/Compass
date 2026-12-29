import {PrebuiltProfileLink, PrebuiltProfileView} from 'common/prebuilt-profiles'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {DraftProfile} from 'web/components/profile/draft-profile'
import {AiMark} from 'web/components/widgets/ai-mark'
import {screenTitle} from 'web/components/widgets/headings'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {linkClass} from 'web/components/widgets/site-link'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {
  forgetDraftTokens,
  hideDraftLink,
  setClaimedDraftToken,
  takeDraftLink,
} from 'web/lib/prebuilt-profile'
import {cn} from 'web/lib/util/cn'
import {startSignup} from 'web/lib/util/signup'

type State =
  | {kind: 'loading'}
  | {kind: 'no_token'}
  | {kind: 'error'}
  | {kind: 'deleted'}
  | {kind: 'loaded'; token: string; view: PrebuiltProfileView}

type Draft = Extract<PrebuiltProfileView, {status: 'ok'}>

/**
 * Where the two links of the email about a draft profile land (docs/prebuilt-profiles.md): `#draft=`
 * shows it, `#delete=` asks whether to delete it. Deleting takes a click here and is never done by
 * opening the link, since mail scanners open links on their own.
 */
export default function YourDraftPage() {
  const t = useT()
  const [state, setState] = useState<State>({kind: 'loading'})
  const [link, setLink] = useState<PrebuiltProfileLink>('draft')

  useEffect(() => {
    const open = async () => {
      const found = takeDraftLink()
      if (!found) return setState({kind: 'no_token'})
      setLink(found.kind)
      setState({kind: 'loading'})
      try {
        const view = await api('get-prebuilt-profile', {token: found.token})
        setState({kind: 'loaded', token: found.token, view})
      } catch (e) {
        console.error(e)
        setState({kind: 'error'})
      }
    }
    open()
    // The second link of the email, opened in a tab that already shows the first.
    const onHashChange = () => window.location.hash && open()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const {isReady} = useRouter()
  useEffect(() => {
    if (isReady) hideDraftLink()
  }, [isReady])

  return (
    // Full width, as the page of a real profile: `DraftProfile` brings the same gutters.
    <PageBase trackPageView="your-draft" className="col-span-10 mt-0! px-0!">
      <NoSEO title={t('your_draft.title', 'Your draft profile')} />
      {state.kind === 'loading' ? (
        <CompassLoadingIndicator />
      ) : state.kind === 'loaded' && state.view.status === 'ok' ? (
        <Col className="gap-6">
          <DraftIntro
            draft={state.view}
            token={state.token}
            askDelete={link === 'delete'}
            onDeleted={() => setState({kind: 'deleted'})}
          />
          <div data-testid="your-draft-profile">
            <DraftProfile firstName={state.view.firstName} profile={state.view.profile} />
          </div>
        </Col>
      ) : (
        <Col className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
          <Col className="gap-4">
            <h1 className={screenTitle}>{t('your_draft.title', 'Your draft profile')}</h1>
            <p className="text-lead text-fg-muted">
              {state.kind === 'deleted'
                ? t('your_draft.deleted', 'Done. The draft and its photos are deleted.')
                : state.kind === 'no_token'
                  ? t('your_draft.no_token', 'This page only works from the link in our message.')
                  : state.kind === 'error'
                    ? t(
                        'your_draft.error',
                        'Something went wrong. Please try again in a moment, or write to hello@compassmeet.com.',
                      )
                    : t(
                        'your_draft.gone',
                        'There is no draft here: it has been deleted or claimed, or the link is incomplete.',
                      )}
            </p>
          </Col>
        </Col>
      )}
    </PageBase>
  )
}

/** The bar over the draft, where a real profile has its top bar: what this is, and the two things to do. */
function DraftIntro(props: {
  draft: Draft
  token: string
  askDelete: boolean
  onDeleted: () => void
}) {
  const {draft, token, askDelete, onDeleted} = props
  const t = useT()
  const {locale} = useLocale()
  const user = useUser()
  const [confirming, setConfirming] = useState(askDelete)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => setConfirming(askDelete), [askDelete])

  const claim = async () => {
    setClaimedDraftToken(token)
    await startSignup()
  }

  const remove = async () => {
    setBusy(true)
    setFailed(false)
    try {
      // `gone` is as good as `deleted` to someone who wants it gone.
      await api('delete-prebuilt-profile', {token})
      forgetDraftTokens()
      onDeleted()
    } catch (e) {
      console.error(e)
      setFailed(true)
      setBusy(false)
    }
  }

  const date = new Date(draft.expiresAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  return (
    <div
      className="bg-surface border-line flex w-full flex-col gap-x-8 gap-y-3 border-b px-4 py-3 sm:px-8 lg:flex-row lg:items-center"
      data-testid="your-draft-intro"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="text-body text-fg my-0! font-semibold">
            {confirming
              ? t('your_draft.delete_title', 'Delete this draft?')
              : t('your_draft.title', 'Your draft profile')}
          </h1>
          {!confirming && (
            <AiMark
              placement="bottom"
              text={t(
                'ai_mark.draft',
                "An AI model (Google's Gemini) turned the text of your page into these profile fields. Check them before you claim the draft.",
              )}
            />
          )}
        </div>
        <p className="text-small text-fg-muted my-0!">
          {confirming ? (
            t(
              'your_draft.delete_body',
              'The draft and its photos are deleted at once. Your own page is not touched.',
            )
          ) : (
            <>
              <a
                href={draft.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={cn(linkClass, 'underline')}
              >
                {t('your_draft.source', 'Prepared from your public page')}
              </a>
              {'. '}
              {t(
                'your_draft.private',
                'Only you can see it at the moment. If you do nothing, it is deleted on {date}.',
                {date},
              )}
              {user && (
                <>
                  {' '}
                  {t(
                    'your_draft.signed_in',
                    'You are signed in to an account that already has a profile, so there is nothing to claim.',
                  )}
                </>
              )}
            </>
          )}
        </p>
        {failed && (
          <p className="text-small text-danger" role="alert">
            {t(
              'your_draft.error',
              'Something went wrong. Please try again in a moment, or write to hello@compassmeet.com.',
            )}
          </p>
        )}
      </div>
      <Row className="flex-none flex-wrap gap-3">
        {confirming ? (
          <>
            <Button color="danger" size="sm" onClick={remove} loading={busy} disabled={busy}>
              {t('your_draft.delete_confirm', 'Delete the draft')}
            </Button>
            <Button
              color="secondary"
              size="sm"
              onClick={() => setConfirming(false)}
              disabled={busy}
            >
              {t('your_draft.delete_cancel', 'Keep it for now')}
            </Button>
          </>
        ) : (
          <>
            {!user && (
              <Button color="primary" size="sm" onClick={claim}>
                {t('your_draft.claim', 'Review and claim it')}
              </Button>
            )}
            <Button color="secondary" size="sm" onClick={() => setConfirming(true)}>
              {t('your_draft.delete', 'Delete it')}
            </Button>
          </>
        )}
      </Row>
    </div>
  )
}
