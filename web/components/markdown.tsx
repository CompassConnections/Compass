import {capitalize} from 'lodash'
import {useRouter} from 'next/router'
import ReactMarkdown, {defaultUrlTransform} from 'react-markdown'
import {BackButton} from 'web/components/back-button'
import {Col} from 'web/components/layout/col'
import {CustomLink} from 'web/components/links'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'

// `faq` and `privacy` are deliberately absent: neither renders through this generic loader any more.
// Both parse their markdown at build time (see web/lib/faq.ts and web/lib/markdown-doc.ts) so the
// text reaches the served HTML and the pages can section, deep-link, and — for the FAQ — search it,
// none of which is possible with the file as one opaque blob fetched after hydration.
export const MD_PATHS = ['constitution', 'financials', 'members', 'support', 'tips-bio'] as const

type Props = {
  content: string
  filename: (typeof MD_PATHS)[number]
}

export const CustomMarkdown = ({
  children,
  resolveLink,
}: {
  children: string
  // Rewrites link targets (not image sources) before rendering, e.g. to point repo-relative links at GitHub.
  resolveLink?: (href: string) => string
}) => {
  return (
    <ReactMarkdown
      urlTransform={(url, key, node) =>
        defaultUrlTransform(
          resolveLink && key === 'href' && node.tagName === 'a' ? resolveLink(url) : url,
        )
      }
      components={{
        a: ({node: _node, children, ...props}) => <CustomLink {...props}>{children}</CustomLink>,
      }}
    >
      {children}
    </ReactMarkdown>
  )
}

export default function MarkdownPage({content, filename}: Props) {
  const title = /[A-Z]/.test(filename) ? filename : capitalize(filename)
  const router = useRouter()
  const {query} = router
  const fromSignup = query.fromSignup === 'true'

  const backButton = fromSignup && <BackButton className="-ml-2 self-start" />

  const formattedContent = (
    <Col className="items-center">
      <Col className="items-center justify-center mb-8 max-w-5xl">
        <Col className="w-full rounded-detail px-4 py-4 sm:px-6 space-y-4">
          {backButton}
          <div className={'custom-link doc-prose mt-0! prose prose-neutral dark:prose-invert'}>
            <CustomMarkdown>{content}</CustomMarkdown>
          </div>
        </Col>
      </Col>
    </Col>
  )

  if (fromSignup) return formattedContent

  return (
    <PageBase trackPageView={filename} className={'col-span-8'}>
      <SEO title={title} description={title} url={`/` + filename} />
      {formattedContent}
    </PageBase>
  )
}
