// Sign in / register. Shown whenever nobody is signed in.
import { html } from '../ui/html.js';
import { store } from '../store.js';
import { navigate } from '../router.js';

export default {
  kind: 'sheet',
  render({ query }) {
    const register = query.get('neu') === '1';
    return html`
      <div class="screen welcome">
        <div class="welcome-top">
          <img class="welcome-icon" src="/icons/icon-192.png" alt="" width="84" height="84">
          <h1>splitfriends</h1>
        </div>
        <div class="segmented welcome-seg" role="tablist" style="--n:2;--i:${register ? 1 : 0}">
          <span class="segmented-thumb"></span>
          <a role="tab" aria-selected="${register ? 'false' : 'true'}" href="${withMode(query, false)}" data-replace data-dir="tab">Anmelden</a>
          <a role="tab" aria-selected="${register ? 'true' : 'false'}" href="${withMode(query, true)}" data-replace data-dir="tab">Registrieren</a>
        </div>
        <form class="welcome-form" novalidate>
          ${register ? html`<input class="field" name="name" placeholder="Dein Name" autocomplete="given-name" maxlength="40" required>` : ''}
          <input class="field" name="email" type="email" placeholder="E-Mail" autocomplete="email" autocapitalize="off" inputmode="email" required>
          <input class="field" name="password" type="password" placeholder="Passwort" autocomplete="${register ? 'new-password' : 'current-password'}" minlength="8" required>
          <p class="form-error" hidden></p>
          <button class="btn primary block" type="submit">${register ? 'Konto erstellen' : 'Anmelden'}</button>
        </form>
      </div>`;
  },
  mount(root, { query }) {
    const form = root.querySelector('form');
    const error = root.querySelector('.form-error');
    const button = form.querySelector('button');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const email = String(f.get('email')).trim();
      const password = String(f.get('password'));
      const name = String(f.get('name') ?? '').trim();
      const show = (msg) => {
        error.textContent = msg;
        error.hidden = false;
      };
      if (form.name && !name) return show('Name fehlt');
      if (!email.includes('@')) return show('E-Mail prüfen');
      if (password.length < 8) return show('Passwort: mindestens 8 Zeichen');
      button.disabled = true;
      error.hidden = true;
      try {
        if (form.name) await store.register(name, email, password);
        else await store.login(email, password);
        navigate(query.get('weiter') ?? '/', { replace: true, dir: 'down' });
      } catch (err) {
        show(err.status ? err.message : 'Keine Verbindung');
        button.disabled = false;
      }
    });
  },
};

function withMode(query, register) {
  const q = new URLSearchParams(query);
  if (register) q.set('neu', '1');
  else q.delete('neu');
  const s = q.toString();
  return `/willkommen${s ? `?${s}` : ''}`;
}
