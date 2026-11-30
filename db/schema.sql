-- Portfolio schema (PostgreSQL / Neon).
-- Idempotent: safe to run several times (npm run db:migrate).
-- Statements are split on ";" + newline by db/migrate.js, so do not put
-- a semicolon at the end of a line inside a function body or string.

CREATE TABLE IF NOT EXISTS admin_users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Failed login attempts, used to throttle brute force (serverless = no memory).
CREATE TABLE IF NOT EXISTS login_attempts (
  id  BIGSERIAL PRIMARY KEY,
  ip  TEXT NOT NULL,
  at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS login_attempts_ip_at_idx ON login_attempts (ip, at);

-- Free text and links shown on the site (hero text, about, socials, CV url...).
CREATE TABLE IF NOT EXISTS site_content (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url   TEXT,
  tags        TEXT[] NOT NULL DEFAULT '{}',
  link_url    TEXT,
  link_label  TEXT NOT NULL DEFAULT 'View project',
  year        TEXT,
  status      TEXT NOT NULL DEFAULT 'completed'
              CHECK (status IN ('completed', 'in_progress', 'prototype')),
  position    INTEGER NOT NULL DEFAULT 0,
  published   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS certifications (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  issuer         TEXT,
  issued_on      DATE,
  image_url      TEXT,
  credential_url TEXT,
  position       INTEGER NOT NULL DEFAULT 0,
  published      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tech stack ("skills") cards.
CREATE TABLE IF NOT EXISTS skills (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  category   TEXT,
  logo_url   TEXT,
  position   INTEGER NOT NULL DEFAULT 0,
  published  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "My Services" cards.
CREATE TABLE IF NOT EXISTS services (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_url    TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  published   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
