/** Longest pet name we keep. The card truncates further; this bounds storage. */
export const MAX_NAME = 32;

const SPACE_LIKE = new Set([9, 10, 11, 12, 13]); // tab, newline, vtab, formfeed, CR

/**
 * Make a user-supplied name safe to print in a terminal and embed in an SVG.
 * A name is typed by the user, read back from disk, and rendered in both
 * places, so a stray escape byte could retitle a terminal or hide text.
 *
 * ponytail: drops control bytes rather than parsing escape sequences — no
 * escape byte means no sequence, and the leftover `[31m` is merely ugly. Parse
 * properly only if someone complains about the residue.
 *
 * Returns '' when nothing survives, so callers can keep the previous name.
 */
export function safeName(raw: string): string {
  return stripControl(raw).replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
}

/** Control bytes out; tab/newline/CR become spaces. Length and spacing preserved. */
export function stripControl(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (SPACE_LIKE.has(code)) out += ' ';
    else if (code < 0x20 || (code >= 0x7f && code <= 0x9f))
      continue; // C0 / DEL / C1
    else out += ch;
  }
  return out;
}
