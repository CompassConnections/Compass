import {ReportProps} from 'common/report'
import {useState} from 'react'
import {toast} from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {SafetyLink} from 'web/components/safety-note'
import {Title} from 'web/components/widgets/title'
import {useUser} from 'web/hooks/use-user'
import {report as reportContent} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {withTracking} from 'web/lib/service/analytics'

export function ReportButton(props: {report: ReportProps}) {
  const {report} = props
  const {contentOwnerId, contentType} = report
  const currentUser = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const label = contentType === 'contract' ? 'question' : contentType
  if (!currentUser || currentUser.id === contentOwnerId) return null

  return (
    <>
      <Button
        size={'xs'}
        color={'secondary'}
        onClick={() => {
          setIsModalOpen(true)
        }}
      >
        Report
      </Button>
      <ReportModal
        isModalOpen={isModalOpen}
        label={label}
        setIsModalOpen={setIsModalOpen}
        report={report}
      />
    </>
  )
}

export const ReportModal = (props: {
  isModalOpen: boolean
  setIsModalOpen: (isModalOpen: boolean) => void
  label: string
  report: ReportProps
}) => {
  const {label, report, setIsModalOpen, isModalOpen} = props

  const t = useT()
  const [isReported, setIsReported] = useState(false)

  const onReport = async () => {
    await toast.promise(reportContent(report), {
      loading: 'Reporting...',
      success: t('forum.report.sent', 'Reported. An admin will look at it within a business day.'),
      error: `Error reporting ${label}`,
    })
    setIsReported(true)
  }

  return (
    <Modal open={isModalOpen} setOpen={setIsModalOpen} compact>
      <Col className={'bg-surface rounded-field p-4'}>
        <Title>Report {label}</Title>
        <span className={'mb-4 text-small'}>
          {isReported
            ? t(
                'report.content.reported',
                'You have reported this. Our team will look at it within a business day',
              )
            : `Report this ${label} for objectionable content that violates our `}
          {!isReported && (
            <a href="/terms" className="text-accent-fg hover:text-accent-fg hover:underline">
              guidelines
            </a>
          )}
          .
        </span>
        {isReported && (
          /* Same reasoning as the user report flow: the moment right after a report is the moment the
             guide is worth reading, and the recovery steps are the part that is time-sensitive. */
          <span className={'mb-4 text-small text-fg-muted'}>
            {t(
              'report.content.safety_prefix',
              'If this involved a request for money, intimate photos, or moving off Compass, ',
            )}
            <SafetyLink section="gone-wrong" source="report content confirmation">
              {t('safety.link.what_to_do', 'here is what to do next')}
            </SafetyLink>
            .
          </span>
        )}
        <Row className={'items-center justify-between'}>
          <Button color={'ghost'} onClick={() => setIsModalOpen(false)}>
            {isReported ? 'Done' : 'Cancel'}
          </Button>
          {!isReported && (
            <Button
              size="sm"
              color="danger"
              className="my-auto"
              onClick={withTracking(onReport, 'block')}
            >
              Report {label}
            </Button>
          )}
        </Row>
      </Col>
    </Modal>
  )
}
