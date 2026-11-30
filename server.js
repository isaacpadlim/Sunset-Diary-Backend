require('dotenv').config();
const express = require('express');
const pool = require('./src/db');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Compatibilidad con clientes Flutter que ya consumen /api/sunsets.
// Cuando API_KEY está habilitada, Flutter debe enviar X-API-Key.
app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'Sunset Diary API funcionando correctamente' });
});

app.use('/api', (req, res, next) => {
  const key = process.env.API_KEY;
  if (!key) return next();
  if (req.get('X-API-Key') !== key) {
    return res.status(401).json({ success: false, message: 'No autorizado' });
  }
  next();
});

const columns = 'id, title, place, description, date, latitude, longitude, favorite, rating';
const selectList = `SELECT ${columns} FROM public.sunsets`;
function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function validate(body, partial = false) {
  if (!isObject(body)) return 'El cuerpo debe ser un objeto JSON';
  const required = ['title', 'place', 'date'];
  for (const key of required) {
    if (!partial || Object.prototype.hasOwnProperty.call(body, key)) {
      if (typeof body[key] !== 'string' || !body[key].trim()) return `Campo ${key} inválido`;
    }
  }
  if ('title' in body && body.title.length > 150) return 'El título supera 150 caracteres';
  if ('place' in body && body.place.length > 150) return 'El lugar supera 150 caracteres';
  if ('date' in body && (Number.isNaN(Date.parse(body.date)) || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d/.test(body.date))) return 'Fecha inválida';
  if ('description' in body && body.description !== null && typeof body.description !== 'string') return 'Descripción inválida';
  for (const [name, lo, hi] of [['latitude', -90, 90], ['longitude', -180, 180]]) {
    if (name in body && body[name] !== null && (typeof body[name] !== 'number' || !Number.isFinite(body[name]) || body[name] < lo || body[name] > hi)) return `${name} inválida`;
  }
  if ('favorite' in body && body.favorite !== null && typeof body.favorite !== 'boolean') return 'favorite inválido';
  if ('rating' in body && body.rating !== null && (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5)) return 'rating debe ser 1-5 o null';
  return null;
}
function safeId(req, res) {
  const { id } = req.params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    res.status(400).json({ success: false, message: 'ID inválido' });
    return null;
  }
  return Number(id);
}
function dbError(res, err) {
  console.error('Database error:', err.message);
  return res.status(500).json({ success: false, message: 'Error al acceder a PostgreSQL' });
}

app.get('/api/db-check', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'Conexión PostgreSQL correcta' });
  } catch (e) {
    console.error('DB check:', e.message);
    res.status(503).json({ success: false, message: 'PostgreSQL no disponible' });
  }
});

app.get('/api/sunsets', async (_req, res) => {
  try {
    const result = await pool.query(`${selectList} ORDER BY id DESC`);
    res.json({ success: true, data: result.rows });
  } catch (e) { dbError(res, e); }
});

app.get('/api/sunsets/:id', async (req, res) => {
  const id = safeId(req, res); if (id === null) return;
  try {
    const result = await pool.query(`${selectList} WHERE id=$1`, [id]);
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Recuerdo no encontrado' });
    return res.json({ success: true, data: result.rows[0] });
  } catch (e) { return dbError(res, e); }
});

app.post('/api/sunsets', async (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  const b = req.body;
  try {
    const result = await pool.query(`
      INSERT INTO public.sunsets (title,place,description,date,latitude,longitude,favorite,rating)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${columns}
    `, [b.title.trim(),b.place.trim(),b.description ?? null,b.date,b.latitude ?? null,b.longitude ?? null,b.favorite ?? false,b.rating ?? null]);
    return res.status(201).json({ success: true, data: result.rows[0] });
  } catch (e) { return dbError(res, e); }
});

app.put('/api/sunsets/:id', async (req, res) => {
  const id = safeId(req, res); if (id === null) return;
  const error = validate(req.body, true);
  if (error) return res.status(400).json({ success: false, message: error });
  const allowed = ['title','place','description','date','latitude','longitude','favorite','rating'];
  const provided = allowed.filter(k => Object.prototype.hasOwnProperty.call(req.body, k));
  if (!provided.length) return res.status(400).json({ success:false, message:'No se enviaron campos editables' });
  const values = provided.map(k => ['title','place'].includes(k) ? req.body[k].trim() : req.body[k]);
  const setters = provided.map((key, i) => `"${key}"=$${i+1}`).join(', ');
  try {
    const result = await pool.query(`UPDATE public.sunsets SET ${setters} WHERE id=$${values.length+1} RETURNING ${columns}`, [...values,id]);
    if (!result.rows.length) return res.status(404).json({ success:false, message:'Recuerdo no encontrado' });
    return res.json({ success:true, data:result.rows[0] });
  } catch(e) { return dbError(res,e); }
});

app.delete('/api/sunsets/:id', async (req,res) => {
  const id = safeId(req,res); if(id===null) return;
  try {
    const result = await pool.query('DELETE FROM public.sunsets WHERE id=$1 RETURNING id', [id]);
    if(!result.rows.length) return res.status(404).json({ success:false, message:'Recuerdo no encontrado' });
    return res.json({ success:true, message:'Recuerdo eliminado', data: { id } });
  } catch(e) { return dbError(res,e); }
});

app.use((_req,res) => res.status(404).json({success:false,message:'Ruta no encontrada'}));
app.use((err,_req,res,_next)=>{
  if(err instanceof SyntaxError && 'body' in err) return res.status(400).json({success:false,message:'JSON inválido'});
  console.error('HTTP error:',err.message);
  return res.status(500).json({success:false,message:'Error interno'});
});

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Sunset Diary API escuchando en puerto ${port}`);
});
function shutdown() {
  server.close(() => pool.end().then(()=>process.exit(0)).catch(()=>process.exit(1)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM',shutdown);
process.on('SIGINT',shutdown);
