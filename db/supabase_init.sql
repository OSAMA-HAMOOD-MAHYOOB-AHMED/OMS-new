-- PostgreSQL schema for Supabase (and local Postgres via Docker)
-- Run in Supabase → SQL Editor, or auto-applied by docker-compose postgres init.

CREATE TABLE IF NOT EXISTS "User" (
  email VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phonenumber VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL,
  address VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL,
  emailverified BOOLEAN NOT NULL DEFAULT FALSE,
  verificationtoken VARCHAR(64) NULL,
  verificationtokenexpires TIMESTAMPTZ NULL,
  avatarurl TEXT NULL,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Databases created from an older version of this script lack these columns.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS avatarurl TEXT NULL;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS createdat TIMESTAMPTZ NOT NULL DEFAULT NOW();
-- Changes with the password; sign-in tokens carry it, so older tokens stop working (Auth/SessionStamp.cs).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS securitystamp VARCHAR(64) NOT NULL DEFAULT md5(random()::text || clock_timestamp()::text);

CREATE TABLE IF NOT EXISTS product (
  productid VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  stocklevel INT NOT NULL DEFAULT 0,
  description TEXT NULL,
  imageurl VARCHAR(512) NULL
);

-- Product categories managed by the admin (the backend also creates/fills this on startup).
CREATE TABLE IF NOT EXISTS category (
  name VARCHAR(100) PRIMARY KEY,
  namear VARCHAR(100) NULL,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Product photos uploaded by the admin (served at /api/products/{id}/image).
CREATE TABLE IF NOT EXISTS product_image (
  productid VARCHAR(50) PRIMARY KEY REFERENCES product(productid) ON DELETE CASCADE,
  contenttype VARCHAR(50) NOT NULL,
  data BYTEA NOT NULL,
  updatedat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "Order" (
  orderid VARCHAR(50) PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  orderdate TIMESTAMPTZ NOT NULL,
  totalprice DECIMAL(10,2) NOT NULL,
  orderstatus VARCHAR(50) NOT NULL,
  paymentmethod VARCHAR(50) NOT NULL,
  paymentstatus VARCHAR(50) NULL,
  creditstatus VARCHAR(50) NULL,
  CONSTRAINT fk_order_user FOREIGN KEY (email) REFERENCES "User"(email)
);

CREATE TABLE IF NOT EXISTS order_item (
  orderid VARCHAR(50) NOT NULL,
  productid VARCHAR(50) NOT NULL,
  quantity INT NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (orderid, productid),
  CONSTRAINT fk_order_item_order FOREIGN KEY (orderid) REFERENCES "Order"(orderid),
  CONSTRAINT fk_order_item_product FOREIGN KEY (productid) REFERENCES product(productid)
);

CREATE TABLE IF NOT EXISTS inventory (
  inventoryid VARCHAR(50) PRIMARY KEY,
  productid VARCHAR(50) NOT NULL,
  location VARCHAR(100) NOT NULL,
  quantityavailable INT NOT NULL DEFAULT 0,
  quantityreserved INT NOT NULL DEFAULT 0,
  lastcheckupdate TIMESTAMPTZ NULL,
  CONSTRAINT fk_inventory_product FOREIGN KEY (productid) REFERENCES product(productid)
);

CREATE TABLE IF NOT EXISTS inventory_audit (
  auditid BIGSERIAL PRIMARY KEY,
  inventoryid VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,
  deltaquantity INT NOT NULL,
  note VARCHAR(255) NULL,
  createdat TIMESTAMPTZ NOT NULL,
  CONSTRAINT fk_audit_inventory FOREIGN KEY (inventoryid) REFERENCES inventory(inventoryid)
);

CREATE TABLE IF NOT EXISTS invoice (
  invoiceid BIGSERIAL PRIMARY KEY,
  orderid VARCHAR(50) NOT NULL,
  email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  createdat TIMESTAMPTZ NOT NULL,
  CONSTRAINT fk_invoice_order FOREIGN KEY (orderid) REFERENCES "Order"(orderid),
  CONSTRAINT fk_invoice_user FOREIGN KEY (email) REFERENCES "User"(email)
);

INSERT INTO product (productid, name, category, price, stocklevel, description, imageurl) VALUES
('P-CHARGER-01', 'Fast Charger 20W', 'Charger', 9.99, 50, 'USB-C fast charger 20W', '/images/products/charger.jpg'),
('P-EARPH-01', 'Wireless Earphones', 'Earphones', 19.99, 30, 'Bluetooth earphones', '/images/products/earphones.jpg'),
('P-PBANK-01', 'Power Bank 10000mAh', 'Power Bank', 24.99, 20, 'Compact 10,000mAh power bank', '/images/products/powerbank.jpg'),
('P-CASE-01', 'Phone Case (Clear)', 'Phone Case', 7.49, 100, 'Clear protective phone case', '/images/products/case.jpg')
ON CONFLICT (productid) DO NOTHING;

INSERT INTO inventory (inventoryid, productid, location, quantityavailable, quantityreserved, lastcheckupdate) VALUES
('INV-CHARGER-01', 'P-CHARGER-01', 'Main Warehouse', 50, 0, NOW()),
('INV-EARPH-01', 'P-EARPH-01', 'Main Warehouse', 30, 0, NOW()),
('INV-PBANK-01', 'P-PBANK-01', 'Main Warehouse', 20, 0, NOW()),
('INV-CASE-01', 'P-CASE-01', 'Main Warehouse', 100, 0, NOW())
ON CONFLICT (inventoryid) DO NOTHING;

-- Storefront features (the backend also creates these on startup: StoreFeaturesSchema, PasswordResetService).
ALTER TABLE product ADD COLUMN IF NOT EXISTS compareatprice DECIMAL(10,2) NULL;
ALTER TABLE product ADD COLUMN IF NOT EXISTS specs TEXT NULL;
ALTER TABLE product ADD COLUMN IF NOT EXISTS createdat TIMESTAMPTZ NOT NULL DEFAULT NOW();
CREATE TABLE IF NOT EXISTS product_review (
  reviewid BIGSERIAL PRIMARY KEY,
  productid VARCHAR(50) NOT NULL REFERENCES product(productid) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NULL,
  verifiedbuyer BOOLEAN NOT NULL DEFAULT FALSE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (productid, email)
);
CREATE TABLE IF NOT EXISTS coupon (
  code VARCHAR(40) PRIMARY KEY,
  percent SMALLINT NOT NULL CHECK (percent BETWEEN 1 AND 90),
  minsubtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
  expiresat TIMESTAMPTZ NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS discount DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS couponcode VARCHAR(40) NULL;
CREATE TABLE IF NOT EXISTS site_setting (key VARCHAR(60) PRIMARY KEY, value TEXT NULL);
CREATE TABLE IF NOT EXISTS password_reset (
  tokenhash CHAR(64) PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  expiresat TIMESTAMPTZ NOT NULL,
  usedat TIMESTAMPTZ NULL,
  createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- One row per verification email sent, for the per-address hourly limit (Auth/EmailVerificationService.cs).
CREATE TABLE IF NOT EXISTS verification_send (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  sentat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_verification_send_email ON verification_send (email, sentat);

-- Lock every table to the API: row-level security with no policies (the owner, which the API
-- connects as, is not restricted) and no access for Supabase's anon/authenticated roles.
-- The API runs the same block at start-up (backend/Oms.Api/Data/DatabaseLockdown.cs).
DO $$
DECLARE
  t record;
  r text;
BEGIN
  -- Row-level security with no policies: only the owner (this API) can read or write.
  -- Tables owned by another role are skipped, so the API can never lock itself out.
  FOR t IN SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tableowner = current_user AND NOT rowsecurity
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;

  -- Supabase's client roles get no table access at all (they exist only on Supabase).
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
      BEGIN
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
      EXCEPTION WHEN insufficient_privilege THEN
        RAISE WARNING 'Could not change default privileges for %', r;
      END;
    END IF;
  END LOOP;
END $$;
