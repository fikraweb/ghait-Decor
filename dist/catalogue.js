const products = [
  { id: 1, name: 'Colonne à niches', type: 'niches', label: 'Niches', alt: 'Deux colonnes à cinq niches avec plantes et sacs' },
  { id: 2, name: 'Colonne à niches éclairée', type: 'niches', label: 'Niches', alt: 'Colonne blanche avec éclairage dans les niches', details: 'MDF 18 · 170 × 28 cm' },
  { id: 3, name: 'Miroir avec étagères latérales', type: 'salle-de-bain', label: 'Salle de bain', alt: 'Miroir à cadre effet bois avec étagères à droite', details: '60 × 65 cm' },
  { id: 4, name: 'Rangement mural avec miroir', type: 'salle-de-bain', label: 'Salle de bain', alt: 'Rangement mural à finition blanche avec miroir et étagères' },
  { id: 5, name: 'Supports ronds', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs et ronds de plusieurs diamètres' },
  { id: 6, name: 'Supports festonnés', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs à bord festonné de plusieurs tailles' },
  { id: 7, name: 'Supports carrés', type: 'accessoires', label: 'Accessoires', alt: 'Supports blancs carrés aux coins arrondis' }
];

const grid = document.querySelector('#products');
const filters = document.querySelector('.filters');
const status = document.querySelector('#catalogue-status');
const dialog = document.querySelector('#product-dialog');
const dialogPhoto = document.querySelector('#dialog-photo');
const dialogTitle = document.querySelector('#dialog-title');
const dialogDetails = document.querySelector('#dialog-details');
const dialogOrder = document.querySelector('#dialog-order');

function orderLink(product) {
  const message = `Bonjour Ghaith Decor ! Je suis intéressé(e) par ce produit : ${product.name}. Pourriez-vous me confirmer le prix et la disponibilité ?`;
  return `https://wa.me/212666751297?text=${encodeURIComponent(message)}`;
}

function photoPath(product) {
  return `assets/photo-${product.id}.webp`;
}

function showProduct(product) {
  dialogPhoto.src = photoPath(product);
  dialogPhoto.alt = product.alt;
  dialogTitle.textContent = product.name;
  dialogDetails.textContent = product.details || '';
  dialogDetails.hidden = !product.details;
  dialogOrder.href = orderLink(product);
  dialog.showModal();
}

for (const product of products) {
  const card = document.createElement('article');
  card.className = 'product';
  card.dataset.type = product.type;
  card.innerHTML = `
    <button class="product-photo" type="button" aria-label="Agrandir la photo : ${product.name}">
      <img src="${photoPath(product)}" alt="${product.alt}" loading="lazy" decoding="async">
      <span class="photo-expand" aria-hidden="true">+</span>
    </button>
    <div class="product-info">
      <p class="category">${product.label}</p>
      <h3>${product.name}</h3>
      ${product.details ? `<p class="specs">${product.details}</p>` : ''}
      <a href="${orderLink(product)}" target="_blank" rel="noopener" aria-label="Demander sur WhatsApp : ${product.name}">Demander sur WhatsApp</a>
    </div>`;
  card.querySelector('button').addEventListener('click', () => showProduct(product));
  grid.append(card);
}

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
    if (!card.hidden) count++;
  }
  status.textContent = count === 1 ? '1 produit affiché' : `${count} produits affichés`;
});

filters.hidden = false;
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
