import {
  BanknotesIcon,
  ChartBarIcon,
  ChatBubbleBottomCenterTextIcon,
  EnvelopeIcon,
  FlagIcon,
  HeartIcon,
  InboxIcon,
  MapIcon,
  MapPinIcon,
  PencilSquareIcon,
  QuestionMarkCircleIcon,
  ScaleIcon,
  SparklesIcon,
  TagIcon,
  TrophyIcon,
  UserGroupIcon,
  UserMinusIcon,
} from '@heroicons/react/24/outline'
import Link from 'next/link'
import {ComponentType} from 'react'
import {
  adminList,
  AdminNotAuthorized,
  AdminPage,
  AdminSection,
} from 'web/components/admin/admin-layout'
import {ReviewCardTester} from 'web/components/admin/review-card-tester'
import {Col} from 'web/components/layout/col'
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
    href: '/admin/contact',
    name: 'Contact messages',
    description:
      'Everything sent through /contact, newest first, with who sent it and how to reply.',
    icon: InboxIcon,
  },
  {
    href: '/admin/assistant',
    name: 'Assistant questions',
    description:
      'Every question asked to the help assistant on /help, /faq and /contact, with its answer. The unanswered ones are the help entries to write.',
    icon: QuestionMarkCircleIcon,
  },
  {
    href: '/admin/places',
    name: 'Places',
    description:
      'Where members heard about Compass (asked at sign-up), and the places online they suggest posting it, from /referrals.',
    icon: MapPinIcon,
  },
  {
    href: '/admin/reports',
    name: 'Reports',
    description:
      'Every report, open or resolved, and the conversations reporters attached. Opening one is logged.',
    icon: FlagIcon,
  },
  {
    href: '/admin/delete-account',
    name: 'Delete an account',
    description:
      'Find an account by email address, username or user id and delete it for good: a test account whose login is lost, or a member who asked and cannot sign in.',
    icon: UserMinusIcon,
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
      'Write, edit and publish posts for /blog. Publishing can announce the post to every member, once.',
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
      'Which prompts have stopped discriminating: the share on the most-picked answer, and on the most-picked accepted set.',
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
      'Record every gift, with or without an account, with its provider and fee. A member’s profile then shows a supporter badge with the past-year total.',
    icon: HeartIcon,
  },
  {
    href: '/admin/expenses',
    name: 'Expenses',
    description: 'Record every bill Compass pays, for the public accounts on /financials.',
    icon: BanknotesIcon,
  },
  {
    href: '/admin/spotlights',
    name: 'Spotlights',
    description:
      'Member cards on the logged-out home page. Members opt in; you write the card and set it live.',
    icon: SparklesIcon,
  },
  {
    href: '/admin/spaces',
    name: 'Spaces',
    description:
      'Verification requests waiting for a decision, adding a member to a space by hand, and the members of each space.',
    icon: UserGroupIcon,
  },
]

export default function AdminHome() {
  const isAdmin = useAdmin()

  if (!isAdmin) return <AdminNotAuthorized />

  return (
    <AdminPage title="Admin" intro="Internal tools. Visible to admins only.">
      {/* Rows between hairlines rather than a grid of identical cards: it is a list of tools, read
          top to bottom, and ten matching boxes in two columns is the uniform card grid the
          guidelines call out (docs/ui-guidelines.md §7). */}
      <nav aria-label="Admin tools" className={adminList}>
        {ADMIN_PAGES.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className="border-line hover:bg-surface-sunken focus-visible:ring-focus group flex items-start gap-4 border-b px-2 py-4 outline-hidden transition-colors duration-(--duration-fast) focus-visible:ring-2"
          >
            <page.icon className="text-fg-muted group-hover:text-fg mt-0.5 size-icon shrink-0 transition-colors duration-(--duration-fast)" />
            <Col className="min-w-0 gap-0.5">
              <span className="text-fg font-medium">{page.name}</span>
              <span className="text-fg-muted text-small">{page.description}</span>
            </Col>
          </Link>
        ))}
      </nav>

      {/* A control rather than a page: it does one thing on the device you are holding, and a
          whole route for one button would be harder to find than the button. */}
      <AdminSection title="Diagnostics">
        <ReviewCardTester />
      </AdminSection>
    </AdminPage>
  )
}
