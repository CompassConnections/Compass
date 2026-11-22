import {CodeBracketIcon, EnvelopeIcon, MegaphoneIcon, UsersIcon} from '@heroicons/react/24/outline'
import {
  discordLink,
  githubRepo,
  instagramLink,
  mastodonLink,
  supportEmail,
  xLink,
} from 'common/constants'
import {ComponentType, ReactNode, SVGProps} from 'react'
import {FaDiscord, FaGithub, FaInstagram, FaMastodon} from 'react-icons/fa'
import {FaXTwitter} from 'react-icons/fa6'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useT} from 'web/lib/locale'

// ─── Types ────────────── ──────────────────────────────────────────────────────

type IconType = ComponentType<SVGProps<SVGSVGElement>>

interface SocialLink {
  url: string
  label: string
  icon: ReactNode
  primary?: boolean
  // Extra rel tokens, merged with the defaults. `me` is what lets Mastodon verify that this site and the
  // account belong to the same owner (it needs the matching link on the profile too).
  rel?: string
}

interface SectionCardProps {
  icon: IconType
  title: string
  description: string
  links: SocialLink[]
}

// ─── Social Link Button ───────────────────────────────────────────────────────

function SocialLinkButton({url, label, icon, primary, rel}: SocialLink) {
  return (
    <a
      href={url}
      target="_blank"
      rel={rel ? `${rel} noopener noreferrer` : 'noopener noreferrer'}
      className={`
        inline-flex items-center gap-2.5 px-4 py-2.5 rounded-card
        border-[1.5px] text-small font-semibold
        transition-all duration-120 ease-in
        hover:-translate-y-0.5
        ${
          primary
            ? 'bg-primary border-primary text-fg-on-primary hover:bg-primary-hover'
            : 'bg-page border-line text-fg hover:border-accent hover:text-accent-fg'
        }
      `}
    >
      {icon && <span className="flex items-center text-body leading-none">{icon}</span>}
      {label}
    </a>
  )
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
      <h2 className="font-bold text-fg mb-1.5">{title}</h2>
      <p className="text-small text-fg-subtle leading-relaxed mb-5">{description}</p>

      {/* Links */}
      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <SocialLinkButton key={link.url} {...link} />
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

export default function Social() {
  const t = useT()

  const sections: SectionCardProps[] = [
    {
      icon: UsersIcon,
      title: t('social.community.title', 'Community'),
      description: t(
        'social.community.desc',
        'Join our community chats and shape the platform with us.',
      ),
      links: [
        {
          url: discordLink,
          label: t('social.discord', 'Discord'),
          icon: <FaDiscord className="size-icon-sm" />,
          primary: true,
        },
        // Got banned for some reason. Fix it?
        // {
        //   url: redditLink,
        //   label: t('social.reddit', 'Reddit'),
        //   icon: <FaReddit className="w-4 h-4" />,
        // },
        // {url: stoatLink, label: t('social.stoat', 'Revolt / Stoat'), icon: '💬'},
      ],
    },
    {
      icon: MegaphoneIcon,
      title: t('social.follow.title', 'Follow & Updates'),
      description: t(
        'social.follow.desc',
        'Stay informed about announcements, releases, and news.',
      ),
      links: [
        {
          url: xLink,
          label: t('social.x', 'X / Twitter'),
          icon: <FaXTwitter className="size-icon-sm" />,
          primary: true,
        },
        {
          url: mastodonLink,
          label: t('social.mastodon', 'Mastodon'),
          icon: <FaMastodon className="size-icon-sm" />,
          rel: 'me',
        },
        {
          url: instagramLink,
          label: t('social.instagram', 'Instagram'),
          icon: <FaInstagram className="size-icon-sm" />,
        },
      ],
    },
    {
      icon: CodeBracketIcon,
      title: t('social.dev.title', 'Development'),
      description: t(
        'social.dev.desc',
        'Explore our source code, open issues, or contribute a PR.',
      ),
      links: [
        {
          url: githubRepo,
          label: t('social.github', 'GitHub'),
          icon: <FaGithub className="size-icon-sm" />,
          primary: true,
        },
      ],
    },
    {
      icon: EnvelopeIcon,
      title: t('social.contact.title', 'Contact'),
      description: t('social.contact.desc', 'Reach out to us directly for inquiries or support.'),
      links: [
        {
          url: `mailto:${supportEmail}`,
          label: `${t('social.email_button', 'Email us')}`,
          icon: <EnvelopeIcon className="size-icon-sm" strokeWidth={1.8} />,
          primary: true,
        },
      ],
    },
  ]

  return (
    <PageBase trackPageView={'social'}>
      <SEO
        title={t('social.seo.title', 'Socials')}
        description={t('social.seo.description', 'All our social channels and contact info')}
        url="/social"
      />

      <div className="max-w-4xl mx-auto px-6 py-12 pb-20">
        {/* ── Page header ── */}
        <div className="mb-10">
          <p className="text-caption font-bold tracking-[1.5px] uppercase text-accent-fg mb-3">
            {t('social.eyebrow', 'Connect with us')}
          </p>
          <h1 className="text-page-title text-fg tracking-tight leading-tight mb-3">
            {t('social.title', 'Socials')}
          </h1>
          <p className="text-lead text-fg-subtle max-w-2xl leading-relaxed">
            {t(
              'social.subtitle',
              'Find us across the web — join the conversation, follow updates, or say hello.',
            )}
          </p>
        </div>

        <Divider />

        {/* ── Cards ── */}
        <SectionLabel>{t('social.sections.label', 'Our channels')}</SectionLabel>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((s) => (
            <SectionCard key={s.title} {...s} />
          ))}
        </div>
      </div>
    </PageBase>
  )
}
