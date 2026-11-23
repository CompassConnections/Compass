import ReactMarkdown, {defaultUrlTransform} from 'react-markdown'
import {CustomLink} from 'web/components/links'

// This file used to hold the generic markdown page as well (`MarkdownPage`, `MD_PATHS`, fed by
// `MarkdownPageLoader`): it fetched `public/md/<name>.md` after hydration and rendered the whole
// file inside one `prose` block. Every such page now parses its markdown at build time and takes one
// of two templates, `DocPage` or `GuidePage` (web/components/doc/), so the text reaches the served
// HTML and the pages share their typography with the rest of the product. What is left here is the
// renderer for a markdown fragment inside another page (the release notes on /news).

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
