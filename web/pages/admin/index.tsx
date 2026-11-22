import {
  ChartBarIcon,
  ChatBubbleBottomCenterTextIcon,
  EnvelopeIcon,
  HeartIcon,
  MapIcon,
  PencilSquareIcon,
  ScaleIcon,
  SparklesIcon,
  TagIcon,
  TrophyIcon,
} from '@heroicons/react/24/outline'
import {IS_LOCAL} from 'common/hosting/constants'
import Link from 'next/link'
import {ComponentType} from 'react'
import {ReviewCardTester} from 'web/components/admin/review-card-tester'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {surface, surfaceHover} from 'web/components/widgets/surface'
import {useAdmin} from 'web/hooks/use-admin'

// The single list of admin tools. Adding a page here is what makes it reachable — the sidebar only ever
// links to this index, so no new nav entry is needed per tool.
const ADMIN_PAGES: {
  href: string
  name: string
  description: string
  icon: ComponentType<{className?: string}>
}[] = [
  {
    href: '/admin/outreach',
    name: 'Outreach',
    description: 'Every open conversation plus the newest members nobody has written to yet.',
    icon: EnvelopeIcon,
  },
  {
    href: '/admin/member-value',
    name: 'Value for Compass',
    description:
      'Every member ranked by measured contribution to the mission: conversations, referrals, responsiveness, profile, community.',
    icon: TrophyIcon,
  },
  {
    href: '/admin/journeys',
    name: 'User journeys',
    description: 'Event-by-event replay of what recently-created users did on the site.',
    icon: MapIcon,
  },
  {
    href: '/admin/testimonials',
    name: 'Testimonials',
    description:
      'Every testimonial in every state. The same approve and reject buttons also sit inline on /testimonials.',
    icon: ChatBubbleBottomCenterTextIcon,
  },
  {
    href: '/admin/blog',
    name: 'Blog',
    description:
      'Write, edit and publish posts for /blog. Publishing can announce the post to every member — once.',
    icon: PencilSquareIcon,
  },
  {
    href: '/admin/options',
    name: 'Options',
    description:
      'Interests, causes and work areas. Merge the near-duplicates members create, and curate the aliases that keep them merged.',
    icon: TagIcon,
  },
  {
    href: '/admin/compatibility-questions',
    name: 'Compatibility questions',
    description:
      'Which prompts have stopped discriminating — the share on the most-picked answer, and on the most-picked accepted set.',
    icon: ChartBarIcon,
  },
  {
    href: '/admin/compatibility',
    name: 'Compatibility ranking',
    description:
      'Pick a member and see their most compatible people in sort order, with the breakdown of any pair.',
    icon: ScaleIcon,
  },
  {
    href: '/admin/donations',
    name: 'Donations',
    description:
      'Record what a member donated. Their profile then shows a supporter badge with the past-year total.',
    icon: HeartIcon,
  },
  {
    href: '/admin/spotlights',
    name: 'Spotlights',
    description:
      'Member cards on the logged-out home page. Members opt in; you write the card and set it live.',
    icon: SparklesIcon,
  },
]

export default function AdminHome() {
  const isAdmin = useAdmin()

  if (!(isAdmin || IS_LOCAL)) return <p>Not authorized</p>

  return (
    <PageBase className="p-2 sm:pt-0">
      <NoSEO />
      <Col className={'text-fg mx-4 my-4 gap-6'}>
        <Col className={'gap-1'}>
          <div className={'text-accent-fg text-title'}>Admin</div>
          <div className={'text-fg-subtle text-small'}>Internal tools. Visible to admins only.</div>
        </Col>

        <div className={'grid gap-3 sm:grid-cols-2'}>
          {ADMIN_PAGES.map((page) => (
            <Link key={page.href} href={page.href} className={`${surface} ${surfaceHover} p-4`}>
              <Row className={'items-start gap-3'}>
                <page.icon className={'text-accent-fg mt-0.5 size-icon shrink-0'} />
                <Col className={'gap-1'}>
                  <div className={'text-fg font-medium'}>{page.name}</div>
                  <div className={'text-fg-subtle text-small'}>{page.description}</div>
                  <div className={'text-fg-subtle text-caption'}>{page.href}</div>
                </Col>
              </Row>
            </Link>
          ))}
        </div>

        {/* A control rather than a page: it does one thing on the device you are holding, and a
            whole route for one button would be harder to find than the button. */}
        <Col className={'gap-1'}>
          <div className={'text-fg-subtle text-small'}>Diagnostics</div>
          <ReviewCardTester />
        </Col>
      </Col>
    </PageBase>
  )
}
