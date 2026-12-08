import { Pool } from "pg"
import { ensureSuperAdminSeed } from "./admin-users.ts"

const databaseUrl = process.env.DATABASE_URL

export const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null

const schema = `
DO $$
BEGIN
  IF to_regclass('public.services') IS NOT NULL AND to_regclass('public.cms_services') IS NULL THEN
    ALTER TABLE services RENAME TO cms_services;
  END IF;
  IF to_regclass('public.service_images') IS NOT NULL AND to_regclass('public.cms_service_images') IS NULL THEN
    ALTER TABLE service_images RENAME TO cms_service_images;
  END IF;
  IF to_regclass('public.page_images') IS NOT NULL AND to_regclass('public.cms_page_images') IS NULL THEN
    ALTER TABLE page_images RENAME TO cms_page_images;
  END IF;
  IF to_regclass('public.projects') IS NOT NULL AND to_regclass('public.cms_projects') IS NULL THEN
    ALTER TABLE projects RENAME TO cms_projects;
  END IF;
  IF to_regclass('public.project_images') IS NOT NULL AND to_regclass('public.cms_project_images') IS NULL THEN
    ALTER TABLE project_images RENAME TO cms_project_images;
  END IF;
  IF to_regclass('public.admin_users') IS NOT NULL AND to_regclass('public.cms_admin_users') IS NULL THEN
    ALTER TABLE admin_users RENAME TO cms_admin_users;
  END IF;
END $$;

ALTER INDEX IF EXISTS service_images_service_id_idx RENAME TO cms_service_images_service_id_idx;
ALTER INDEX IF EXISTS page_images_page_id_idx RENAME TO cms_page_images_page_id_idx;
ALTER INDEX IF EXISTS project_images_project_id_idx RENAME TO cms_project_images_project_id_idx;

CREATE TABLE IF NOT EXISTS cms_services (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cms_service_images (
  id uuid PRIMARY KEY,
  service_id uuid NOT NULL REFERENCES cms_services(id) ON DELETE CASCADE,
  name text NOT NULL,
  object_key text NOT NULL,
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_service_images_service_id_idx ON cms_service_images (service_id);

ALTER TABLE cms_services ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE cms_services ADD COLUMN IF NOT EXISTS cover_object_key text;
ALTER TABLE cms_services ADD COLUMN IF NOT EXISTS cover_name text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS cms_pages (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cms_page_images (
  id uuid PRIMARY KEY,
  page_id text NOT NULL REFERENCES cms_pages(id) ON DELETE CASCADE,
  name text NOT NULL,
  object_key text NOT NULL,
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_page_images_page_id_idx ON cms_page_images (page_id);

CREATE TABLE IF NOT EXISTS cms_projects (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  cover_object_key text,
  cover_name text NOT NULL DEFAULT '',
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cms_project_images (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES cms_projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  object_key text NOT NULL,
  position integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_project_images_project_id_idx ON cms_project_images (project_id);

ALTER TABLE cms_projects ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS cms_admin_users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);
`

let ready: Promise<void> | null = null

export function databaseReady() {
  if (!pool) {
    return Promise.reject(Object.assign(new Error("Set DATABASE_URL to connect Postgres."), { status: 503 }))
  }
  ready ??= pool
    .query(schema)
    .then(() => ensureSuperAdminSeed())
    .then(() => undefined)
    .catch((error: unknown) => {
      ready = null
      throw error
    })
  return ready
}
