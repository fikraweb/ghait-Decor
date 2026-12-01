import { schema } from '../api-schema.js';

const categories = { wall: 'Décorations murales', home: 'Organisateurs maison', decor: 'Décoration', packs: 'Packs' };
const legacyCategories = { niches: 'home', 'salle-de-bain': 'wall', accessoires: 'home', office: 'decor' };
const imagePrefix = '/api/product-images/';
const productColors = ['beige', 'brown', 'white'];
const statuses = ['nouvelle', 'contactee', 'confirmee', 'cloturee'];
const defaults = {
  brand: 'Ghaith Decor',
  city: 'Ouled Teima, Maroc',
  phone: '+212 666-751297',
  instagram: 'ghaith_decor_56',
  serviceEn: 'Cutting & Engraving | Led Neon',
  serviceAr1: 'ديكورات منزلية ومكتبية مبتكرة',
  serviceAr2: 'تجهيز منصات الحفلات والمناسبات'
};
const cookieName = '__Host-ghaith-admin';
const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hmac(password, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

function sameDigest(a, b) {
  if (a.length !== b.length) return false;
  let different = 0;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return different === 0;
}

async function authenticated(request, password) {
  if (!password) return false;
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ghaith-admin=([^;]+)/)?.[1] || '';
  const match = /^(\d{10})\.([\da-f-]{36})\.([\da-f]{64})$/.exec(token);
  if (!match || Number(match[1]) <= Math.floor(Date.now() / 1000)) return false;
  return sameDigest(match[3], await hmac(password, 'session:' + match[1] + '.' + match[2]));
}

function sessionCookie(value, lifetime) {
  return `${cookieName}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${lifetime}`;
}

async function rateLimit(db, request, password, kind, max, seconds) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const key = await hmac(password || 'ghaith-public', kind + ':' + ip);
  const now = Math.floor(Date.now() / 1000);
  const result = await db.prepare(`INSERT INTO limits (key,expires,attempts) VALUES (?, ?, 1)
    ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN expires <= ? THEN 1 ELSE attempts + 1 END,
    expires = CASE WHEN expires <= ? THEN excluded.expires ELSE expires END RETURNING attempts`)
    .bind(key, now + seconds, now, now).first();
  return result.attempts <= max;
}

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validPhone(value) {
  return /^\+?[0-9]{8,15}$/.test(value.replace(/[\s.()-]/g, ''));
}

async function settings(db) {
  const row = await db.prepare('SELECT data FROM settings WHERE id=1').first();
  return { ...defaults, ...(row ? JSON.parse(row.data) : {}) };
}

async function products(db, activeOnly = false) {
  const { results } = await db.prepare('SELECT id,data,active FROM products' + (activeOnly ? ' WHERE active=1' : '') + ' ORDER BY id').all();
  return results.map(row => {
    const product = JSON.parse(row.data);
    const type = legacyCategories[product.type] || product.type;
    const images = productImages(product);
    return { ...product, type, label: categories[type], images, image: images[0], id: row.id, active: Boolean(row.active) };
  });
}

function productImages(product) {
  return Array.isArray(product?.images) && product.images.length ? product.images : product?.image ? [product.image] : [];
}

function validPrice(value) {
  return value === null || (typeof value === 'number' && value >= 0 && value <= 100000 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.000001);
}

function parseProduct(body, images, imageDescriptions, existing) {
  const name = clean(body.name, 100);
  const requestedType = clean(body.type, 35);
  const type = legacyCategories[requestedType] || requestedType;
  const price = body.price;
  const marketPrice = Object.hasOwn(body, 'marketPrice') ? body.marketPrice : existing?.marketPrice ?? null;
  if (!name || !Object.hasOwn(categories, type) || !images.length ||
      !validPrice(price) || !validPrice(marketPrice) ||
      (marketPrice !== null && (price === null || marketPrice <= price))) return null;
  return {
    name, type, label: categories[type], image: images[0], images, imageDescriptions, price, marketPrice,
    nameAr: clean(body.nameAr, 100),
    descriptionAr: clean(body.descriptionAr, 10_000),
    detailsAr: clean(body.detailsAr, 160),
    description: clean(body.description, 10_000),
    details: clean(body.details, 160),
    alt: clean(body.alt, 160) || name
  };
}

function decodePhoto(value) {
  if (typeof value !== 'string' || value.length > 700_000) return null;
  try {
    const raw = atob(value);
    if (raw.length < 24 || raw.length > 512_000 ||
        raw.slice(0, 4) !== 'RIFF' || raw.slice(8, 12) !== 'WEBP' ||
        !['VP8 ', 'VP8L', 'VP8X'].includes(raw.slice(12, 16))) return null;
    const bytes = Uint8Array.from(raw, character => character.charCodeAt(0));
    if (new DataView(bytes.buffer).getUint32(4, true) !== bytes.length - 8) return null;
    return bytes.buffer;
  } catch {
    return null;
  }
}

