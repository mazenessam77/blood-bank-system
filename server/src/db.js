import 'dotenv/config';
import pg from 'pg';

pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export const STATUS_SQL = `
  CASE
    WHEN u.issued_at IS NOT NULL THEN 'Issued'
    WHEN u.expiration_date < CURRENT_DATE THEN 'Expired'
    WHEN u.expiration_date <= CURRENT_DATE + 7 THEN 'Expiring soon'
    ELSE 'Available'
  END`;
