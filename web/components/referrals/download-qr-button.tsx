import {ArrowDownTrayIcon} from '@heroicons/react/24/outline'
import {debug} from 'common/logger'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {downloadQrCode} from 'web/lib/util/qr-download'

/**
 * Saves the QR code on `/referrals` as a PNG, for a member who makes a flyer or a poster for Compass
 * (Martin, 2026-12-15).
 *
 * `quiet` and small, under the caption: the code is on that page to be scanned off the screen, and
 * this is the rarer use. It is a button and not a text link because it does something, where the
 * link under the field ("See the page they will land on") goes somewhere.
 *
 * The file is drawn in `web/lib/util/qr-download.ts`, from the same layout as the code above it.
 * Render it only for an address the code is drawn for.
 */
export function DownloadQrButton(props: {
  /** The address the code encodes: the one given to `QRCode`. */
  url: string
  filename: string
  /** Extra props on the `download referral qr` event (the space the link opens). */
  trackingProps?: Record<string, string>
  className?: string
}) {
  const {url, filename, trackingProps, className} = props
  const t = useT()
  const [busy, setBusy] = useState(false)

  const onClick = async () => {
    setBusy(true)
    try {
      if (!(await downloadQrCode(url, filename))) return
      track('download referral qr', trackingProps)
    } catch (e) {
      debug('QR code download failed', e)
      toast.error(t('referrals.qr_download_error', 'The QR code could not be saved. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      color="quiet"
      size="xs"
      onClick={onClick}
      loading={busy}
      className={className}
      data-testid="referral-qr-download"
    >
      {!busy && <ArrowDownTrayIcon className="mr-2 size-icon-sm" aria-hidden />}
      {t('referrals.qr_download', 'Download the QR code')}
    </Button>
  )
}
