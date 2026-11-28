CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS product_images (id TEXT PRIMARY KEY, bytes BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'nouvelle',
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS requests_created ON requests (created_at DESC);
CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, expires INTEGER NOT NULL, attempts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS limits_expiry ON limits (expires);

INSERT OR IGNORE INTO products (id,data) VALUES
(1, '{"id":1,"price":299,"description":"Colonne à cinq niches ouvertes pour ranger des sacs, des plantes ou des objets décoratifs.","name":"Colonne à niches","type":"niches","label":"Niches","alt":"Deux colonnes à cinq niches avec plantes et sacs","image":"assets/photo-1.webp"}'),
(2, '{"id":2,"description":"Colonne à niches mise en valeur par un éclairage intégré.","name":"Colonne à niches éclairée","type":"niches","label":"Niches","alt":"Colonne blanche avec éclairage dans les niches","details":"MDF 18 · 170 × 28 cm","price":399,"image":"assets/photo-2.webp"}'),
(3, '{"id":3,"price":349,"description":"Miroir à cadre effet bois avec étagères latérales pour les produits de toilette.","name":"Miroir avec étagères latérales","type":"salle-de-bain","label":"Salle de bain","alt":"Miroir à cadre effet bois avec étagères à droite","details":"60 × 65 cm","image":"assets/photo-3.webp"}'),
(4, '{"id":4,"price":479,"description":"Meuble mural blanc associant un miroir et des étagères ouvertes.","name":"Rangement mural avec miroir","type":"salle-de-bain","label":"Salle de bain","alt":"Rangement mural à finition blanche avec miroir et étagères","image":"assets/photo-4.webp"}'),
(5, '{"id":5,"price":79,"description":"Supports blancs de forme ronde, présentés en plusieurs diamètres.","name":"Supports ronds","type":"accessoires","label":"Accessoires","alt":"Supports blancs et ronds de plusieurs diamètres","image":"assets/photo-5.webp"}'),
(6, '{"id":6,"price":89,"description":"Supports blancs à bord festonné, présentés en plusieurs tailles.","name":"Supports festonnés","type":"accessoires","label":"Accessoires","alt":"Supports blancs à bord festonné de plusieurs tailles","image":"assets/photo-6.webp"}'),
(7, '{"id":7,"price":85,"description":"Supports blancs carrés aux coins arrondis, présentés en plusieurs tailles.","name":"Supports carrés","type":"accessoires","label":"Accessoires","alt":"Supports blancs carrés aux coins arrondis","image":"assets/photo-7.webp"}');
