const titles = { stats: 'Statistiques', requests: 'Demandes', products: 'Produits', settings: 'Paramètres' };
const statuses = { nouvelle: 'Nouvelle', contactee: 'Contactée', confirmee: 'Confirmée', cloturee: 'Clôturée' };
const categories = { niches: 'Niches et étagères', 'salle-de-bain': 'Salle de bain', accessoires: 'Accessoires' };
const labels = { brand: 'Nom du site', city: 'Localisation', phone: 'Téléphone et WhatsApp (format international)', instagram: 'Identifiant Instagram', serviceEn: 'Service en anglais', serviceAr1: 'Service arabe, ligne 1', serviceAr2: 'Service arabe, ligne 2' };
const loginView = document.querySelector('#login-view');
const loginForm = document.querySelector('#login-form');
const loginMessage = document.querySelector('#login-message');
const dashboard = document.querySelector('#dashboard');
const nav = document.querySelector('#admin-nav');
const content = document.querySelector('#view-content');
const message = document.querySelector('#admin-message');
const title = document.querySelector('#view-title');
let currentView = 'stats';
let requestPage = 0;
let renderVersion = 0;

function escapeHTML(value) {
  const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => symbols[character]);
}

async function api(path, method = 'GET', data) {
  const response = await fetch('/api/admin/' + path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined
  });
  let result;
  try { result = await response.json(); }
  catch { throw new Error('Le service d’administration est indisponible.'); }
  if (!response.ok) {
    const error = new Error(result.error || 'Une erreur est survenue.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function showLogin(feedback = '') {
  renderVersion++;
  content.replaceChildren();
  dashboard.hidden = true;
  loginView.hidden = false;
  loginForm.reset();
  loginMessage.textContent = feedback;
}

async function runForm(form, action, feedback) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try { await action(); }
  catch (error) { feedback(error); }
  finally { button.disabled = false; }
}

function options(values, selected) {
  return Object.entries(values).map(([key, value]) => `<option value="${key}" ${key === selected ? 'selected' : ''}>${value}</option>`).join('');
}

function renderStats(data) {
  const visits = data.visits.reduce((total, day) => total + day.views, 0);
  const requests = data.requests.reduce((total, row) => total + row.count, 0);
  const maximum = Math.max(1, ...data.visits.map(row => row.views));
  content.innerHTML = `<dl class="admin-metrics">
    <div><dt>Pages vues · 30 jours</dt><dd>${visits}</dd></div>
    <div><dt>Demandes enregistrées</dt><dd>${requests}</dd></div>
    <div><dt>Produits visibles</dt><dd>${data.products.active} / ${data.products.total}</dd></div>
  </dl>
  <section class="admin-panel"><h2>Pages vues par jour</h2>
  ${visits ? `<ul class="admin-days">${data.visits.map(row => `<li><time>${escapeHTML(row.day)}</time><span aria-hidden="true" style="--bar:${row.views / maximum * 100}%"></span><strong>${row.views}</strong></li>`).join('')}</ul>` : '<p>Aucune page vue enregistrée.</p>'}
  </section>
  <section class="admin-panel"><h2>Demandes par statut</h2>
  <ul>${Object.entries(statuses).map(([key, label]) => `<li>${label} : ${data.requests.find(row => row.status === key)?.count ?? 0}</li>`).join('')}</ul></section>
  <section class="admin-panel"><h2>Produits les plus demandés</h2>
  ${data.popular.length ? `<ol>${data.popular.map(item => `<li>${escapeHTML(item.name)} · ${item.quantity} unité${item.quantity === 1 ? '' : 's'}</li>`).join('')}</ol>` : '<p>Aucun produit demandé.</p>'}</section>`;
}

function renderRequests(data) {
  content.innerHTML = `<p class="admin-note">Une demande est enregistrée quand le client confirme son panier. Son envoi dans WhatsApp se fait ensuite dans l’application.</p>
    ${data.requests.length ? `<ul class="admin-list">${data.requests.map(order => `<li class="admin-panel admin-order"><details>
      <summary>${escapeHTML(order.name)} · ${escapeHTML(statuses[order.status])} · ${escapeHTML(order.createdAt.slice(0, 10))}</summary>
      <div><p>Téléphone : <a href="tel:${escapeHTML(order.phone.replace(/[^+0-9]/g, ''))}">${escapeHTML(order.phone)}</a></p>
      <p>Ville : ${escapeHTML(order.city)}</p>
      <ul>${order.items.map(item => `<li>${item.quantity} × ${escapeHTML(item.name)} · ${item.price == null ? 'Sur devis' : item.price + ' DH / unité'}</li>`).join('')}</ul>
      <form data-request="${escapeHTML(order.id)}" class="admin-actions">
        <label>Statut <select name="status">${options(statuses, order.status)}</select></label>
        <button class="button primary" type="submit">Enregistrer</button>
      </form></div>
    </details></li>`).join('')}</ul>` : '<p>Aucune demande sur cette page.</p>'}
    <div class="admin-actions"><button type="button" class="button outline" data-page="-1" ${requestPage ? '' : 'disabled'}>Précédent</button>
    <button type="button" class="button outline" data-page="1" ${data.next ? '' : 'disabled'}>Suivant</button></div>`;
}

