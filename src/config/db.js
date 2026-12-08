// Conexión a PostgreSQL (Amazon RDS) usando los datos del archivo .env
import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // La RDS exige conexión cifrada. DB_SSL=false solo para una base local de pruebas.
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
  options: `-c search_path=${process.env.DB_SCHEMA},public`, // usa el esquema "app"
});

export default pool;