let products = [
  { id: 1, price: 299, description: 'Colonne à cinq niches ouvertes pour ranger des sacs, des plantes ou des objets décoratifs.', name: 'Colonne à niches', type: 'niches', label: 'Niches', alt: 'Deux colonnes à cinq niches avec plantes et sacs' },
  { id: 2, description: 'Colonne à niches mise en valeur par un éclairage intégré.', name: 'Colonne à niches éclairée', type: 'niches', label: 'Niches', alt: 'Colonne blanche avec éclairage dans les niches', details: 'MDF 18 · 170 × 28 cm', price: 399 },
  { id: 3, price: 349, description: 'Miroir à cadre effet bois avec étagères latérales pour les produits de toilette.', name: 'Miroir avec étagères latérales', type: 'salle-de-bain', label: 'Salle de bain', alt: 'Miroir à cadre effet bois avec étagères à droite', details: '60 × 65 cm' },
  { id: 4, price: 479, description: 'Meuble mural blanc associant un miroir et des étagères ouvertes.', name: 'Rangement mural avec miroir', type: 'salle-de-bain', label: 'Salle de bain', alt: 'Rangement mural à finition blanche avec miroir et étagères' },
  { id: 5, price: 79, description: 'Supports blancs de forme ronde, présentés en plusieurs diamètres.', name: 'Supports ronds', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs et ronds de plusieurs diamètres' },
  { id: 6, price: 89, description: 'Supports blancs à bord festonné, présentés en plusieurs tailles.', name: 'Supports festonnés', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs à bord festonné de plusieurs tailles' },
  { id: 7, price: 85, description: 'Supports blancs carrés aux coins arrondis, présentés en plusieurs tailles.', name: 'Supports carrés', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs carrés aux coins arrondis' }
];

const originalProducts = new Map(products.map(product => [product.id, product]));

function localizeProduct(product) {
  const legacyTypes = { niches: 'home', 'salle-de-bain': 'wall', accessoires: 'home', office: 'decor' };
  const types = { wall: 'Décorations murales', home: 'Organisateurs maison', decor: 'Décoration', packs: 'Packs' };
  const type = legacyTypes[product.type] || product.type;
  const copy = { ...product, type, label: (arabic ? arabicCategories : types)[type] || product.label };
  if (!arabic) return copy;
  const original = originalProducts.get(product.id);
  const translations = arabicProducts[product.id];
  for (const [index, key] of ['name', 'description', 'details'].entries()) {
    copy[key] = product[key + 'Ar'] ||
      (product[key] === original?.[key] && translations?.[index]) || product[key];
  }
  copy.alt = copy.name;
  return copy;
}

let managed = false;
let whatsappNumber = '212666751297';

function escapeHTML(value) {
  const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => symbols[character]);
}

function createRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
}

async function fetchJSON(path, options, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(path, { ...options, signal: controller.signal });
    const data = await response.json();
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

async function loadConfiguration() {
  if (!location.protocol.startsWith('http')) return;
  try {
    const { response, data: config } = await fetchJSON('/api/site', {}, 1800);
    if (!response.ok) return;
    if (!Array.isArray(config.products) || !config.settings) return;
    products = config.products;
    const { brand, city, phone, instagram, serviceEn, serviceAr1, serviceAr2 } = config.settings;
    const displayBrand = arabic && brand === 'Ghaith Decor' ? 'غيث ديكور' : brand;
    const displayCity = arabic && city === 'Ouled Teima, Maroc' ? 'أولاد تايمة، المغرب' : city;
    managed = true;
    whatsappNumber = phone.replace(/[^0-9]/g, '');
    for (const [selector, value] of [
      ['[data-brand], .footer-brand strong', displayBrand],
      ['#contact-location', displayCity], ['#contact-phone', phone],
      ['#hero-service-line', arabic ? 'القصّ والحفر | نيون LED' : serviceEn],
      ['#services li:nth-child(1)', serviceAr1],
      ['#services li:nth-child(2)', serviceAr2]
    ]) {
      for (const element of document.querySelectorAll(selector)) element.textContent = value;
    }
    document.querySelector('.header-brand').setAttribute('aria-label', displayBrand + translate(', accueil', '، الصفحة الرئيسية'));
    document.title = displayBrand + translate(' — Rangements & décoration', ' — ديكور ووحدات تخزين');
    document.querySelector('.footer-legal').textContent =
      `© ${new Date().getFullYear()} ${displayBrand} · ${displayCity} · ${translate('Tous droits réservés', 'جميع الحقوق محفوظة')}`;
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
  products = products.map(localizeProduct);

  const grid = document.querySelector('#products');
  document.querySelector('#catalogue-empty').hidden = products.length > 0;
  document.querySelector('#cart-checkout-privacy').hidden = !managed;
  const filters = document.querySelector('.filters');
  const status = document.querySelector('#catalogue-status');
  const dialog = document.querySelector('#product-dialog');
  const dialogPhoto = document.querySelector('#dialog-photo');
  const dialogGallery = document.querySelector('#dialog-gallery');
  dialogGallery.setAttribute('aria-label', translate('Photos du produit', 'صور المنتج'));
  const dialogTitle = document.querySelector('#dialog-title');
  const dialogCategory = document.querySelector('#dialog-category');
  const dialogDetails = document.querySelector('#dialog-details');
  const dialogDescription = document.querySelector('#dialog-description');
  const dialogPrice = document.querySelector('#dialog-price');
  const dialogAdd = document.querySelector('#dialog-add');
  const dialogColors = document.querySelector('#dialog-colors');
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
  const checkoutError = document.querySelector('#cart-checkout-error');
  const customerName = checkout.elements.namedItem('customerName');
  const customerPhone = checkout.elements.namedItem('customerPhone');
  const customerCity = checkout.elements.namedItem('customerCity');
  const cartKey = 'ghaith-decor-cart';
  const colors = { beige: translate('Beige', 'بيج'), brown: translate('Marron', 'بني'), white: translate('Blanc', 'أبيض') };
  const selectedColors = new Map();
  const variantKey = (id, color) => `${id}:${color}`;
  const selectedColor = product => selectedColors.get(product.id) || 'beige';
  let activeProduct;
  let cart = readCart();

  function colorChoices(group, checkedColor) {
    return `<fieldset class="product-colors">
      <legend>${translate('Couleur', 'اللون')}</legend>
      <div class="color-options">${Object.entries(colors).map(([color, label]) => `
        <label class="color-option">
          <input type="radio" name="${group}" value="${color}" ${color === checkedColor ? 'checked' : ''}>
          <span class="color-chip" data-swatch="${color}" aria-hidden="true"></span>
          <span>${label}</span>
        </label>`).join('')}</div>
    </fieldset>`;
  }

  function cartLines() {
    return products.flatMap(product => Object.keys(colors).flatMap(color => {
      const quantity = cart.get(variantKey(product.id, color));
      return quantity ? [{ product, color, quantity }] : [];
    }));
  }

  function readCart() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(cartKey));
      return new Map(products.flatMap(({ id }) => Object.keys(colors).flatMap(color => {
        const key = variantKey(id, color);
        const quantity = saved?.[key] ?? (color === 'beige' ? saved?.[id] : undefined);
        return Number.isInteger(quantity) && quantity > 0 ? [[key, Math.min(quantity, 99)]] : [];
      })));
    } catch {
      return new Map();
    }
  }

  const numberFormat = new Intl.NumberFormat(arabic ? 'ar-MA' : 'fr-MA', { maximumFractionDigits: 2 });

  function amountLabel(amount) {
    return numberFormat.format(amount) + translate(' DH', ' درهم');
  }

  function priceLabel(product) {
    return product.price == null ? translate('Prix sur demande', 'السعر عند الطلب') : amountLabel(product.price);
  }

  function priceMarkup(product) {
    if (product.marketPrice == null || product.price == null) return priceLabel(product);
    return `<del class="market-price"><span class="visually-hidden">${translate('Prix du marché :', 'سعر السوق:')}</span> ${amountLabel(product.marketPrice)}</del>
      <strong class="current-price"><span class="visually-hidden">${translate('Prix actuel :', 'السعر الحالي:')}</span> ${priceLabel(product)}</strong>`;
  }

  function whatsAppLink(message) {
    return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
  }

  function updateAddButton(button, product) {
    const quantity = cart.get(variantKey(product.id, selectedColor(product))) || 0;
    const label = quantity ? translate('Ajouter un autre', 'أضف قطعة أخرى') : translate('Ajouter au panier', 'أضف إلى السلة');
    button.textContent = label;
    button.setAttribute('aria-label', `${label} : ${product.name}`);
  }

  function updateCart(product, step, color = selectedColor(product)) {
    const key = variantKey(product.id, color);
    const name = `${product.name} · ${colors[color]}`;
    if (step > 0 && cart.get(key) === 99) {
      cartStatus.textContent = `${translate('Limite de 99 unités atteinte pour', 'تم بلوغ حد 99 قطعة للمنتج')} ${name}.`;
      return;
    }
    const quantity = Math.max(0, Math.min(99, (cart.get(key) || 0) + step));
    if (quantity) cart.set(key, quantity);
    else cart.delete(key);
    try {
      window.localStorage.setItem(cartKey, JSON.stringify(Object.fromEntries(cart)));
    } catch {
      // The cart remains available for the current page when storage is unavailable.
    }
    renderCart();
    cartStatus.textContent = quantity === 0
      ? translate(`${name} retiré du panier.`, `تم حذف ${name} من السلة.`)
      : translate(`${name} dans le panier. Quantité : ${quantity}.`, `${name} في السلة. الكمية: ${quantity}.`);
  }

  function renderCart() {
    const selected = cartLines();
    const count = [...cart.values()].reduce((total, quantity) => total + quantity, 0);
    for (const product of products) {
      const addButton = grid.querySelector(`[data-add-product="${product.id}"]`);
      if (addButton) updateAddButton(addButton, product);
    }
    if (activeProduct) updateAddButton(dialogAdd, activeProduct);
    cartCount.textContent = count;
    openCart.setAttribute('aria-label', translate(`Panier, ${count} ${count === 1 ? 'article' : 'articles'}`, `السلة، عدد القطع: ${count}`));
    cartEmpty.hidden = count > 0;
    cartSummary.hidden = checkout.hidden = count === 0;
    cartItems.innerHTML = selected.map(({ product, color, quantity }) => {
      return `<li class="cart-item">
        <img class="cart-thumbnail" src="${escapeHTML(photoPath(product))}" alt="" width="72" height="72" decoding="async">
        <div class="cart-item-info"><strong>${escapeHTML(product.name)}</strong><p>${priceLabel(product)}</p><span class="cart-color"><i data-swatch="${color}" aria-hidden="true"></i>${colors[color]}</span></div>
        <div class="cart-quantity">
          <button type="button" data-product="${product.id}" data-color="${color}" data-step="-1" aria-label="${translate('Retirer une unité', 'احذف قطعة')} : ${escapeHTML(product.name)} · ${colors[color]}">−</button>
          <span aria-label="${translate('Quantité', 'الكمية')}">${quantity}</span>
          <button type="button" data-product="${product.id}" data-color="${color}" data-step="1" aria-label="${translate('Ajouter une unité', 'أضف قطعة')} : ${escapeHTML(product.name)} · ${colors[color]}" ${quantity >= 99 ? 'disabled' : ''}>+</button>
        </div>
      </li>`;
    }).join('');
    const total = selected.reduce((sum, { product, quantity }) => sum + Math.round((product.price || 0) * 100) * quantity, 0) / 100;
    const onRequest = selected.some(({ product }) => product.price == null);
    cartSummary.textContent = onRequest
      ? (total ? translate(`Sous-total : ${amountLabel(total)}. Certains prix sont sur demande.`, `المجموع الجزئي: ${amountLabel(total)}. بعض الأسعار عند الطلب.`) : translate('Prix à confirmer sur WhatsApp.', 'تُؤكَّد الأسعار عبر واتساب.'))
      : translate(`Total : ${amountLabel(total)}.`, `المجموع: ${amountLabel(total)}.`);
    if (!count) {
      checkout.reset();
      pendingCheckout = null;
      checkoutError.hidden = true;
    }
    updateCheckout();
  }

  function updateCheckout() {
    const name = customerName.value.trim();
    const phone = customerPhone.value.trim();
    const city = customerCity.value.trim();
    const latinPhone = phone.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
    const normalizedPhone = latinPhone.replace(/[\s.()-]/g, '');
    const phoneValid = /^\+?[0-9]{8,15}$/.test(normalizedPhone);
    customerName.setCustomValidity(name ? '' : translate('Indiquez votre nom.', 'أدخل اسمك.'));
    customerPhone.setCustomValidity(phoneValid ? '' : translate('Vérifiez votre numéro de téléphone.', 'تحقق من رقم هاتفك.'));
    customerCity.setCustomValidity(city ? '' : translate('Indiquez votre ville.', 'أدخل مدينتك.'));
    const ready = cart.size > 0 && checkout.checkValidity();
    cartOrder.hidden = !ready;
    checkoutHint.hidden = ready;
    checkoutHint.textContent = name && phone && city && !phoneValid
      ? translate('Entrez un numéro de téléphone valide, avec 8 à 15 chiffres.', 'أدخل رقم هاتف صالحاً من 8 إلى 15 رقماً.')
      : translate('Renseignez les trois champs pour confirmer votre demande.', 'املأ الحقول الثلاثة لتأكيد طلبك.');
    return ready ? { name, phone: latinPhone, city } : null;
  }

  function checkoutChanged() {
    checkoutError.hidden = true;
    updateCheckout();
  }
  checkout.addEventListener('input', checkoutChanged);
  checkout.addEventListener('change', checkoutChanged);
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
    const selected = cartLines();
    const lines = selected.map(({ product, quantity, color }) => `- ${quantity} × ${product.name} (${colors[color]})`);
    const message = [
      translate('Bonjour Ghaith Decor ! Voici ma demande de commande :', 'مرحباً غيث ديكور! هذا طلب الشراء الخاص بي:'),
      ...lines,
      '',
      `${translate('Nom', 'الاسم')} : ${customer.name}`,
      `${translate('Téléphone', 'الهاتف')} : ${customer.phone}`,
      `${translate('Ville', 'المدينة')} : ${customer.city}`,
      '',
      translate('Pourriez-vous me confirmer les prix et la disponibilité ?', 'هل يمكن تأكيد السعر وتوفّر المنتجات؟')
    ].join('\n');
    if (!managed) {
      window.open(whatsAppLink(message), '_blank', 'noopener');
      return;
    }
    const items = selected.map(({ product, quantity, color }) => ({ id: product.id, quantity, color }));
    const key = JSON.stringify({ ...customer, items });
    if (pendingCheckout?.key !== key) pendingCheckout = { key, id: createRequestId() };
    checkoutError.hidden = true;
    submitting = cartOrder.disabled = true;
    const confirmationLabel = cartOrder.textContent;
    cartOrder.textContent = translate('Enregistrement…', 'جارٍ التسجيل…');
    try {
      const { response, data } = await fetchJSON('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: pendingCheckout.id, ...customer, items })
      }, 7000);
      if (!response.ok) {
        checkoutError.textContent = (!arabic && data.error) || translate('La demande n’a pas pu être enregistrée. Réessayez.', 'تعذّر تسجيل الطلب. حاول من جديد.');
        checkoutError.hidden = false;
        return;
      }
      window.location.assign(whatsAppLink(message));
    } catch {
      checkoutError.textContent = translate('La demande n’a pas pu être enregistrée. Réessayez.', 'تعذّر تسجيل الطلب. حاول من جديد.');
      checkoutError.hidden = false;
    } finally {
      cartOrder.textContent = confirmationLabel;
      submitting = cartOrder.disabled = false;
    }
  });

  openCart.addEventListener('click', () => cartDialog.showModal());
  cartItems.addEventListener('click', event => {
    const button = event.target.closest('[data-product]');
    if (!button) return;
    const product = products.find(item => item.id === Number(button.dataset.product));
    const color = button.dataset.color;
    updateCart(product, Number(button.dataset.step), color);
    const replacement = cartItems.querySelector(`[data-product="${product.id}"][data-color="${color}"][data-step="${button.dataset.step}"]:not(:disabled)`);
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

  function productGallery(product) {
    return Array.isArray(product.images) && product.images.length ? product.images : [photoPath(product)];
  }

  function setGalleryPhoto(index) {
    const images = productGallery(activeProduct);
    if (!images[index]) return;
    dialogPhoto.src = images[index];
    dialogPhoto.alt = activeProduct.alt || activeProduct.name;
    const description = activeProduct.imageDescriptions?.[index];
    const preferredLanguage = arabic ? 'ar' : 'fr';
    const otherLanguage = arabic ? 'fr' : 'ar';
    const language = description?.[preferredLanguage] ? preferredLanguage : description?.[otherLanguage] ? otherLanguage : null;
    dialogDescription.textContent = language ? description[language] : activeProduct.description || '';
    dialogDescription.hidden = !dialogDescription.textContent;
    if (language) dialogDescription.lang = language;
    else dialogDescription.removeAttribute('lang');
    for (const button of dialogGallery.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.imageIndex) === index));
    }
  }

  dialogGallery.addEventListener('click', event => {
    const button = event.target.closest('[data-image-index]');
    if (button) {
      setGalleryPhoto(Number(button.dataset.imageIndex));
      dialog.scrollTop = 0;
    }
  });

  function showProduct(product) {
    activeProduct = product;
    const images = productGallery(product);
    dialogGallery.innerHTML = images.length < 2 ? '' : images.map((image, index) => `
      <button type="button" data-image-index="${index}" aria-label="${translate('Photo', 'صورة')} ${index + 1}" aria-pressed="false">
        <img src="${escapeHTML(image)}" alt="" width="48" height="48">
      </button>`).join('');
    dialogGallery.hidden = images.length < 2;
    setGalleryPhoto(0);
    dialogTitle.textContent = product.name;
    dialogCategory.textContent = product.label;
    dialog.scrollTop = 0;
    dialogPrice.innerHTML = priceMarkup(product);
    dialogColors.innerHTML = colorChoices('dialog-color', selectedColor(product));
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
      <button class="product-photo" type="button" aria-label="${translate('Voir la fiche', 'عرض تفاصيل المنتج')} : ${escapeHTML(product.name)}" aria-haspopup="dialog" aria-controls="product-dialog">
        <img src="${escapeHTML(photoPath(product))}" alt="${escapeHTML(product.alt)}" loading="lazy" decoding="async">
        <span class="photo-expand" aria-hidden="true">+</span>
      </button>
      <div class="product-info">
        <p class="category">${escapeHTML(product.label)}</p>
        <h3>${escapeHTML(product.name)}</h3>
        ${product.details ? `<p class="specs">${escapeHTML(product.details)}</p>` : ''}
        <div class="product-actions">
          <p class="product-price">${priceMarkup(product)}</p>
          ${colorChoices('product-color-' + product.id, selectedColor(product))}
          <button class="button primary product-add" type="button" data-add-product="${product.id}" aria-label="${translate('Ajouter au panier', 'أضف إلى السلة')} : ${escapeHTML(product.name)}">${translate('Ajouter au panier', 'أضف إلى السلة')}</button>
        </div>
      </div>`;
    card.querySelector('.product-photo').addEventListener('click', () => showProduct(product));
    const add = card.querySelector('.product-add');
    card.querySelector('.product-colors').addEventListener('change', event => {
      selectedColors.set(product.id, event.target.value);
      updateAddButton(add, product);
    });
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
    status.textContent = translate(count === 1 ? '1 produit affiché' : `${count} produits affichés`, `عدد المنتجات المعروضة: ${count}`);
  });

  const categoryMenu = document.querySelector('.category-menu');
  const mobileCatalogue = window.matchMedia('(max-width: 700px)');

  function syncCategoryMenu() {
    categoryMenu.open = !mobileCatalogue.matches;
  }

  syncCategoryMenu();
  mobileCatalogue.addEventListener('change', syncCategoryMenu);
  filters.hidden = false;
  dialogColors.addEventListener('change', event => {
    const color = event.target.value;
    selectedColors.set(activeProduct.id, color);
    const cardOption = grid.querySelector(`input[name="product-color-${activeProduct.id}"][value="${color}"]`);
    if (cardOption) cardOption.checked = true;
    renderCart();
  });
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
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  mobileNav.open = false;
  const target = document.getElementById(link.hash.slice(1));
  if (target) {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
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
