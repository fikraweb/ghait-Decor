let products = [
  { id: 1, price: 299, description: 'Colonne à cinq niches ouvertes pour ranger des sacs, des plantes ou des objets décoratifs.', name: 'Colonne à niches', type: 'niches', label: 'Niches', alt: 'Deux colonnes à cinq niches avec plantes et sacs' },
  { id: 2, description: 'Colonne à niches mise en valeur par un éclairage intégré.', name: 'Colonne à niches éclairée', type: 'niches', label: 'Niches', alt: 'Colonne blanche avec éclairage dans les niches', details: 'MDF 18 · 170 × 28 cm', price: 399 },
  { id: 3, price: 349, description: 'Miroir à cadre effet bois avec étagères latérales pour les produits de toilette.', name: 'Miroir avec étagères latérales', type: 'salle-de-bain', label: 'Salle de bain', alt: 'Miroir à cadre effet bois avec étagères à droite', details: '60 × 65 cm' },
  { id: 4, price: 479, description: 'Meuble mural blanc associant un miroir et des étagères ouvertes.', name: 'Rangement mural avec miroir', type: 'salle-de-bain', label: 'Salle de bain', alt: 'Rangement mural à finition blanche avec miroir et étagères' },
  { id: 5, price: 79, description: 'Supports blancs de forme ronde, présentés en plusieurs diamètres.', name: 'Supports ronds', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs et ronds de plusieurs diamètres' },
  { id: 6, price: 89, description: 'Supports blancs à bord festonné, présentés en plusieurs tailles.', name: 'Supports festonnés', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs à bord festonné de plusieurs tailles' },
  { id: 7, price: 85, description: 'Supports blancs carrés aux coins arrondis, présentés en plusieurs tailles.', name: 'Supports carrés', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs carrés aux coins arrondis' }
];

let managed = false;
let whatsappNumber = '212666751297';

function escapeHTML(value) {
  const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => symbols[character]);
}

async function loadConfiguration() {
  if (!location.protocol.startsWith('http')) return;
  try {
    const response = await fetch('/api/site', { signal: AbortSignal.timeout(1800) });
    if (!response.ok) return;
    const config = await response.json();
    if (!Array.isArray(config.products) || !config.settings) return;
    products = config.products;
    const { brand, city, phone, instagram, serviceEn, serviceAr1, serviceAr2 } = config.settings;
    managed = true;
    whatsappNumber = phone.replace(/[^0-9]/g, '');
    for (const [selector, value] of [
      ['[data-brand], .footer-brand strong', brand],
      ['#contact-location', city], ['#contact-phone', phone],
      ['#hero-service-line', serviceEn],
      ['#services li:nth-child(1)', serviceAr1],
      ['#services li:nth-child(2)', serviceAr2]
    ]) {
      for (const element of document.querySelectorAll(selector)) element.textContent = value;
    }
    document.querySelector('.header-brand').setAttribute('aria-label', brand + ', accueil');
    document.title = brand + ' — Rangements & décoration';
    document.querySelector('.footer-legal').textContent =
      `© ${new Date().getFullYear()} ${brand} · ${city} · Tous droits réservés`;
    for (const link of document.querySelectorAll('a[href*="wa.me/"], a[href^="tel:"], a[href*="instagram.com/"]')) {
      if (link.protocol === 'tel:') link.href = 'tel:+' + whatsappNumber;
      else if (link.hostname === 'wa.me') {
        const url = new URL(link.href);
        url.pathname = '/' + whatsappNumber;
        link.href = url.href;
      } else {
        link.href = 'https://www.instagram.com/' + instagram + '/';
        link.textContent = '@' + instagram;
      }
    }
    fetch('/api/visit', { method: 'POST', keepalive: true }).catch(() => {});
  } catch {
    // The original catalogue is available when the admin service is offline.
  }
}

async function initializeCatalogue() {
  await loadConfiguration();

  const grid = document.querySelector('#products');
  document.querySelector('#catalogue-empty').hidden = products.length > 0;
  document.querySelector('#cart-checkout-privacy').hidden = !managed;
  const filters = document.querySelector('.filters');
  const status = document.querySelector('#catalogue-status');
  const dialog = document.querySelector('#product-dialog');
  const dialogPhoto = document.querySelector('#dialog-photo');
  const dialogTitle = document.querySelector('#dialog-title');
  const dialogCategory = document.querySelector('#dialog-category');
  const dialogDetails = document.querySelector('#dialog-details');
  const dialogDescription = document.querySelector('#dialog-description');
  const dialogPrice = document.querySelector('#dialog-price');
  const dialogAdd = document.querySelector('#dialog-add');
  const openCart = document.querySelector('#open-cart');
  const cartDialog = document.querySelector('#cart-dialog');
  const cartCount = document.querySelector('#cart-count');
  const cartStatus = document.querySelector('#cart-status');
  const cartItems = document.querySelector('#cart-items');
  const cartEmpty = document.querySelector('#cart-empty');
  const cartSummary = document.querySelector('#cart-summary');
  const cartOrder = document.querySelector('#cart-order');
  const checkout = document.querySelector('#cart-checkout');
  const checkoutHint = document.querySelector('#cart-checkout-hint');
  const customerName = checkout.elements.namedItem('customerName');
  const customerPhone = checkout.elements.namedItem('customerPhone');
  const customerCity = checkout.elements.namedItem('customerCity');
  const cartKey = 'ghaith-decor-cart';
  let activeProduct;
  let cart = readCart();

  function readCart() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(cartKey));
      return new Map(products.flatMap(({ id }) => {
        const quantity = saved?.[id];
        return Number.isInteger(quantity) && quantity > 0 ? [[id, Math.min(quantity, 99)]] : [];
      }));
    } catch {
      return new Map();
    }
  }

  function priceLabel(product) {
    return product.price == null ? 'Prix sur demande' : `${product.price} DH · indicatif`;
  }

  function whatsAppLink(message) {
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
  }

  function updateAddButton(button, product) {
    const quantity = cart.get(product.id) || 0;
    const label = quantity ? 'Ajouter un autre' : 'Ajouter au panier';
    button.textContent = label;
    button.setAttribute('aria-label', `${label} : ${product.name}`);
  }

  function updateCart(product, step) {
    if (step > 0 && cart.get(product.id) === 99) {
      cartStatus.textContent = `Limite de 99 unités atteinte pour ${product.name}.`;
      return;
    }
    const quantity = Math.max(0, Math.min(99, (cart.get(product.id) || 0) + step));
    if (quantity) cart.set(product.id, quantity);
    else cart.delete(product.id);
    try {
      window.localStorage.setItem(cartKey, JSON.stringify(Object.fromEntries(cart)));
    } catch {
      // The cart remains available for the current page when storage is unavailable.
    }
    renderCart();
    cartStatus.textContent = quantity === 0 ? `${product.name} retiré du panier.` : `${product.name} dans le panier. Quantité : ${quantity}.`;
  }

  function renderCart() {
    const selected = products.filter(product => cart.has(product.id));
    const count = [...cart.values()].reduce((total, quantity) => total + quantity, 0);
    for (const product of products) {
      const addButton = grid.querySelector(`[data-add-product="${product.id}"]`);
      if (addButton) updateAddButton(addButton, product);
    }
    if (activeProduct) updateAddButton(dialogAdd, activeProduct);
    cartCount.textContent = count;
    openCart.setAttribute('aria-label', `Panier, ${count} ${count === 1 ? 'article' : 'articles'}`);
    cartEmpty.hidden = count > 0;
    cartSummary.hidden = checkout.hidden = count === 0;
    cartItems.innerHTML = selected.map(product => {
      const quantity = cart.get(product.id);
      return `<li class="cart-item">
        <img class="cart-thumbnail" src="${escapeHTML(photoPath(product))}" alt="" width="72" height="72" decoding="async">
        <div class="cart-item-info"><strong>${escapeHTML(product.name)}</strong><p>${priceLabel(product)}</p></div>
        <div class="cart-quantity">
          <button type="button" data-product="${product.id}" data-step="-1" aria-label="Retirer une unité : ${escapeHTML(product.name)}">−</button>
          <span aria-label="Quantité">${quantity}</span>
          <button type="button" data-product="${product.id}" data-step="1" aria-label="Ajouter une unité : ${escapeHTML(product.name)}" ${quantity >= 99 ? 'disabled' : ''}>+</button>
        </div>
      </li>`;
    }).join('');
    const total = selected.reduce((sum, product) => sum + (product.price || 0) * cart.get(product.id), 0);
    const onRequest = selected.some(product => product.price == null);
    cartSummary.textContent = onRequest
      ? (total ? `Sous-total indicatif : ${total} DH. Certains prix sont sur demande.` : 'Prix à confirmer sur WhatsApp.')
      : `Total indicatif : ${total} DH.`;
    if (!count) checkout.reset();
    updateCheckout();
  }

  function updateCheckout() {
    const name = customerName.value.trim();
    const phone = customerPhone.value.trim();
    const city = customerCity.value.trim();
    const normalizedPhone = phone.replace(/[\s.()-]/g, '');
    const phoneValid = /^\+?[0-9]{8,15}$/.test(normalizedPhone);
    customerName.setCustomValidity(name ? '' : 'Indiquez votre nom.');
    customerPhone.setCustomValidity(phoneValid ? '' : 'Vérifiez votre numéro de téléphone.');
    customerCity.setCustomValidity(city ? '' : 'Indiquez votre ville.');
    const ready = cart.size > 0 && checkout.checkValidity();
    cartOrder.hidden = !ready;
    checkoutHint.hidden = ready;
    checkoutHint.textContent = name && phone && city && !phoneValid
      ? 'Entrez un numéro de téléphone valide, avec 8 à 15 chiffres.'
      : 'Renseignez les trois champs pour confirmer votre demande.';
    return ready ? { name, phone, city } : null;
  }

  checkout.addEventListener('input', updateCheckout);
  checkout.addEventListener('change', updateCheckout);
  let pendingCheckout = null;
  let submitting = false;
  checkout.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    const customer = updateCheckout();
    if (!customer) {
      checkout.reportValidity();
      return;
    }
    const lines = products.filter(product => cart.has(product.id))
      .map(product => `- ${cart.get(product.id)} × ${product.name}`);
    const message = [
      'Bonjour Ghaith Decor ! Voici ma demande de commande :',
      ...lines,
      '',
      `Nom : ${customer.name}`,
      `Téléphone : ${customer.phone}`,
      `Ville : ${customer.city}`,
      '',
      'Pourriez-vous me confirmer les prix et la disponibilité ?'
    ].join('\n');
    if (!managed) {
      window.open(whatsAppLink(message), '_blank', 'noopener');
      return;
    }
    const items = [...cart].map(([id, quantity]) => ({ id, quantity }));
    const key = JSON.stringify({ ...customer, items });
    if (pendingCheckout?.key !== key) pendingCheckout = { key, id: crypto.randomUUID() };
    const error = document.querySelector('#cart-checkout-error');
    error.hidden = true;
    submitting = cartOrder.disabled = true;
    try {
      const response = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: pendingCheckout.id, ...customer, items }),
        signal: AbortSignal.timeout(7000)
      });
      if (!response.ok) throw new Error((await response.json()).error);
      window.location.assign(whatsAppLink(message));
    } catch (cause) {
      error.textContent = cause.message && cause.name === 'Error'
        ? cause.message
        : 'La demande n’a pas pu être enregistrée. Réessayez.';
      error.hidden = false;
    } finally {
      submitting = cartOrder.disabled = false;
    }
  });

  openCart.addEventListener('click', () => cartDialog.showModal());
  cartItems.addEventListener('click', event => {
    const button = event.target.closest('[data-product]');
    if (!button) return;
    const product = products.find(item => item.id === Number(button.dataset.product));
    updateCart(product, Number(button.dataset.step));
    const replacement = cartItems.querySelector(`[data-product="${product.id}"][data-step="${button.dataset.step}"]:not(:disabled)`);
    (replacement || cartItems.querySelector('button') || cartDialog.querySelector('.close')).focus();
  });
  window.addEventListener('storage', event => {
    if (event.key !== cartKey && event.key !== null) return;
    cart = readCart();
    renderCart();
  });
  function photoPath(product) {
    return product.image || `assets/photo-${product.id}.webp`;
  }

  function showProduct(product) {
    dialogPhoto.src = photoPath(product);
    dialogPhoto.alt = product.alt;
    activeProduct = product;
    dialogTitle.textContent = product.name;
    dialogCategory.textContent = product.label;
    dialog.scrollTop = 0;
    dialogDescription.textContent = product.description;
    dialogPrice.textContent = priceLabel(product);
    updateAddButton(dialogAdd, product);
    dialogDetails.textContent = product.details || '';
    dialogDetails.hidden = !product.details;
    dialog.showModal();
  }

  for (const product of products) {
    const card = document.createElement('article');
    card.className = 'product';
    card.dataset.type = product.type;
    card.innerHTML = `
      <button class="product-photo" type="button" aria-label="Voir la fiche : ${escapeHTML(product.name)}" aria-haspopup="dialog" aria-controls="product-dialog">
        <img src="${escapeHTML(photoPath(product))}" alt="${escapeHTML(product.alt)}" loading="lazy" decoding="async">
        <span class="photo-expand" aria-hidden="true">+</span>
      </button>
      <div class="product-info">
        <p class="category">${escapeHTML(product.label)}</p>
        <h3>${escapeHTML(product.name)}</h3>
        ${product.details ? `<p class="specs">${escapeHTML(product.details)}</p>` : ''}
        <div class="product-actions">
          <p class="product-price">${priceLabel(product)}</p>
          <button class="button primary product-add" type="button" data-add-product="${product.id}" aria-label="Ajouter au panier : ${escapeHTML(product.name)}">Ajouter au panier</button>
        </div>
      </div>`;
    card.querySelector('.product-photo').addEventListener('click', () => showProduct(product));
    const add = card.querySelector('.product-add');
    add.addEventListener('click', () => updateCart(product, 1));
    grid.append(card);
  }

  renderCart();
  openCart.hidden = false;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const productAnimations = new WeakMap();

  function animateCard(card, delay) {
    if (reducedMotion.matches || typeof card.animate !== 'function') return;
    productAnimations.get(card)?.cancel();
    const animation = card.animate(
      [
        { opacity: 0.58, transform: 'translateY(16px)', clipPath: 'inset(5% 0 0)' },
        { opacity: 1, transform: 'translateY(0)', clipPath: 'inset(0)' }
      ],
      { duration: 520, delay, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }
    );
    productAnimations.set(card, animation);
  }

  const cardObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => {
        let delay = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          animateCard(entry.target, delay);
          delay = Math.min(delay + 65, 130);
        }
      }, { threshold: 0.18 })
    : null;

  for (const card of grid.children) cardObserver?.observe(card);
  for (const section of document.querySelectorAll('.service-card, .project-step')) cardObserver?.observe(section);

  filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    const filter = button.dataset.filter;
    for (const item of filters.querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(item === button));
    }
    let count = 0;
    for (const card of grid.children) {
      card.hidden = filter !== 'all' && card.dataset.type !== filter;
      if (card.hidden) {
        productAnimations.get(card)?.cancel();
        continue;
      }
      cardObserver?.unobserve(card);
      animateCard(card, Math.min(count * 55, 110));
      count++;
    }
    document.querySelector('#catalogue-empty').hidden = count > 0;
    status.textContent = count === 1 ? '1 produit affiché' : `${count} produits affichés`;
  });

  const categoryMenu = document.querySelector('.category-menu');
  const mobileCatalogue = window.matchMedia('(max-width: 700px)');

  function syncCategoryMenu() {
    categoryMenu.open = !mobileCatalogue.matches;
  }

  syncCategoryMenu();
  mobileCatalogue.addEventListener('change', syncCategoryMenu);
  filters.hidden = false;
  dialogAdd.addEventListener('click', () => updateCart(activeProduct, 1));
  for (const modal of [dialog, cartDialog]) {
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const { left, right, top, bottom } = modal.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
        modal.close();
      }
    });
  }

}

const mobileNav = document.querySelector('.mobile-nav');
mobileNav.addEventListener('click', event => {
  if (event.target.closest('a')) mobileNav.open = false;
});
document.addEventListener('pointerdown', event => {
  if (mobileNav.open && !mobileNav.contains(event.target)) mobileNav.open = false;
});
mobileNav.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileNav.open) {
    mobileNav.open = false;
    mobileNav.querySelector('summary').focus();
  }
});
initializeCatalogue();
