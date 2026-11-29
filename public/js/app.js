// Entry: routes, live refresh, edge-swipe back for the installed app.
import { route, start, refresh, back, guard, navigate } from './router.js';
import { store } from './store.js';
import { registerUpdates } from './update.js';
import welcome from './views/welcome.js';
import profile from './views/profile.js';
import join from './views/join.js';
import home from './views/home.js';
import { groupView } from './views/group.js';
import expenseForm from './views/expense-form.js';
import expenseDetail from './views/expense-detail.js';
import payment from './views/payment.js';
import activity from './views/activity.js';
import settings from './views/settings.js';
import newGroup from './views/new-group.js';

route('/', home);
route('/willkommen', welcome);
route('/profil', profile);
route('/einladung/:token', join);
route('/neu', newGroup);
route('/g/:id', groupView(''));
route('/g/:id/salden', groupView('salden'));
route('/g/:id/statistik', groupView('statistik'));
route('/g/:id/verlauf', activity);
route('/g/:id/einstellungen', settings);
route('/g/:id/neu', expenseForm);
route('/g/:id/zahlung', payment);
route('/g/:id/a/:eid', expenseDetail);
route('/g/:id/a/:eid/edit', expenseForm);

// Signed out: everything leads to the login, which then continues where the user wanted to go.
guard((path) => {
  const signedIn = !!store.user();
  if (!signedIn && !path.startsWith('/willkommen')) return `/willkommen${path === '/' ? '' : `?weiter=${encodeURIComponent(path)}`}`;
  if (signedIn && path.startsWith('/willkommen')) return '/';
  return null;
});

registerUpdates();
await store.init();
store.subscribe(() => {
  if (!store.user() && !location.pathname.startsWith('/willkommen')) navigate('/willkommen', { replace: true, dir: 'down' });
  else refresh();
});
start();

// The installed app has no browser back gesture: swipe from the left edge goes back.
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
  let x0 = null;
  let y0 = 0;
  addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    x0 = t.clientX < 24 && location.pathname !== '/' && !document.querySelector('.sheet-wrap') ? t.clientX : null;
    y0 = t.clientY;
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const t = e.changedTouches[0];
    if (t.clientX - x0 > 80 && Math.abs(t.clientY - y0) < 60) back('/');
    x0 = null;
  });
}
