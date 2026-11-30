// Join a group by pasting its invitation link. Needed in the installed app on iOS: tapping a link there always
// opens Safari, never the app, so the link has to come in through the clipboard.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { navigate } from '../router.js';
import { inviteToken } from '../core/invite.js';
import { toast } from '../ui/toast.js';

export default {
  kind: 'sheet',
  render() {
    const canPaste = !!navigator.clipboard?.readText;
    return html`
      <div class="screen sheet-screen join-link">
        <header class="bar sheet-bar">
          <button class="icon-btn" data-back="/" aria-label="Abbrechen">${icon('close')}</button>
          <h2 class="bar-title">Gruppe beitreten</h2>
          <span class="icon-btn ghost" aria-hidden="true"></span>
        </header>
        <form class="join-link-form" novalidate>
          <p class="join-link-text">Füge den Einladungslink ein, den du bekommen hast.</p>
          <div class="paste-field">
            <input class="field" name="link" type="url" inputmode="url" placeholder="https://…/einladung/…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Einladungslink">
            ${canPaste ? html`<button class="paste-btn" type="button" data-paste>${icon('clipboard', 'inline')} Einfügen</button>` : ''}
          </div>
          <p class="form-error" hidden>Das ist kein Einladungslink.</p>
          <button class="btn primary block" type="submit" disabled>Weiter</button>
        </form>
      </div>`;
  },

  mount(root) {
    const form = root.querySelector('form');
    const input = form.elements.namedItem('link');
    const error = form.querySelector('.form-error');
    const submit = form.querySelector('[type=submit]');

    const check = () => {
      const token = inviteToken(input.value);
      submit.disabled = !token;
      // Only complain about something that is clearly not a link, not while it is still being typed.
      error.hidden = !!token || input.value.trim().length < 12;
      return token;
    };
    const go = (token) => navigate(`/einladung/${token}`, { replace: true });

    input.addEventListener('input', check);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const token = check();
      if (token) go(token);
    });
    // Reading the clipboard needs a tap (iOS then shows its own "Einfügen" button); a valid link continues at once.
    form.querySelector('[data-paste]')?.addEventListener('click', async () => {
      let text = '';
      try {
        text = await navigator.clipboard.readText();
      } catch {
        return toast('Kein Zugriff auf die Zwischenablage', { error: true });
      }
      input.value = text.trim();
      const token = check();
      if (token) go(token);
      else if (!text.trim()) toast('Zwischenablage ist leer', { error: true });
    });
  },
};
