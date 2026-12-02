DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS blood_units;
DROP TABLE IF EXISTS staff;

CREATE TABLE staff (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE blood_units (
  id              SERIAL PRIMARY KEY,
  unit_code       TEXT NOT NULL UNIQUE,
  blood_type      TEXT NOT NULL CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  received_date   DATE NOT NULL,
  expiration_date DATE NOT NULL,
  issued_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (expiration_date > received_date)
);

CREATE TABLE transactions (
  id         SERIAL PRIMARY KEY,
  unit_id    INTEGER NOT NULL REFERENCES blood_units(id) ON DELETE CASCADE,
  action     TEXT NOT NULL CHECK (action IN ('Received','Issued')),
  staff_id   INTEGER REFERENCES staff(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_units_expiration ON blood_units(expiration_date);
CREATE INDEX idx_transactions_created ON transactions(created_at DESC);
