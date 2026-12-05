/**
 * The middot that joins short facts into one run ("Work · Giving"). In its own module so that both
 * the profile's row builders (`web/lib/profile/profile-details.ts`, which re-exports it) and the space
 * labels (`web/lib/spaces/labels.ts`), which the row builders import, can use it without a cycle.
 */
export const DOT_SEPARATOR = ' · '
