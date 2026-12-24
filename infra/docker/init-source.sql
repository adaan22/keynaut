CREATE TABLE customers (
  id SERIAL PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  street_address TEXT NOT NULL,
  date_of_birth DATE NOT NULL,
  sin TEXT NOT NULL,
  account_number TEXT NOT NULL,
  city TEXT NOT NULL
);

INSERT INTO customers (first_name, last_name, email, phone, street_address, date_of_birth, sin, account_number, city) VALUES
  ('Alice', 'Nguyen', 'alice.nguyen@acme-ledger.com', '+1 416-555-0142', '123 King Street West', '1990-04-12', '046-454-286', '123456789012', 'Toronto'),
  ('Ben', 'Okoye', 'ben.okoye@acme-ledger.com', '604-555-0199', '88 Robson Street', '1984-11-02', '046454286', '998877665544', 'Vancouver'),
  ('Priya', 'Shah', 'priya.shah@northwind.example', '(403) 555-0170', '410 8th Avenue SW', '1996-07-19', '046-454-286', '112233445566', 'Calgary'),
  ('Marcus', 'Reid', 'marcus.reid@contoso.test', '613-555-0118', '50 Rideau Street', '1978-01-30', '046454286', '556677889900', 'Ottawa');

CREATE TABLE invoices (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  issued_on DATE NOT NULL
);

INSERT INTO invoices (customer_id, amount_cents, status, issued_on) VALUES
  (1, 125000, 'paid', '2026-01-15'),
  (2, 89000, 'open', '2026-02-03'),
  (3, 240500, 'paid', '2026-03-12');

-- A copy that has drifted, to try comparing: one invoice missing, one changed.
CREATE SCHEMA warehouse;
CREATE TABLE warehouse.invoices (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  issued_on DATE NOT NULL
);
INSERT INTO warehouse.invoices SELECT * FROM public.invoices WHERE id <> 2;
UPDATE warehouse.invoices SET amount_cents = 999 WHERE id = 3;
