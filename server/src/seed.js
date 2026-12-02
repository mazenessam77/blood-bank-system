import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const schema = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

// [type, received offset (days from today), expiry offset, issued]
const units = [
  ['O+', -5, 37], ['O+', -12, 30], ['O+', -38, 4], ['O-', -3, 39],
  ['O-', -45, -3], ['A+', -8, 34], ['A+', -20, 22, true], ['A+', -36, 6],
  ['A-', -2, 40], ['B+', -15, 27], ['B+', -43, -1], ['B-', -10, 32],
  ['AB+', -18, 24, true], ['AB+', -40, 2], ['AB-', -6, 36],
];

const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query(schema);

  const hash = await bcrypt.hash('password123', 10);
  const { rows: staff } = await client.query(
    `INSERT INTO staff (name, email, password_hash) VALUES
     ('Demo Staff', 'staff@bloodbank.test', $1),
     ('Lab Technician', 'lab@bloodbank.test', $1)
     RETURNING id`,
    [hash]
  );

  for (const [i, [type, rec, exp, issued]] of units.entries()) {
    const code = `BU-${String(i + 1).padStart(5, '0')}`;
    const { rows } = await client.query(
      `INSERT INTO blood_units (id, unit_code, blood_type, received_date, expiration_date, issued_at)
       VALUES ($1, $2, $3, CURRENT_DATE + $4::int, CURRENT_DATE + $5::int,
               CASE WHEN $6 THEN CURRENT_DATE - 1 + TIME '14:15' END)
       RETURNING id`,
      [i + 1, code, type, rec, exp, !!issued]
    );
    const staffId = staff[i % 2].id;
    await client.query(
      `INSERT INTO transactions (unit_id, action, staff_id, created_at)
       VALUES ($1, 'Received', $2, CURRENT_DATE + $3::int + TIME '09:30')`,
      [rows[0].id, staffId, rec]
    );
    if (issued) {
      await client.query(
        `INSERT INTO transactions (unit_id, action, staff_id, created_at)
         VALUES ($1, 'Issued', $2, CURRENT_DATE - 1 + TIME '14:15')`,
        [rows[0].id, staff[0].id]
      );
    }
  }
  await client.query(`SELECT setval('blood_units_id_seq', (SELECT MAX(id) FROM blood_units))`);
  await client.query('COMMIT');
  console.log('Database seeded. Login: staff@bloodbank.test / password123');
} catch (err) {
  await client.query('ROLLBACK');
  console.error(err);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
