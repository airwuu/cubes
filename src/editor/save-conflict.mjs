import { isDeepStrictEqual } from 'node:util';

// Ignore frontmatter key order, but never ignore changes to field values or body.
export function samePost(a, b) {
  return Boolean(a && b && typeof a.body === 'string' && typeof b.body === 'string'
    && a.body === b.body && isDeepStrictEqual(a.meta, b.meta));
}

export function canSavePost({ exists, revisionMatches, disk, base, incoming }) {
  return !exists || revisionMatches || samePost(disk, base) || samePost(disk, incoming);
}
