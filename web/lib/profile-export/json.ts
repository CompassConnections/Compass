import {ProfileExport} from './model'

/**
 * The machine-readable export, for another platform to read in.
 *
 * Deliberately not `me/data` (Settings, "Download all my data"): that one is the GDPR copy of every
 * row we store, named after our columns, and it changes whenever a column does. This one is a
 * published format. Its keys are stable English ids, each field also carries the label the member
 * read in their own language, and a breaking change means a new `$schema` version, never an edit of
 * this one. The format is documented in docs/profile-export.md.
 *
 * Also carries a schema.org `Person` (`jsonLd`), the vocabulary search engines and most importers
 * already understand.
 */

export const PROFILE_EXPORT_SCHEMA = 'https://compassmeet.com/schemas/profile-export/v1'

export function toExportJson(data: ProfileExport) {
  return {
    $schema: PROFILE_EXPORT_SCHEMA,
    exported_at: data.exportedAt.toISOString(),
    locale: data.locale,
    audience: data.audience,
    source: {name: 'Compass', url: data.url},
    name: data.name,
    username: data.username,
    summary: data.summary,
    headline: data.headline ?? null,
    keywords: data.keywords,
    bio: data.bio
      ? {
          text: data.bio.text,
          blocks: data.bio.blocks,
        }
      : null,
    photos: data.photos,
    // Added 2026-12-05, after `bio` as on the page. Additive, so still v1.
    space_sections: data.spaceSections.map((section) => ({
      key: section.key,
      label: section.heading,
      reasons: section.reasons ?? null,
      words: section.words ?? null,
      facts: section.facts.map((fact) => ({key: fact.key, label: fact.label, items: fact.items})),
    })),
    sections: data.sections.map((section) => ({
      key: section.key,
      label: section.heading,
      fields: section.rows.map((row) => ({
        key: row.key,
        label: row.title,
        value: row.text ?? null,
        details: row.details ?? null,
        items: row.detailItems ?? row.tags ?? [],
        note: row.note ?? null,
      })),
    })),
    interests: data.interests,
    causes: data.causes,
    links: data.links,
    online_communities: data.onlineCommunities ?? null,
    accessibility_notes: data.accessibilityNotes ?? null,
    health: data.healthTicks,
    answers: data.answers.map((a) => ({
      question: a.question,
      answer: a.answer,
      acceptable: a.acceptable,
      importance: a.importance,
      explanation: a.explanation ?? null,
    })),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: data.name,
      url: data.url,
      description: data.headline ?? data.bio?.text.slice(0, 300),
      image: data.photos[0],
      knowsAbout: [...data.interests, ...data.causes],
      sameAs: data.links.map((link) => link.url),
    },
  }
}

export const toJsonString = (data: ProfileExport) => JSON.stringify(toExportJson(data), null, 2)
