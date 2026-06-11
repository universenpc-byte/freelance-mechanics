const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const db = new Database(path.join(__dirname, 'data', 'mechanics.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mechanics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    whatsapp TEXT DEFAULT '',
    city TEXT DEFAULT '',
    specialty TEXT NOT NULL,
    bio TEXT,
    photo_url TEXT,
    password TEXT NOT NULL,
    approved INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mechanic_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    category TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mechanic_id INTEGER NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    comment TEXT DEFAULT '',
    author_name TEXT DEFAULT 'Anónimo',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mechanic_id) REFERENCES mechanics(id) ON DELETE CASCADE
  );
`);

const insertAdmin = db.prepare('INSERT OR IGNORE INTO admins (username, password) VALUES (?, ?)');
insertAdmin.run('admin', crypto.createHash('sha256').update('admin123').digest('hex'));

try { db.exec('ALTER TABLE mechanics ADD COLUMN whatsapp TEXT DEFAULT ""'); } catch (e) {}
try { db.exec('ALTER TABLE mechanics ADD COLUMN city TEXT DEFAULT ""'); } catch (e) {}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function requireAdmin(req, res, next) {
  const token = req.headers.authorization;
  if (!token || token !== 'admin-token-2024') {
    return res.status(401).json({ error: 'No autorizado' });
  }
  next();
}

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const hash = crypto.createHash('sha256').update(password || '').digest('hex');
  const admin = db.prepare('SELECT * FROM admins WHERE username = ? AND password = ?').get(username, hash);
  if (!admin) return res.status(401).json({ error: 'Credenciales inválidas' });
  res.json({ token: 'admin-token-2024', username: admin.username });
});

app.get('/api/mechanics', (req, res) => {
  const { city } = req.query;
  let sql = 'SELECT id, name, email, phone, whatsapp, city, specialty, bio, photo_url, created_at FROM mechanics WHERE approved = 1';
  const params = [];
  if (city && city !== 'todas') {
    sql += ' AND LOWER(city) = LOWER(?)';
    params.push(city);
  }
  sql += ' ORDER BY created_at DESC';
  const mechanics = db.prepare(sql).all(...params);
  const result = mechanics.map(m => {
    const avg = db.prepare('SELECT AVG(rating) as avg, COUNT(*) as count FROM ratings WHERE mechanic_id = ?').get(m.id);
    return { ...m, rating_avg: Math.round((avg.avg || 0) * 10) / 10, rating_count: avg.count || 0 };
  });
  res.json(result);
});

app.get('/api/mechanics/:id', (req, res) => {
  const mechanic = db.prepare('SELECT id, name, email, phone, whatsapp, city, specialty, bio, photo_url, created_at FROM mechanics WHERE id = ?').get(req.params.id);
  if (!mechanic) return res.status(404).json({ error: 'Mecánico no encontrado' });
  const services = db.prepare('SELECT * FROM services WHERE mechanic_id = ?').all(req.params.id);
  const ratings = db.prepare('SELECT id, rating, comment, author_name, created_at FROM ratings WHERE mechanic_id = ? ORDER BY created_at DESC').all(req.params.id);
  const avg = db.prepare('SELECT AVG(rating) as avg, COUNT(*) as count FROM ratings WHERE mechanic_id = ?').get(req.params.id);
  res.json({ ...mechanic, services, ratings, rating_avg: Math.round((avg.avg || 0) * 10) / 10, rating_count: avg.count || 0 });
});

app.get('/api/cities', (req, res) => {
  const cities = [
    'Asunción',
    'Luque', 'San Lorenzo', 'Capiatá', 'Lambaré', 'Fernando de la Mora',
    'Limpio', 'Ñemby', 'Mariano Roque Alonso', 'Itauguá', 'Villa Elisa',
    'Ypané', 'Antonio Ybycuí (J. Augusto Saldívar)', 'Villeta', 'Areguá',
    'Itá', 'Guarambaré', 'Ypacaraí', 'Nueva Italia',
    'Ciudad del Este', 'Presidente Franco', 'Hernandarias', 'Minga Guazú',
    'Santa Rita', 'Doctor Juan León Mallorquín', 'Yguazú', 'San Alberto',
    'Itakyry', 'Naranjal', 'Iruña', 'Santa Rosa del Monday',
    'Domingo Martínez de Irala', 'Los Cedrales', 'Tavapy', 'Mbaracayú',
    'San Cristóbal', 'Juan E. O\'Leary',
    'Encarnación', 'Cambyretá', 'Colonia Obligado', 'Bella Vista (Itapúa)',
    'Hohenau', 'Tomas Romero Pereira', 'Mayor Otaño', 'San Pedro del Paraná',
    'Carmen del Paraná', 'Fram', 'Coronel Bogado', 'Natalio', 'Yatytay',
    'Carlos Antonio López', 'San Rafael del Paraná', 'Nueva Alborada',
    'Capitán Miranda', 'Trinidad', 'Jesús',
    'Coronel Oviedo', 'Caaguazú', 'Doctor J. Eulogio Estigarribia (Campo 9)',
    'Yhú', 'San José de los Arroyos', 'Carayaó', 'Repatriación', 'Vaquería',
    'Tembiaporá', 'R.I. Tres Corrales', 'Doctor Cecilio Báez', 'San Joaquín',
    'Caacupé', 'Piribebuy', 'Tobatí', 'Eusebio Ayala',
    'Itacurubí de la Cordillera', 'Altos', 'San Bernardino', 'Atyrá',
    'Arroyos y Esteros', 'Caraguatay', 'Emboscada', 'Isla Pucú',
    'Valenzuela', 'Primero de Marzo',
    'Villarrica', 'Independencia', 'Paso Yobai',
    'Colonia Mauricio José Troche', 'Mbocayaty', 'Yataity',
    'Natalicio Talavera', 'Félix Pérez Cardozo', 'Iturbe', 'Borja',
    'San Salvador',
    'Paraguarí', 'Carapeguá', 'Ybycuí', 'Quiindy', 'Pirayú', 'Acahay',
    'Caapucú', 'Mbuyapey', 'Sapucai', 'Yaguarón', 'La Colmena',
    'Roque González de Santa Cruz', 'Escobar',
    'San Pedro de Ycuamandiyú', 'San Estanislao (Santaní)',
    'Santa Rosa del Aguaray', 'Guayaibí', 'Capiibary', 'Choré', 'Lima',
    'General Isidoro Resquín', 'Tacuatí', 'Itacurubí del Rosario',
    'Nueva Germania',
    'Concepción', 'Horqueta', 'Yby Yaú', 'Loreto', 'Belén', 'Azotey',
    'Sargento José Félix López (Puentesiño)', 'San Lázaro (Vallemí)',
    'Paso Barreto',
    'San Juan Bautista', 'San Ignacio Guazú', 'Santa Rosa (Misiones)',
    'Ayolas', 'Santiago', 'Villa Florida', 'San Miguel', 'Santa María',
    'Yabebyry',
    'Pedro Juan Caballero', 'Capitán Bado', 'Bella Vista Norte',
    'Zanja Pytá', 'Karapaí',
    'Salto del Guairá', 'Curuguaty', 'Ypejhú', 'Villa Ygatimí', 'Katueté',
    'La Paloma', 'Nueva Esperanza', 'Corpus Christi', 'Yasy Cañy',
    'Pilar', 'Alberdi', 'Humaitá', 'General José Eduvigis Díaz', 'Laureles',
    'Paso de Patria', 'Cerrito', 'San Juan Bautista del Ñeembucú',
    'Caazapá', 'San Juan Nepomuceno', 'Yuty', 'Tavaí', 'Abai',
    'General Higinio Morínigo', 'Maciel',
    'Villa Hayes', 'Benjamín Aceval', 'Chaco\'i (Nueva Asunción)',
    'Nanawa (Puerto Elsa)', 'José Falcón', 'Teniente Irala Fernández',
    'General José María Bruguez',
    'Filadelfia', 'Loma Plata', 'Mariscal Estigarribia',
    'Fuerte Olimpo', 'Puerto Casado', 'Bahía Negra', 'Carmelo Peralta'
  ].sort();
  res.json(cities);
});

app.post('/api/mechanics', (req, res) => {
  const { name, email, phone, whatsapp, city, specialty, bio, photo_url, password } = req.body;
  if (!name || !email || !phone || !specialty || !password) {
    return res.status(400).json({ error: 'Todos los campos obligatorios deben estar llenos' });
  }
  const hash = crypto.createHash('sha256').update(password).digest('hex');
  try {
    const result = db.prepare(
      'INSERT INTO mechanics (name, email, phone, whatsapp, city, specialty, bio, photo_url, password) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(name, email, phone, whatsapp || '', city || '', specialty, bio || '', photo_url || '', hash);
    res.status(201).json({ id: result.lastInsertRowid, message: 'Registro exitoso. Espera la aprobación del administrador.' });
  } catch (e) {
    if (e.message.includes('UNIQUE')) {
      res.status(400).json({ error: 'El email ya está registrado' });
    } else {
      res.status(500).json({ error: 'Error al registrar' });
    }
  }
});

app.post('/api/services', (req, res) => {
  const { mechanic_id, name, description, price, category } = req.body;
  if (!mechanic_id || !name || !price) return res.status(400).json({ error: 'Faltan campos obligatorios' });
  const result = db.prepare(
    'INSERT INTO services (mechanic_id, name, description, price, category) VALUES (?, ?, ?, ?, ?)'
  ).run(mechanic_id, name, description || '', price, category || 'General');
  res.status(201).json({ id: result.lastInsertRowid });
});

app.post('/api/ratings', (req, res) => {
  const { mechanic_id, rating, comment, author_name } = req.body;
  if (!mechanic_id || !rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Calificación inválida (1-5)' });
  }
  const mechanic = db.prepare('SELECT id FROM mechanics WHERE id = ? AND approved = 1').get(mechanic_id);
  if (!mechanic) return res.status(404).json({ error: 'Mecánico no encontrado' });
  const result = db.prepare(
    'INSERT INTO ratings (mechanic_id, rating, comment, author_name) VALUES (?, ?, ?, ?)'
  ).run(mechanic_id, rating, comment || '', author_name || 'Anónimo');
  res.status(201).json({ id: result.lastInsertRowid, message: 'Calificación registrada' });
});

app.get('/api/admin/mechanics', requireAdmin, (req, res) => {
  const mechanics = db.prepare(
    'SELECT id, name, email, phone, whatsapp, city, specialty, bio, photo_url, approved, created_at FROM mechanics ORDER BY created_at DESC'
  ).all();
  const result = mechanics.map(m => {
    const avg = db.prepare('SELECT AVG(rating) as avg, COUNT(*) as count FROM ratings WHERE mechanic_id = ?').get(m.id);
    return { ...m, rating_avg: Math.round((avg.avg || 0) * 10) / 10, rating_count: avg.count || 0 };
  });
  res.json(result);
});

app.put('/api/admin/mechanics/:id/approve', requireAdmin, (req, res) => {
  db.prepare('UPDATE mechanics SET approved = 1 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Mecánico aprobado' });
});

app.put('/api/admin/mechanics/:id/reject', requireAdmin, (req, res) => {
  db.prepare('UPDATE mechanics SET approved = 0 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Mecánico rechazado' });
});

app.delete('/api/admin/mechanics/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM mechanics WHERE id = ?').run(req.params.id);
  res.json({ message: 'Mecánico eliminado' });
});

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const total = db.prepare('SELECT COUNT(*) as count FROM mechanics').get();
  const pending = db.prepare('SELECT COUNT(*) as count FROM mechanics WHERE approved = 0').get();
  const approved = db.prepare('SELECT COUNT(*) as count FROM mechanics WHERE approved = 1').get();
  const services = db.prepare('SELECT COUNT(*) as count FROM services').get();
  const ratings = db.prepare('SELECT COUNT(*) as count FROM ratings').get();
  res.json({
    total: total.count, pending: pending.count,
    approved: approved.count, services: services.count,
    ratings: ratings.count
  });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
