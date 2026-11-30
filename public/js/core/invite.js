// Invitation links: `<origin>/einladung/<group id>.<secret>`. Pure, no DOM.

const TOKEN = /([a-z0-9]{6,32}\.[A-Za-z0-9_-]{10,40})/;

/**
 * The invite token in pasted text, or null. Accepts the whole link from any address (also an older one of the
 * app), a link inside a longer message ("Komm in unsere Gruppe: https://…"), or just the token.
 */
export function inviteToken(text) {
  const s = String(text ?? '').trim();
  const inLink = s.match(new RegExp(`/einladung/${TOKEN.source}(?![A-Za-z0-9_-])`));
  if (inLink) return inLink[1];
  const bare = s.match(new RegExp(`^${TOKEN.source}$`));
  return bare ? bare[1] : null;
}
