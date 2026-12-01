const titles = { stats: 'Statistiques', requests: 'Demandes', products: 'Produits', settings: 'Paramètres' };
const productColors = { beige: 'Beige', brown: 'Marron', white: 'Blanc' };
const statuses = { nouvelle: 'Nouvelle', contactee: 'Contactée', confirmee: 'Confirmée', cloturee: 'Clôturée' };
const categories = { wall: 'Décorations murales — جداريات', home: 'Organisateurs maison — منظمات منزلية', decor: 'Décoration — ديكور', packs: 'Packs — باقات' };
const photoJobs = new WeakMap();
const imagePath = image => image.startsWith('assets/') ? '/' + image : image;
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

function clearContent() {
  content.replaceChildren();
}

function showLogin(feedback = '') {
  renderVersion++;
  clearContent();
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
      <ul>${order.items.map(item => `<li>${item.quantity} × ${escapeHTML(item.name)}${Object.hasOwn(productColors, item.color) ? ' · ' + productColors[item.color] : ''} · ${item.price == null ? 'Sur devis' : item.price + ' DH / unité'}</li>`).join('')}</ul>
      <form data-request="${escapeHTML(order.id)}" class="admin-actions">
        <label>Statut <select name="status">${options(statuses, order.status)}</select></label>
        <button class="button primary" type="submit">Enregistrer</button>
      </form></div>
    </details></li>`).join('')}</ul>` : '<p>Aucune demande sur cette page.</p>'}
    <div class="admin-actions"><button type="button" class="button outline" data-page="-1" ${requestPage ? '' : 'disabled'}>Précédent</button>
    <button type="button" class="button outline" data-page="1" ${data.next ? '' : 'disabled'}>Suivant</button></div>`;
}

function imageDescriptionFields(description = {}) {
  return `<div class="admin-image-descriptions">
    <label>Description de cette photo (FR)<textarea data-photo-fr rows="5" maxlength="6000">${escapeHTML(description.fr)}</textarea></label>
    <label>Description de cette photo (AR)<textarea data-photo-ar rows="5" maxlength="6000" dir="rtl" lang="ar">${escapeHTML(description.ar)}</textarea></label>
  </div>`;
}

function productForm(product) {
  const field = (name, label, attributes = '') => `<label>${label}<input name="${name}" value="${escapeHTML(product[name])}" ${attributes}></label>`;
  return `<form class="admin-form" data-product="${product.id ?? ''}">
    ${field('name', 'Nom', 'required maxlength="100"')}
    <label>Catégorie<select name="type">${options(categories, product.type)}</select></label>
    ${field('marketPrice', 'Prix du marché en DH (facultatif)', 'type="number" min="0" max="100000" step=".01"')}
    ${field('price', 'Prix actuel en DH', 'type="number" min="0" max="100000" step=".01" placeholder="Sur demande"')}
    ${product.images?.length ? `<fieldset class="full admin-gallery">
      <legend>Photos à conserver</legend>
      ${product.images.map((image, index) => `<div class="admin-image-entry" data-gallery-entry>
        <label class="admin-image-label"><img src="${escapeHTML(imagePath(image))}" alt="" width="68" height="68"><span><input type="checkbox" name="keepImages" value="${escapeHTML(image)}" checked> Photo ${index + 1}</span></label>
        ${imageDescriptionFields(product.imageDescriptions?.[index])}
      </div>`).join('')}
    </fieldset>` : ''}
    <div class="full admin-photo-field">
      <label>${product.id ? 'Ajouter des photos' : 'Photos du produit'}
        <input name="photo" type="file" accept="image/*,.heic,.heif,.tif,.tiff" multiple ${product.id ? '' : 'required'}>
      </label>
      <small>Jusqu’à 6 photos par produit, 20 Mo par fichier. HEIC et TIFF acceptés.</small>
      <p class="admin-photo-status" role="status"></p>
      <div class="admin-gallery admin-gallery-preview"></div>
    </div>
    ${field('details', 'Dimensions ou détails', 'maxlength="160"')}
    ${field('alt', 'Texte alternatif de la photo', 'maxlength="160"')}
    ${field('nameAr', 'Nom en arabe (facultatif)', 'maxlength="100" dir="rtl" lang="ar"')}
    ${field('detailsAr', 'Détails en arabe (facultatif)', 'maxlength="160" dir="rtl" lang="ar"')}
    <label class="full">Description générale en arabe (facultatif)<textarea name="descriptionAr" rows="9" maxlength="10000" dir="rtl" lang="ar">${escapeHTML(product.descriptionAr)}</textarea></label>
    <label class="full">Description générale<textarea name="description" rows="9" maxlength="10000">${escapeHTML(product.description)}</textarea></label>
    <label class="full checkbox"><input type="checkbox" name="active" ${product.active ? 'checked' : ''}> Visible dans le catalogue</label>
    <button class="button primary" type="submit">${product.id ? 'Enregistrer' : 'Ajouter le produit'}</button>
  </form>`;
}

function renderProducts(data) {
  content.innerHTML = `<details class="admin-panel"><summary>Ajouter un produit</summary>${productForm({ active: true })}</details>
    <ul class="admin-list">${data.products.map(product => `<li class="admin-panel"><details><summary class="admin-product-summary">
      <img src="${escapeHTML(imagePath(product.image))}" alt="" loading="lazy" width="64" height="64">
      <span><strong>${escapeHTML(product.name)}</strong><small>${product.marketPrice == null ? '' : `<del>${product.marketPrice} DH</del> `}${product.price == null ? 'Sur demande' : product.price + ' DH'} · ${product.active ? 'Visible' : 'Masqué'}</small></span>
    </summary>${productForm(product)}</details></li>`).join('')}</ul>`;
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
  clearContent();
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
content.addEventListener('change', async event => {
  const input = event.target;
  if (!input.matches('input[name="photo"]')) return;
  const field = input.closest('.admin-photo-field');
  const preview = field.querySelector('.admin-gallery-preview');
  const status = field.querySelector('.admin-photo-status');
  const files = [...input.files];
  preview.replaceChildren();
  input.setCustomValidity('');
  if (!files.length) {
    photoJobs.delete(input);
    status.textContent = '';
    return;
  }
  if (files.length <= 6) {
    preview.innerHTML = files.map((_, index) => `<div class="admin-image-entry" data-gallery-entry>
      <div class="admin-image-label"><img alt="Aperçu de la photo ${index + 1}" width="68" height="68" hidden><strong>Nouvelle photo ${index + 1}</strong></div>
      ${imageDescriptionFields()}
    </div>`).join('');
  }
  status.textContent = 'Préparation des photos…';
  const job = encodePhotos(files);
  photoJobs.set(input, job);
  try {
    const photos = await job;
    if (photoJobs.get(input) !== job || !input.isConnected) return;
    const previews = preview.querySelectorAll('img');
    for (const [index, photo] of photos.entries()) {
      previews[index].src = 'data:image/webp;base64,' + photo;
      previews[index].hidden = false;
    }
    status.textContent = '';
  } catch (error) {
    if (photoJobs.get(input) !== job || !input.isConnected) return;
    input.setCustomValidity(error.message);
    status.textContent = error.message;
  }
});

async function decodeImage(file, url) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
      const { heicTo } = await import('/admin/vendor/heic-to.js');
      return heicTo({ blob: file, type: 'bitmap' });
    }
    if (/tiff?/i.test(file.type) || /\.tiff?$/i.test(file.name)) {
      const { default: tiff } = await import('/admin/vendor/tiff.js');
      const buffer = await file.arrayBuffer();
      const [page] = tiff.decode(buffer);
      const width = page?.t256?.[0];
      const height = page?.t257?.[0];
      if (!width || !height || width * height > 50_000_000) throw new Error('Dimensions TIFF non prises en charge.');
      tiff.decodeImage(buffer, page);
      const rgba = tiff.toRGBA8(page);
      return createImageBitmap(new ImageData(new Uint8ClampedArray(rgba), width, height));
    }
    throw new Error('Format non reconnu.');
  }
}

async function encodePhoto(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name} dépasse 20 Mo.`);
  const url = URL.createObjectURL(file);
  let image;
  try {
    try { image = await decodeImage(file, url); }
    catch { throw new Error(`Impossible de lire « ${file.name} ». Essayez de l’exporter en JPEG ou PNG.`); }
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const canvas = document.createElement('canvas');
    const maxSide = Math.max(width, height);
    for (const size of [1280, 900]) {
      const ratio = Math.min(1, size / maxSide);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [.84, .68, .5, .35]) {
        const result = canvas.toDataURL('image/webp', quality);
        if (result.startsWith('data:image/webp;base64,') && result.length <= 320_023) return result.split(',')[1];
      }
    }
    throw new Error(`Impossible d’optimiser « ${file.name} ». Choisissez une image plus petite.`);
  } finally {
    image?.close?.();
    URL.revokeObjectURL(url);
  }
}

