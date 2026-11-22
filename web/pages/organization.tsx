import {
  ChartBarIcon,
  InformationCircleIcon,
  LifebuoyIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline'
import {ComponentType, ReactNode, SVGProps} from 'react'
import {GeneralButton} from 'web/components/buttons/general-button'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useT} from 'web/lib/locale'

// ─── Types ────────────────────────────────────────────────────────────────────

type IconType = ComponentType<SVGProps<SVGSVGElement>>

interface LinkItem {
  url: string
  label: string
  primary?: boolean
}

interface SectionCardProps {
  icon: IconType
  title: string
  description: string
  links: LinkItem[]
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({icon: Icon, title, description, links}: SectionCardProps) {
  return (
    <div
      className="
        group relative overflow-hidden
        bg-surface border-[1.5px] border-line rounded-card p-7
        transition-all duration-120 ease-in
       
        hover:border-accent
      "
    >
      {/* Icon */}
      <div className="size-11 rounded-card bg-accent-soft border border-accent/30 flex items-center justify-center mb-5 shrink-0">
        <Icon className="size-icon text-accent-fg" strokeWidth={1.8} />
      </div>

      {/* Title & description */}
      <h2 className="font-bold text-fg mb-2">{title}</h2>
      <p className="text-small text-fg-subtle leading-relaxed mb-6">{description}</p>

      {/* Links */}
      <div className="flex flex-wrap gap-2">
        {links.map(({url, label, primary}) => (
          <GeneralButton
            key={url}
            url={url}
            content={label}
            color={
              primary
                ? 'bg-primary hover:bg-primary-hover text-fg-on-primary border-primary text-small'
                : 'bg-page border-line text-fg hover:border-accent hover:text-accent-fg text-small'
            }
          />
        ))}
      </div>
    </div>
  )
}

// ─── Section Label ────────────────────────────────────────────────────────────

function SectionLabel({children}: {children: ReactNode}) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="text-caption font-bold tracking-[1.2px] uppercase text-fg-subtle">
        {children}
      </span>
      <div className="flex-1 h-px bg-surface-sunken" />
    </div>
  )
}

// ─── Divider ──────────────────────────────────────────────────────────────────

function Divider() {
  return (
    <div className="h-px bg-linear-to-r from-transparent via-surface-sunken to-transparent my-8" />
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Organization() {
  const t = useT()

  const sections: SectionCardProps[] = [
    {
      icon: InformationCircleIcon,
      title: t('organization.about.title', 'About us'),
      description: t(
        'organization.about.desc',
        'Who we are, our mission, and how the organization works.',
      ),
      links: [
        {url: '/about', label: t('about.seo.description', 'About Compass'), primary: true},
        {url: '/constitution', label: t('organization.constitution', 'Our constitution')},
        {url: '/careers', label: t('footer.careers', 'Careers')},
      ],
    },
    {
      icon: ChartBarIcon,
      title: t('organization.proof.title', 'Proof & transparency'),
      description: t(
        'organization.proof.desc',
        'Key numbers, progress, and what others say about us.',
      ),
      links: [
        {url: '/stats', label: t('organization.stats', 'Key metrics & growth'), primary: true},
        {url: '/testimonials', label: t('organization.testimonials', 'Member stories')},
        {url: '/press', label: t('press.title', 'Press')},
        {url: '/financials', label: t('organization.financials', 'Financial transparency')},
      ],
    },
    {
      icon: LifebuoyIcon,
      title: t('organization.contactSection.title', 'Contact & support'),
      description: t(
        'organization.contactSection.desc',
        'Need help or want to reach us? Start here.',
      ),
      links: [
        {url: '/contact', label: t('organization.contact', 'Contact us'), primary: true},
        {url: '/help', label: t('organization.help', 'Help & support center')},
        // Member safety belongs here rather than under Trust & legal, where `/security` sits: that
        // one is vulnerability disclosure for researchers, and the two words are close enough that
        // filing them together sends people to the wrong page.
        {url: '/safety', label: t('organization.safety', 'Safety guide')},
      ],
    },
    {
      icon: ShieldCheckIcon,
      title: t('organization.trust.title', 'Trust & legal'),
      description: t(
        'organization.trust.desc',
        'How we protect your data and the rules that govern the platform.',
      ),
      links: [
        {url: '/security', label: t('organization.security', 'Security'), primary: true},
        {url: '/terms', label: t('organization.terms', 'Terms and conditions')},
        {url: '/privacy', label: t('organization.privacy', 'Privacy policy')},
      ],
    },
  ]

  return (
    <PageBase trackPageView={'social'}>
      <SEO
        title={t('organization.seo.title', 'Organization')}
        description={t('organization.seo.description', 'Organization')}
        url="/organization"
      />

      <div className="max-w-4xl mx-auto px-6 py-12 pb-20">
        {/* ── Page header ── */}
        <div className="mb-10">
          <p className="text-caption font-bold tracking-[1.5px] uppercase text-accent-fg mb-3">
            {t('organization.eyebrow', 'Compass')}
          </p>
          <h1 className="text-page-title text-fg tracking-tight leading-tight mb-3">
            {t('organization.title', 'Organization')}
          </h1>
          <p className="text-lead text-fg-subtle max-w-2xl leading-relaxed">
            {t(
              'organization.subtitle',
              'Everything about how Compass is run, governed, and built — transparently.',
            )}
          </p>
        </div>
        <Divider />
        <SectionLabel>{t('organization.sections.label', 'Explore')}</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((s) => (
            <SectionCard key={s.title} {...s} />
          ))}
        </div>
      </div>
    </PageBase>
  )
}
