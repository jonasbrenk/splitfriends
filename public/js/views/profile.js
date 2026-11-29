// Profile: name, password, sign out, app version.
import { html } from '../ui/html.js';
import { icon } from '../ui/icons.js';
import { avatar } from '../ui/bits.js';
import { store } from '../store.js';
import { navigate } from '../router.js';
import { promptText } from '../ui/pickers.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { VERSION } from '../version.js';
import { checkForUpdates } from '../update.js';
import { isTestHost, seedDemo } from '../dev-seed.js';

function passwordSheet() {
  return openSheet({
    title: 'Passwort ändern',
    focus: 'input',
    body: html`<form class="prompt stack">
      <input class="field" type="password" name="old" placeholder="Aktuelles Passwort" autocomplete="current-password">
      <input class="field" type="password" name="password" placeholder="Neues Passwort" autocomplete="new-password" minlength="8">
      <p class="form-error" hidden></p>
      <button class="btn primary block" type="submit">Ändern</button>
    </form>`,
    mount(node, close) {
      const form = node.querySelector('form');
      const error = node.querySelector('.form-error');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(form);
        try {
          if (String(f.get('password')).length < 8) throw Object.assign(new Error('Passwort: mindestens 8 Zeichen'), { status: 400 });
          await store.changePassword(String(f.get('old')), String(f.get('password')));
          close();
          toast('Passwort geändert');
        } catch (err) {
          error.textContent = err.status ? err.message : 'Keine Verbindung';
          error.hidden = false;
        }
      });
    },
  });
}

export default {
  live: true,
  render() {
    const u = store.user();
    if (!u) return '';
    return html`
      <div class="screen profile tab-root">
        <header class="bar bar-home">
          <h1 class="large-title">Profil</h1>
        </header>
        <div class="profile-head">
          ${avatar(u, 'xl')}
          <h1>${u.name}</h1>
        </div>
        <ul class="list card">
          <li><button class="row" data-rename>${icon('pencil')}<span class="row-main row-title">Name ändern</span>${icon('chevron', 'row-chevron')}</button></li>
          <li><button class="row" data-password>${icon('lock')}<span class="row-main row-title">Passwort ändern</span>${icon('chevron', 'row-chevron')}</button></li>
        </ul>
        <ul class="list card">
          <li><button class="row accent-text" data-logout><span class="row-main row-title">Abmelden</span></button></li>
          <li><button class="row danger-text" data-logout-all><span class="row-main row-title">Überall abmelden</span></button></li>
        </ul>
        <ul class="list card">
          <li><button class="row" data-update>${icon('refresh')}<span class="row-main row-title">Nach Updates suchen</span></button></li>
        </ul>
        ${isTestHost() ? html`<ul class="list card"><li><button class="row" data-seed><span class="row-main row-title">Testdaten laden</span></button></li></ul>` : ''}
        <p class="version">splitfriends ${VERSION}</p>
      </div>`;
  },
  mount(root) {
    const on = (sel, fn) => root.querySelector(sel)?.addEventListener('click', fn);
    on('[data-rename]', async () => {
      const name = await promptText({ title: 'Name', value: store.user().name });
      if (name) await store.rename(name).catch(() => toast('Keine Verbindung'));
    });
    on('[data-password]', passwordSheet);
    on('[data-update]', async (e) => {
      const btn = e.currentTarget;
      const title = btn.querySelector('.row-title');
      btn.disabled = true;
      title.textContent = 'Suche …';
      const r = await checkForUpdates();
      if (r === 'current') toast('App ist aktuell');
      else if (r === 'offline') toast('Keine Verbindung');
      title.textContent = 'Nach Updates suchen';
      btn.disabled = false;
    });
    on('[data-seed]', () => {
      seedDemo();
      toast('Testdaten geladen');
      navigate('/', { dir: 'back' });
    });
    on('[data-logout]', async () => {
      await store.logout();
      navigate('/willkommen', { replace: true, dir: 'down' });
    });
    on('[data-logout-all]', async () => {
      await store.logout(true);
      navigate('/willkommen', { replace: true, dir: 'down' });
    });
  },
};
