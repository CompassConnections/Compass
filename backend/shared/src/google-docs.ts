// Apart from `parse.ts`, which loads jsdom: the tests cannot load that, and this is worth testing.

/**
 * The id of a Google Doc, from any link to the document itself: `/edit`, `/preview`, `/view`,
 * `/mobilebasic`, `/copy`, nothing at all, with or without the `/u/1` of a second account.
 *
 * The importer reads the document's export in place of the link, and has to for every one of them:
 * what the link serves is the editor, an application with no text of the document in its page. Only
 * `/edit` and `/preview` were known here once, so a link ending in `/view` was read as it was, and
 * the import came back with Google's notice about our browser, or with the editor's menus ("File",
 * "Edit", "View", "Tools", "Help"), as the bio.
 *
 * Not `/d/e/{id}/pub` or `/d/{id}/pub`, a document published to the web: that page holds the text
 * and reads as any other, and a published document is not always shared, so it may have no export.
 */
export function extractGoogleDocId(url: string) {
  // const patterns = [
  //   /\/document\/d\/([a-zA-Z0-9-_]+)\/edit/, // standard /d/{id}/edit format
  //   /\/document\/d\/([a-zA-Z0-9-_]+)\/preview/, // standard /d/{id}/preview format
  //   // /d/{id} with nothing after it. Not /d/e/{id}, a published page, which has no export.
  //   /\/document\/d\/(?!e\/)([a-zA-Z0-9-_]+)\/?(?:[?#]|$)/,
  //   // /id=([a-zA-Z0-9-_]+)/, // ?id= query param format (catches false negatives)
  //   // /^([a-zA-Z0-9-_]+)$/, // raw ID passed directly (catches false negatives)
  // ]
  const match = url.match(
    /\/document\/(?:u\/\d+\/)?d\/(?!e\/)([a-zA-Z0-9-_]+)(?:\/([a-zA-Z]*))?(?:[/?#]|$)/,
  )
  if (!match) return null
  const [, id, view] = match
  return view === 'pub' ? null : id
}