function productForm(product) {
  const field = (name, label, attributes = '') => `<label>${label}<input name="${name}" value="${escapeHTML(product[name])}" ${attributes}></label>`;
  return `<form class="admin-form" data-product="${product.id ?? ''}">
    ${field('name', 'Nom', 'required maxlength="100"')}
    <label>Catégorie<select name="type">${options(categories, product.type)}</select></label>
    ${field('price', 'Prix indicatif en DH', 'type="number" min="0" max="100000" step="1" placeholder="Sur demande"')}
    ${field('image', 'Photo (URL HTTPS ou chemin assets/…)', 'required maxlength="400"')}
    ${field('details', 'Dimensions ou détails', 'maxlength="160"')}
    ${field('alt', 'Texte alternatif de la photo', 'maxlength="160"')}
    <label class="full">Description<textarea name="description" rows="3" maxlength="600">${escapeHTML(product.description)}</textarea></label>
    <label class="full checkbox"><input type="checkbox" name="active" ${product.active ? 'checked' : ''}> Visible dans le catalogue</label>
    <button class="button primary" type="submit">${product.id ? 'Enregistrer' : 'Ajouter le produit'}</button>
  </form>`;
}

function renderProducts(data) {
  content.innerHTML = `<details class="admin-panel"><summary>Ajouter un produit</summary>${productForm({ active: true })}</details>
    <ul class="admin-list">${data.products.map(product => `<li class="admin-panel"><details><summary>${escapeHTML(product.name)} · ${product.active ? 'Visible' : 'Masqué'}</summary>${productForm(product)}</details></li>`).join('')}</ul>`;
}

function renderSettings(data) {
  content.innerHTML = `<section class="admin-panel"><h2>Informations publiques</h2>
    <form class="admin-form" id="settings-form">${Object.entries(labels).map(([key, label]) =>
      `<label>${label}<input name="${key}" value="${escapeHTML(data[key])}" maxlength="130" ${key.startsWith('serviceAr') ? 'dir="rtl" lang="ar"' : ''} required></label>`).join('')}
      <button class="button primary" type="submit">Enregistrer</button>
    </form></section>
    <section class="admin-panel"><h2>Accès administrateur</h2><p>Le mot de passe se modifie dans le secret Cloudflare <code>ADMIN_PASSWORD</code>. Une modification invalide les sessions existantes.</p></section>`;
}

const renderers = { stats: renderStats, requests: renderRequests, products: renderProducts, settings: renderSettings };
async function showView(view, feedback = '') {
  const version = ++renderVersion;
  currentView = view;
  for (const button of nav.querySelectorAll('button')) {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  title.textContent = titles[view];
  message.textContent = 'Chargement…';
  content.replaceChildren();
  try {
    const data = await api(view === 'requests' ? 'requests?page=' + requestPage : view);
    if (version !== renderVersion) return;
    renderers[view](data);
    loginView.hidden = true;
    dashboard.hidden = false;
    message.textContent = feedback;
  } catch (error) {
    if (version !== renderVersion) return;
    if (error.status === 401) showLogin(dashboard.hidden ? '' : 'Reconnectez-vous pour continuer.');
    else if (dashboard.hidden) showLogin(error.message);
    else message.textContent = error.message;
  }
}

loginForm.addEventListener('submit', event => {
  event.preventDefault();
  runForm(loginForm, async () => {
    loginMessage.textContent = '';
    await api('login', 'POST', { password: loginForm.elements.password.value });
    loginForm.reset();
    await showView('stats');
  }, error => { loginMessage.textContent = error.message; });
});
nav.addEventListener('click', event => {
  const button = event.target.closest('[data-view]');
  if (button) showView(button.dataset.view);
});
document.querySelector('#logout').addEventListener('click', async () => {
  try { await api('logout', 'POST'); showLogin('Vous êtes déconnecté.'); }
  catch (error) {
    if (error.status === 401) showLogin();
    else message.textContent = error.message;
  }
});
content.addEventListener('click', event => {
  const button = event.target.closest('[data-page]');
  if (!button) return;
  requestPage += Number(button.dataset.page);
  showView('requests');
});
content.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const view = currentView;
  const data = Object.fromEntries(new FormData(form));
  runForm(form, async () => {
    if (form.dataset.request) await api('requests/' + form.dataset.request, 'PATCH', data);
    else if (form.id === 'settings-form') await api('settings', 'PUT', data);
    else {
      data.price = data.price === '' ? null : Number(data.price);
      data.active = form.elements.active.checked;
      const id = form.dataset.product;
      await api(id ? 'products/' + id : 'products', id ? 'PUT' : 'POST', data);
    }
    if (currentView === view && form.isConnected) await showView(view, 'Modifications enregistrées.');
  }, error => {
    if (error.status === 401) showLogin('Reconnectez-vous pour continuer.');
    else message.textContent = error.message;
  });
});
showView('stats');
