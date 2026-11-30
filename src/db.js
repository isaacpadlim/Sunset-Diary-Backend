const { Pool } = require('pg');

const cfg = {
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
};
if (process.env.DATABASE_URL) {
  cfg.connectionString = process.env.DATABASE_URL;
} else {
  cfg.host = process.env.DB_HOST || '127.0.0.1';
  cfg.port = Number(process.env.DB_PORT || 5432);
  cfg.user = process.env.DB_USER || 'sunset_app';
  cfg.password = process.env.DB_PASSWORD;
  cfg.database = process.env.DB_NAME || 'sunset_diary';
}
// En Easypanel la conexión privada NO necesita SSL. Para un proveedor
// externo con TLS configure PGSSLMODE=require y certificados según proveedor.
const sslMode = process.env.PGSSLMODE || 'disable';
if (sslMode === 'require') cfg.ssl = { rejectUnauthorized: true };
if (sslMode === 'no-verify') cfg.ssl = { rejectUnauthorized: false }; // Solo diagnóstico, no recomendado.

const pool = new Pool(cfg);
pool.on('error', (error) => {
  console.error('PostgreSQL: error en una conexión inactiva:', error.message);
});
module.exports = pool;
