#!/usr/bin/env node
/**
 * Creates/updates the MySQL schema, seeds the catalog (only when empty)
 * and makes sure an admin user exists.
 *
 *   npm run db:setup
 *
 * Reads DATABASE_URL or MYSQL_* variables and ADMIN_EMAIL / ADMIN_PASSWORD
 * from the environment (.env.local / .env are loaded automatically).
 */
import { readFile } from 'node:fs/promises';
import { randomBytes, scryptSync } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(path.join(root, file));
  } catch {
    /* file is optional */
  }
}

function connectionConfig() {
  const ssl = process.env.MYSQL_SSL === 'true' ? { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== 'false' } : undefined;
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ''),
      ssl,
    };
  }
  if (!process.env.MYSQL_HOST || !process.env.MYSQL_DATABASE) {
    throw new Error('Database is not configured. Set DATABASE_URL or MYSQL_HOST/MYSQL_USER/MYSQL_PASSWORD/MYSQL_DATABASE.');
  }
  return {
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    ssl,
  };
}

function hashPassword(password) {
  const N = 16384, r = 8, p = 1;
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

function durationToMinutes(label) {
  const nums = String(label || '').match(/\d+(\.\d+)?/g)?.map(Number) || [];
  if (nums.length === 0) return 180;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  return Math.round(avg * 60);
}

async function count(conn, table) {
  const [rows] = await conn.query(`SELECT COUNT(*) AS c FROM \`${table}\``);
  return Number(rows[0].c);
}

async function main() {
  const conn = await mysql.createConnection({ ...connectionConfig(), multipleStatements: true });
  await conn.query("SET time_zone = '+00:00'");
  console.log('✔ Connected to MySQL');

  const schema = await readFile(path.join(root, 'database', 'schema.sql'), 'utf8');
  await conn.query(schema);
  // ---- Incremental migrations (for databases created by an older version) ----
  const [catCol] = await conn.query(
    "SELECT COUNT(*) AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'packages' AND COLUMN_NAME = 'category'",
  );
  if (Number(catCol[0].c) === 0) {
    await conn.query("ALTER TABLE packages ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'full' AFTER tag");
    await conn.query("UPDATE packages SET category = CASE WHEN name LIKE '%interior%' THEN 'interior' WHEN name LIKE '%exterior%' OR name LIKE '%wash%' THEN 'exterior' WHEN name LIKE '%ceramic coating%' OR name LIKE '%correction%' THEN 'specialty' ELSE 'full' END");
    console.log('✔ Migration: packages.category added');
  }
  console.log('✔ Schema is up to date');

  // ---- Service categories --------------------------------------------------
  if ((await count(conn, 'service_categories')) === 0) {
    const categories = JSON.parse(await readFile(path.join(root, 'src/data/categories.json'), 'utf8'));
    let order = 1;
    for (const c of categories) {
      await conn.execute(
        'INSERT INTO service_categories (slug, name, short_name, description, sort_order) VALUES (?, ?, ?, ?, ?)',
        [c.slug, c.name, c.shortName || null, c.description || null, order++],
      );
    }
    console.log(`✔ Seeded ${categories.length} service categories`);
  }

  // ---- Vehicle sizes -------------------------------------------------------
  if ((await count(conn, 'vehicle_sizes')) === 0) {
    const sizes = [
      ['sedan', 'Sedan / Coupe', 'Sedan', 'Sedans, coupes, hatchbacks and compact cars', 1],
      ['midSizeSuv', 'Mid-Size SUV', 'SUV', 'Crossovers and 2-row SUVs', 2],
      ['truckVan', 'Truck / Van / 3-Row', 'Truck', 'Pickup trucks, minivans and 3-row SUVs', 3],
    ];
    for (const s of sizes) {
      await conn.execute(
        'INSERT INTO vehicle_sizes (slug, name, short_name, description, sort_order) VALUES (?, ?, ?, ?, ?)',
        s,
      );
    }
    console.log(`✔ Seeded ${sizes.length} vehicle sizes`);
  }

  // ---- Packages + price matrix ---------------------------------------------
  if ((await count(conn, 'packages')) === 0) {
    const services = JSON.parse(await readFile(path.join(root, 'src/data/services.json'), 'utf8'));
    const [sizeRows] = await conn.query('SELECT id, slug FROM vehicle_sizes');
    const sizeBySlug = new Map(sizeRows.map((r) => [r.slug, r.id]));
    let order = 1;
    for (const s of services) {
      const [res] = await conn.execute(
        `INSERT INTO packages (slug, name, description, features, duration_label, duration_minutes, image, tag, category, featured, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id,
          s.name,
          s.description || null,
          JSON.stringify(s.features ?? []),
          s.duration || null,
          durationToMinutes(s.duration),
          s.image || null,
          s.tag || null,
          s.category || 'full',
          s.featured ? 1 : 0,
          order++,
        ],
      );
      for (const [slug, price] of Object.entries(s.prices || {})) {
        const sizeId = sizeBySlug.get(slug);
        if (sizeId) {
          await conn.execute('INSERT INTO package_prices (package_id, vehicle_size_id, price) VALUES (?, ?, ?)', [
            res.insertId,
            sizeId,
            price,
          ]);
        }
      }
    }
    console.log(`✔ Seeded ${services.length} packages with prices`);
  }

  // ---- Add-ons -------------------------------------------------------------
  if ((await count(conn, 'addons')) === 0) {
    const addons = JSON.parse(await readFile(path.join(root, 'src/data/addons.json'), 'utf8'));
    let order = 1;
    for (const a of addons) {
      await conn.execute('INSERT INTO addons (slug, name, description, price, sort_order) VALUES (?, ?, ?, ?, ?)', [
        a.id,
        a.name,
        a.description || null,
        a.price,
        order++,
      ]);
    }
    console.log(`✔ Seeded ${addons.length} add-ons`);
  }

  // ---- Settings (insert defaults only if missing) --------------------------
  const defaults = {
    booking_capacity: '1',
    min_lead_hours: '2',
    max_days_ahead: '90',
    block_overlapping: 'true',
  };
  for (const [key, value] of Object.entries(defaults)) {
    await conn.execute('INSERT IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)', [key, value]);
  }
  console.log('✔ Default settings ensured');

  // ---- Admin user ----------------------------------------------------------
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 8) throw new Error('ADMIN_PASSWORD must have at least 8 characters.');
    const [rows] = await conn.execute('SELECT id FROM admin_users WHERE email = ?', [adminEmail]);
    if (rows.length === 0) {
      await conn.execute('INSERT INTO admin_users (email, name, password_hash) VALUES (?, ?, ?)', [
        adminEmail,
        process.env.ADMIN_NAME || 'Administrator',
        hashPassword(adminPassword),
      ]);
      console.log(`✔ Admin user created: ${adminEmail}`);
    } else if (process.env.ADMIN_RESET_PASSWORD === 'true') {
      await conn.execute('UPDATE admin_users SET password_hash = ? WHERE email = ?', [hashPassword(adminPassword), adminEmail]);
      console.log(`✔ Admin password reset for ${adminEmail}`);
    } else {
      console.log(`• Admin user already exists: ${adminEmail}`);
    }
  } else if ((await count(conn, 'admin_users')) === 0) {
    console.warn('⚠ No admin user exists. Set ADMIN_EMAIL and ADMIN_PASSWORD and run this script again.');
  }

  await conn.end();
  console.log('Done.');
}

main().catch((err) => {
  console.error('✖ Database setup failed:', err.message);
  process.exit(1);
});