async function readBody(request, limit = 16_384) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    const value = JSON.parse(new TextDecoder().decode(data));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function prepareLoginLimits(db, request, password) {
  try {
    return await rateLimit(db, request, password, 'login', 8, 900);
  } catch (error) {
    if (!/no such table:\s*(?:main\.)?limits\b/i.test(String(error?.message))) throw error;
    await db.prepare(schema.find(statement => statement.startsWith('CREATE TABLE IF NOT EXISTS limits'))).run();
    return rateLimit(db, request, password, 'login', 8, 900);
  }
}

async function initializeDatabase(db) {
  const expected = ['products', 'product_images', 'settings', 'visits', 'requests', 'limits'];
  const { results } = await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  const names = new Set(results.map(row => row.name));
  if (expected.every(name => names.has(name)) &&
      await db.prepare('SELECT 1 FROM products LIMIT 1').first()) return;
  await db.batch(schema.map(statement => db.prepare(statement)));
}

async function handle({ request, env, waitUntil }) {
  const { DB: db, ADMIN_PASSWORD: password } = env;
  const { pathname, origin, searchParams } = new URL(request.url);
  const method = request.method;
  if (!db) return json({ error: 'Base de données non configurée.' }, 503);
  if (method !== 'GET' && request.headers.get('Origin') !== origin) return json({ error: 'Origine invalide.' }, 403);

  const imageRequest = /^\/api\/product-images\/([\da-f-]{36})$/i.exec(pathname);
  if (imageRequest && method === 'GET') {
    const image = await db.prepare('SELECT bytes FROM product_images WHERE id=?').bind(imageRequest[1]).first();
    if (!image) return json({ error: 'Photo introuvable.' }, 404);
    return new Response(new Uint8Array(image.bytes), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }

  if (pathname === '/api/site' && method === 'GET') {
    const [catalogue, config] = await Promise.all([products(db, true), settings(db)]);
    return json({ products: catalogue, settings: config });
  }
  if (pathname === '/api/visit' && method === 'POST') {
    const day = new Date().toISOString().slice(0, 10);
    await db.prepare('INSERT INTO visits (day,views) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET views=views+1').bind(day).run();
    return json({ ok: true });
  }
  if (pathname === '/api/requests' && method === 'POST') {
    const body = await readBody(request);
    const id = clean(body?.id, 36);
    const name = clean(body?.name, 100);
    const phone = clean(body?.phone, 24);
    const city = clean(body?.city, 80);
    if (!/^[\da-f-]{36}$/i.test(id) || !name || !city || !validPhone(phone) ||
        !Array.isArray(body?.items) || !body.items.length || body.items.length > 100) {
      return json({ error: 'Vérifiez les coordonnées et le panier.' }, 400);
    }
    if (!await rateLimit(db, request, password, 'order', 20, 600)) return json({ error: 'Trop de demandes. Réessayez dans quelques minutes.' }, 429);
    const existing = await db.prepare('SELECT 1 FROM requests WHERE id=?').bind(id).first();
    if (existing) return json({ id });
    const available = new Map((await products(db, true)).map(product => [product.id, product]));
    const variants = new Set();
    const items = [];
    for (const line of body.items) {
      const product = available.get(line?.id);
      const quantity = line?.quantity;
      const color = line?.color ?? 'beige';
      const variant = `${product?.id}:${color}`;
      if (!product || !productColors.includes(color) || variants.has(variant) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return json({ error: 'Un article a changé. Rechargez le catalogue.' }, 409);
      }
      variants.add(variant);
      items.push({ id: product.id, name: product.name, price: product.price, quantity, color, image: product.image });
    }
    await db.prepare('INSERT OR IGNORE INTO requests (id,data) VALUES (?,?)')
      .bind(id, JSON.stringify({ name, phone, city, items })).run();
    return json({ id }, 201);
  }

  if (!pathname.startsWith('/api/admin/')) return json({ error: 'Page introuvable.' }, 404);
  if (!password) return json({ error: 'Mot de passe administrateur non configuré.' }, 503);
  if (pathname === '/api/admin/login' && method === 'POST') {
    if (!await prepareLoginLimits(db, request, password)) {
      return json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' }, 429, { 'Retry-After': '900' });
    }
    const body = await readBody(request);
    const supplied = typeof body?.password === 'string' ? body.password.slice(0, 1024) : '';
    const [actual, expected] = await Promise.all([hmac(password, 'login:' + supplied), hmac(password, 'login:' + password)]);
    if (!sameDigest(actual, expected)) return json({ error: 'Mot de passe incorrect.' }, 401);
    await initializeDatabase(db);
    waitUntil(db.prepare('DELETE FROM limits WHERE expires < ?').bind(Math.floor(Date.now() / 1000) - 86400).run());
    const lifespan = 8 * 3600;
    const payload = `${Math.floor(Date.now() / 1000) + lifespan}.${crypto.randomUUID()}`;
    const signature = await hmac(password, 'session:' + payload);
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(payload + '.' + signature, lifespan) });
  }
  if (!await authenticated(request, password)) return json({ error: 'Connexion requise.' }, 401);
  if (pathname === '/api/admin/logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }
  if (pathname === '/api/admin/stats' && method === 'GET') {
    const [visits, counts, catalogue, popular] = await db.batch([
      db.prepare("SELECT day,views FROM visits WHERE day >= date('now','-29 days') ORDER BY day"),
      db.prepare('SELECT status, COUNT(*) AS count FROM requests GROUP BY status'),
      db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(active),0) AS active FROM products'),
      db.prepare(`SELECT json_extract(item.value, '$.name') AS name,
        SUM(json_extract(item.value, '$.quantity')) AS quantity
        FROM requests, json_each(requests.data, '$.items') AS item
        GROUP BY name ORDER BY quantity DESC, name LIMIT 8`)
    ]);
    return json({ visits: visits.results, requests: counts.results, products: catalogue.results[0], popular: popular.results });
  }
  if (pathname === '/api/admin/requests' && method === 'GET') {
    const page = Math.max(0, Math.min(10000, Math.trunc(Number(searchParams.get('page')) || 0)));
    const status = searchParams.get('status');
    const query = clean(searchParams.get('q'), 100);
    const conditions = [];
    const params = [];
    if (statuses.includes(status)) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (query) {
      const phone = /^[+0-9 ().-]+$/.test(query) ? query.replace(/[^0-9]/g, '') : '';
      conditions.push(`(
        instr(lower(COALESCE(json_extract(data,'$.name'),'')), lower(?)) > 0 OR
        instr(lower(COALESCE(json_extract(data,'$.city'),'')), lower(?)) > 0 OR
        instr(lower(id), lower(?)) > 0 OR
        (? <> '' AND instr(replace(replace(replace(replace(replace(replace(COALESCE(json_extract(data,'$.phone'),''),' ',''),'-',''),'.',''),'(',''),')',''),'+',''), ?) > 0)
      )`);
      params.push(query, query, query, phone, phone);
    }
    const where = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
    const { results } = await db.prepare(
      `SELECT id,created_at,status,data,COUNT(*) OVER() AS total FROM requests${where}
       ORDER BY created_at DESC,id LIMIT 31 OFFSET ?`
    ).bind(...params, page * 30).all();
    const requests = results.slice(0, 30).map(row => ({
      ...JSON.parse(row.data), id: row.id, status: row.status, createdAt: row.created_at
    }));
    const legacyIds = [...new Set(requests.flatMap(request => request.items
      .filter(line => !line.image && Number.isSafeInteger(line.id)).map(line => line.id)))];
    const covers = new Map();
    for (let start = 0; start < legacyIds.length; start += 80) {
      const ids = legacyIds.slice(start, start + 80);
      const { results: rows } = await db.prepare(
        `SELECT id,json_extract(data,'$.image') AS image FROM products WHERE id IN (${ids.map(() => '?').join(',')})`
      ).bind(...ids).all();
      for (const row of rows) covers.set(row.id, row.image);
    }
    for (const request of requests) {
      for (const line of request.items) line.image ||= covers.get(line.id) || null;
    }
    return json({ requests, total: results[0]?.total ?? 0, next: results.length > 30 });
  }
  const order = /^\/api\/admin\/requests\/([\da-f-]{36})$/i.exec(pathname);
  if (order && method === 'PATCH') {
    const body = await readBody(request);
    if (!statuses.includes(body?.status)) return json({ error: 'Statut invalide.' }, 400);
    const result = await db.prepare('UPDATE requests SET status=? WHERE id=?').bind(body.status, order[1]).run();
    return result.meta.changes ? json({ ok: true }) : json({ error: 'Demande introuvable.' }, 404);
  }
  if (pathname === '/api/admin/products' && method === 'GET') return json({ products: await products(db) });
  const item = /^\/api\/admin\/products\/(\d+)$/.exec(pathname);
  if ((item && method === 'PUT') || (pathname === '/api/admin/products' && method === 'POST')) {
    const body = await readBody(request, 4_600_000);
    if (!body || typeof body.active !== 'boolean') return json({ error: 'Vérifiez les informations du produit.' }, 400);
    const id = item ? Number(item[1]) : null;
    const row = item ? await db.prepare('SELECT data,active FROM products WHERE id=?').bind(id).first() : null;
    if (item && !row) return json({ error: 'Produit introuvable.' }, 404);
    const existing = row ? JSON.parse(row.data) : null;
    const oldImages = productImages(existing);
    const uploads = body.photos ?? (body.photo ? [body.photo] : []);
    const keep = body.keepImages ?? (body.photo ? [] : oldImages);
    if (!Array.isArray(uploads) || !Array.isArray(keep) || new Set(keep).size !== keep.length ||
        keep.some(image => !oldImages.includes(image)) || keep.length + uploads.length < 1 || keep.length + uploads.length > 6) {
      return json({ error: 'Conservez ou choisissez entre une et six images. Rechargez la fiche si elle a changé.' }, 400);
    }
    const bytes = uploads.map(decodePhoto);
    if (bytes.some(photo => !photo)) return json({ error: 'Une image WebP est invalide ou trop volumineuse.' }, 400);
    const imageIds = bytes.map(() => crypto.randomUUID());
    const images = [...keep, ...imageIds.map(imageId => imagePrefix + imageId)];
    const descriptions = body.imageDescriptions;
    if (descriptions !== undefined && (!Array.isArray(descriptions) || descriptions.length !== images.length ||
        descriptions.some(entry => !entry || typeof entry.fr !== 'string' || typeof entry.ar !== 'string'))) {
      return json({ error: 'Vérifiez les descriptions de la galerie.' }, 400);
    }
    const imageDescriptions = images.map((image, index) => {
      const entry = descriptions?.[index] ?? existing?.imageDescriptions?.[oldImages.indexOf(image)];
      return { fr: clean(entry?.fr, 6000), ar: clean(entry?.ar, 6000) };
    });
    const product = parseProduct(body, images, imageDescriptions, existing);
    if (!product) return json({ error: 'Vérifiez le nom, la catégorie et les prix. Le prix du marché doit dépasser le prix actuel.' }, 400);
    const data = JSON.stringify(product);
    const active = Number(body.active);
    const statements = imageIds.length
      ? [
          db.prepare(schema.find(statement => statement.startsWith('CREATE TABLE IF NOT EXISTS product_images'))),
          ...imageIds.map((imageId, index) => db.prepare('INSERT INTO product_images (id,bytes) VALUES (?,?)').bind(imageId, bytes[index]))
        ]
      : [];
    statements.push(item
      ? db.prepare('UPDATE products SET data=?,active=? WHERE id=? AND data=? AND active=?').bind(data, active, id, row.data, row.active)
      : db.prepare('INSERT INTO products (data,active) VALUES (?,?)').bind(data, active));
    const result = (await db.batch(statements)).at(-1);
    if (!item) return json({ id: result.meta.last_row_id }, 201);
    const applied = Boolean(result.meta.changes);
    const obsolete = applied
      ? oldImages.filter(image => image.startsWith(imagePrefix) && !keep.includes(image)).map(image => image.slice(imagePrefix.length))
      : imageIds;
    if (obsolete.length) {
      waitUntil(db.batch(obsolete.map(imageId => db.prepare(`DELETE FROM product_images WHERE id=?
        AND NOT EXISTS (SELECT 1 FROM requests, json_each(requests.data,'$.items') AS line
          WHERE json_extract(line.value,'$.image')=?)`).bind(imageId, imagePrefix + imageId))));
    }
    return applied ? json({ ok: true }) : json({ error: 'Ce produit a changé. Rechargez la fiche avant de réessayer.' }, 409);
  }
  if (pathname === '/api/admin/settings' && method === 'GET') return json(await settings(db));
  if (pathname === '/api/admin/settings' && method === 'PUT') {
    const body = await readBody(request);
    const config = Object.fromEntries(Object.keys(defaults).map(key => [key, clean(body?.[key], 130)]));
    if (Object.values(config).some(value => !value) || !config.phone.startsWith('+') || !validPhone(config.phone) ||
        !/^[a-z0-9_.]{1,30}$/i.test(config.instagram)) return json({ error: 'Vérifiez tous les champs, le téléphone et le compte Instagram.' }, 400);
    await db.prepare('INSERT INTO settings (id,data) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').bind(JSON.stringify(config)).run();
    return json(config);
  }
  return json({ error: 'Page introuvable.' }, 404);
}

export async function onRequest(context) {
  try {
    return await handle(context);
  } catch (error) {
    const admin = new URL(context.request.url).pathname.startsWith('/api/admin/');
    if (admin && /no such table/i.test(String(error?.message))) {
      return json({ error: 'Les tables D1 sont absentes. Reconnectez-vous pour initialiser la base liée à DB.' }, 503);
    }
    console.error('Ghaith Decor API:', error?.message || 'Erreur inconnue');
    return json({ error: 'Service indisponible. Vérifiez la configuration de la base de données.' }, 503);
  }
}