async function encodePhotos(files) {
  if (files.length > 6) throw new Error('Sélectionnez six photos au maximum.');
  const encoded = [];
  for (const file of files) encoded.push(await encodePhoto(file));
  return encoded;
}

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
      data.marketPrice = data.marketPrice === '' ? null : Number(data.marketPrice);
      data.active = form.elements.active.checked;
      if (data.marketPrice !== null && (data.price === null || data.marketPrice <= data.price)) {
        throw new Error('Le prix du marché doit être supérieur au prix actuel.');
      }
      const input = form.elements.photo;
      const files = [...input.files];
      const kept = [...form.querySelectorAll('[name="keepImages"]:checked')];
      const keptEntries = kept.map(checkbox => checkbox.closest('[data-gallery-entry]'));
      const newEntries = [...form.querySelectorAll('.admin-gallery-preview [data-gallery-entry]')];
      data.keepImages = kept.map(checkbox => checkbox.value);
      data.imageDescriptions = [...keptEntries, ...newEntries].map(entry => ({
        fr: entry.querySelector('[data-photo-fr]').value,
        ar: entry.querySelector('[data-photo-ar]').value
      }));
      delete data.photo;
      if (!data.keepImages.length && !files.length) throw new Error('Choisissez au moins une photo.');
      if (data.keepImages.length + files.length > 6) throw new Error('Conservez six photos au maximum par produit.');
      data.photos = await (photoJobs.get(input) || encodePhotos(files));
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
