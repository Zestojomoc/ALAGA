import * as SQLite from 'expo-sqlite';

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

  // Fresh installs start with an empty garage (no pre-seeded demo records).
  if (userVersion === 0) {
    await db.execAsync('PRAGMA user_version = 1;');
  }

  dbInstance = db;
  return db;
}
