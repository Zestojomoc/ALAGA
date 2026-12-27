import * as SQLite from 'expo-sqlite';
import { addDaysISO, getTodayISO } from '../utils/formatters';
import { SCOOTER_MAINTENANCE_TEMPLATE } from './templates';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  if (!initPromise) {
    initPromise = initDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  // Filename kept as 'motolog.db' intentionally to preserve existing local user data.
  const db = await SQLite.openDatabaseAsync('motolog.db');

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS bikes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      make_model TEXT NOT NULL DEFAULT '',
      year INTEGER,
      plate_number TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL CHECK(type IN ('scooter', 'manual')) DEFAULT 'scooter',
      odometer_km INTEGER NOT NULL DEFAULT 0,
      due_soon_km INTEGER NOT NULL DEFAULT 300,
      due_soon_days INTEGER NOT NULL DEFAULT 14,
      photo_uri TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS maintenance_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bike_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      interval_km INTEGER NOT NULL DEFAULT 0,
      interval_days INTEGER NOT NULL DEFAULT 0,
      last_service_km INTEGER NOT NULL DEFAULT 0,
      last_service_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (bike_id) REFERENCES bikes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS service_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bike_id INTEGER NOT NULL,
      maintenance_item_id INTEGER,
      title TEXT NOT NULL,
      service_date TEXT NOT NULL,
      odometer_km INTEGER NOT NULL DEFAULT 0,
      cost_php REAL NOT NULL DEFAULT 0,
      shop_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (bike_id) REFERENCES bikes(id) ON DELETE CASCADE,
      FOREIGN KEY (maintenance_item_id) REFERENCES maintenance_items(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS upgrade_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bike_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      estimated_cost_php REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('planned', 'bought', 'installed')) DEFAULT 'planned',
      photo_uri TEXT NOT NULL DEFAULT '',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      converted_log_id INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (bike_id) REFERENCES bikes(id) ON DELETE CASCADE,
      FOREIGN KEY (converted_log_id) REFERENCES service_logs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS free_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_maintenance_bike ON maintenance_items(bike_id);
    CREATE INDEX IF NOT EXISTS idx_logs_bike_date ON service_logs(bike_id, service_date DESC);
    CREATE INDEX IF NOT EXISTS idx_upgrades_bike ON upgrade_notes(bike_id, is_pinned DESC);
  `);

  // Safe migration for existing databases: add photo_uri if missing
  const bikeCols = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(bikes)'
  );
  if (!bikeCols.some((c) => c.name === 'photo_uri')) {
    await db.execAsync(
      "ALTER TABLE bikes ADD COLUMN photo_uri TEXT NOT NULL DEFAULT '';"
    );
  }

  const upgradeCols = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(upgrade_notes)'
  );
  if (!upgradeCols.some((c) => c.name === 'photo_uri')) {
    await db.execAsync(
      "ALTER TABLE upgrade_notes ADD COLUMN photo_uri TEXT NOT NULL DEFAULT '';"
    );
  }

  const versionRow = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version'
  );
  const userVersion = versionRow?.user_version ?? 0;

  // Only seed starter demo data once on a brand-new install so intentionally
  // deleting all bikes leaves the garage empty instead of resurrecting demo data.
  if (userVersion === 0) {
    const countRow = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM bikes'
    );
    if (!countRow || countRow.count === 0) {
      await seedInitialDemoData(db);
    }
    await db.execAsync('PRAGMA user_version = 1;');
  }

  dbInstance = db;
  return db;
}

async function seedInitialDemoData(db: SQLite.SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();
  const today = getTodayISO();
  const currentOdo = 12450;

  await db.withTransactionAsync(async () => {
    const bikeResult = await db.runAsync(
      `INSERT INTO bikes (
        name, make_model, year, plate_number, type, odometer_km,
        due_soon_km, due_soon_days, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Mio Sporty',
        'Yamaha Mio Sporty 115',
        2021,
        'ABC 1234',
        'scooter',
        currentOdo,
        300,
        14,
        1,
        now,
        now,
      ]
    );

    const bikeId = bikeResult.lastInsertRowId;

    // Seed Scooter maintenance items with realistic staggered history so users
    // immediately see Good, Due Soon, and Overdue states out of the box.
    const demoOffsets: Record<string, { kmAgo: number; daysAgo: number }> = {
      'Engine Oil': { kmAgo: 1620, daysAgo: 68 }, // Overdue by 120 km
      'CVT Cleaning': { kmAgo: 2800, daysAgo: 95 }, // Due soon (200 km left)
      'Gear Oil': { kmAgo: 1450, daysAgo: 62 }, // Good
    };

    const itemIdByName: Record<string, number> = {};

    for (let i = 0; i < SCOOTER_MAINTENANCE_TEMPLATE.length; i++) {
      const tpl = SCOOTER_MAINTENANCE_TEMPLATE[i];
      const offset = demoOffsets[tpl.name] ?? { kmAgo: 500, daysAgo: 30 };
      const lastKm = Math.max(0, currentOdo - offset.kmAgo);
      const lastDate = addDaysISO(today, -offset.daysAgo);

      const res = await db.runAsync(
        `INSERT INTO maintenance_items (
          bike_id, name, category, interval_km, interval_days,
          last_service_km, last_service_date, notes, sort_order, is_enabled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          bikeId,
          tpl.name,
          tpl.category,
          tpl.interval_km,
          tpl.interval_days,
          lastKm,
          lastDate,
          tpl.notes,
          i,
        ]
      );
      itemIdByName[tpl.name] = res.lastInsertRowId;
    }

    // Seed a couple of initial service logs
    await db.runAsync(
      `INSERT INTO service_logs (
        bike_id, maintenance_item_id, title, service_date, odometer_km,
        cost_php, shop_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bikeId,
        itemIdByName['Engine Oil'] ?? null,
        'Engine Oil',
        addDaysISO(today, -68),
        currentOdo - 1620,
        420,
        'Riders Hub Moto Shop',
        'Motul Scooter LE 10W-40 (800ml)',
        now,
      ]
    );

    await db.runAsync(
      `INSERT INTO service_logs (
        bike_id, maintenance_item_id, title, service_date, odometer_km,
        cost_php, shop_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bikeId,
        itemIdByName['CVT Cleaning'] ?? null,
        'CVT Cleaning',
        addDaysISO(today, -95),
        currentOdo - 2800,
        350,
        'Riders Hub Moto Shop',
        'Full CVT cleaning & pulley regreasing',
        now,
      ]
    );

    // Seed starter upgrade wishlist & mechanic notes
    await db.runAsync(
      `INSERT INTO upgrade_notes (
        bike_id, title, details, estimated_cost_php, status, is_pinned, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bikeId,
        'RCB Rear Shock (295mm)',
        'Upgrade stock rear suspension for better daily comfort on rough city roads.',
        2850,
        'planned',
        1,
        now,
        now,
      ]
    );

    await db.runAsync(
      `INSERT INTO upgrade_notes (
        bike_id, title, details, estimated_cost_php, status, is_pinned, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bikeId,
        'Sun Racing 10g Flyball Set',
        'Mechanic recommended 10g straight rollers for smoother arangkada.',
        450,
        'bought',
        0,
        now,
        now,
      ]
    );
  });
}
