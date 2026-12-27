import {
  AlagaBackup,
  Bike,
  BikeType,
  FreeNote,
  MaintenanceItem,
  ServiceLog,
  UpgradeNote,
  UpgradeStatus,
} from '../types/models';
import { getTodayISO } from '../utils/formatters';
import { getDatabase } from './database';
import { getMaintenanceTemplate } from './templates';

// ---------------- APP SETTINGS (app_meta) ----------------

export async function getAppSetting(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [key]
  );
  return row ? row.value : null;
}

export async function setAppSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}

// ---------------- BIKES ----------------

export async function getAllBikes(): Promise<Bike[]> {
  const db = await getDatabase();
  return db.getAllAsync<Bike>(
    'SELECT * FROM bikes ORDER BY is_active DESC, created_at ASC'
  );
}

export async function getActiveBike(): Promise<Bike | null> {
  const db = await getDatabase();
  const active = await db.getFirstAsync<Bike>(
    'SELECT * FROM bikes WHERE is_active = 1 LIMIT 1'
  );
  if (active) return active;

  const first = await db.getFirstAsync<Bike>(
    'SELECT * FROM bikes ORDER BY created_at ASC LIMIT 1'
  );
  if (first) {
    await db.runAsync('UPDATE bikes SET is_active = 1 WHERE id = ?', [first.id]);
    return { ...first, is_active: 1 };
  }
  return null;
}

export async function setActiveBike(bikeId: number): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE bikes SET is_active = 0');
    await db.runAsync('UPDATE bikes SET is_active = 1 WHERE id = ?', [bikeId]);
  });
}

export interface CreateBikeInput {
  name: string;
  make_model?: string;
  year?: number | null;
  plate_number?: string;
  type: BikeType;
  odometer_km: number;
  due_soon_km?: number;
  due_soon_days?: number;
  photo_uri?: string;
  setAsActive?: boolean;
}

export async function createBike(input: CreateBikeInput): Promise<Bike> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const today = getTodayISO();
  const shouldActivate = input.setAsActive ?? true;
  let newBikeId = 0;

  await db.withTransactionAsync(async () => {
    if (shouldActivate) {
      await db.runAsync('UPDATE bikes SET is_active = 0');
    }

    const res = await db.runAsync(
      `INSERT INTO bikes (
        name, make_model, year, plate_number, type, odometer_km,
        due_soon_km, due_soon_days, photo_uri, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.name.trim(),
        (input.make_model ?? '').trim(),
        input.year ?? null,
        (input.plate_number ?? '').trim(),
        input.type,
        Math.max(0, Math.round(input.odometer_km)),
        input.due_soon_km ?? 300,
        input.due_soon_days ?? 14,
        (input.photo_uri ?? '').trim(),
        shouldActivate ? 1 : 0,
        now,
        now,
      ]
    );

    newBikeId = res.lastInsertRowId;

    const template = getMaintenanceTemplate(input.type);
    for (let i = 0; i < template.length; i++) {
      const item = template[i];
      await db.runAsync(
        `INSERT INTO maintenance_items (
          bike_id, name, category, interval_km, interval_days,
          last_service_km, last_service_date, notes, sort_order, is_enabled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          newBikeId,
          item.name,
          item.category,
          item.interval_km,
          item.interval_days,
          Math.max(0, Math.round(input.odometer_km)),
          today,
          item.notes,
          i,
        ]
      );
    }
  });

  const created = await db.getFirstAsync<Bike>(
    'SELECT * FROM bikes WHERE id = ?',
    [newBikeId]
  );
  if (!created) {
    throw new Error('Failed to retrieve newly created bike.');
  }
  return created;
}

export interface UpdateBikeInput {
  name: string;
  make_model?: string;
  year?: number | null;
  plate_number?: string;
  type: BikeType;
  odometer_km: number;
  due_soon_km: number;
  due_soon_days: number;
  photo_uri?: string;
}

export async function updateBike(
  bikeId: number,
  input: UpdateBikeInput
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE bikes
     SET name = ?, make_model = ?, year = ?, plate_number = ?, type = ?,
         odometer_km = ?, due_soon_km = ?, due_soon_days = ?, photo_uri = COALESCE(?, photo_uri), updated_at = ?
     WHERE id = ?`,
    [
      input.name.trim(),
      (input.make_model ?? '').trim(),
      input.year ?? null,
      (input.plate_number ?? '').trim(),
      input.type,
      Math.max(0, Math.round(input.odometer_km)),
      Math.max(0, Math.round(input.due_soon_km)),
      Math.max(0, Math.round(input.due_soon_days)),
      input.photo_uri !== undefined ? input.photo_uri.trim() : null,
      now,
      bikeId,
    ]
  );
}

export async function updateBikePhoto(
  bikeId: number,
  photoUri: string
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE bikes SET photo_uri = ?, updated_at = ? WHERE id = ?',
    [photoUri.trim(), now, bikeId]
  );
}

export async function updateBikeOdometer(
  bikeId: number,
  odometerKm: number
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE bikes SET odometer_km = ?, updated_at = ? WHERE id = ?',
    [Math.max(0, Math.round(odometerKm)), now, bikeId]
  );
}

export async function deleteBike(bikeId: number): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM bikes WHERE id = ?', [bikeId]);
    const active = await db.getFirstAsync<Bike>(
      'SELECT * FROM bikes WHERE is_active = 1 LIMIT 1'
    );
    if (!active) {
      const next = await db.getFirstAsync<Bike>(
        'SELECT * FROM bikes ORDER BY created_at ASC LIMIT 1'
      );
      if (next) {
        await db.runAsync('UPDATE bikes SET is_active = 1 WHERE id = ?', [
          next.id,
        ]);
      }
    }
  });
}

// ---------------- MAINTENANCE ITEMS ----------------

export async function getMaintenanceItemsForBike(
  bikeId: number
): Promise<MaintenanceItem[]> {
  const db = await getDatabase();
  return db.getAllAsync<MaintenanceItem>(
    'SELECT * FROM maintenance_items WHERE bike_id = ? AND is_enabled = 1 ORDER BY sort_order ASC, id ASC',
    [bikeId]
  );
}

export async function getAllEnabledMaintenanceItems(): Promise<
  (MaintenanceItem & {
    bike_name: string;
    due_soon_days: number;
  })[]
> {
  const db = await getDatabase();
  return db.getAllAsync<
    MaintenanceItem & { bike_name: string; due_soon_days: number }
  >(
    `SELECT m.*, b.name as bike_name, b.due_soon_days
     FROM maintenance_items m
     JOIN bikes b ON b.id = m.bike_id
     WHERE m.is_enabled = 1`
  );
}

export async function createMaintenanceItem(input: {
  bike_id: number;
  name: string;
  category?: string;
  interval_km: number;
  interval_days: number;
  last_service_km: number;
  last_service_date: string;
  notes?: string;
}): Promise<number> {
  const db = await getDatabase();
  const maxOrder = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) as max_order FROM maintenance_items WHERE bike_id = ?',
    [input.bike_id]
  );
  const res = await db.runAsync(
    `INSERT INTO maintenance_items (
      bike_id, name, category, interval_km, interval_days,
      last_service_km, last_service_date, notes, sort_order, is_enabled
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      input.bike_id,
      input.name.trim(),
      (input.category ?? 'General').trim(),
      Math.max(0, Math.round(input.interval_km)),
      Math.max(0, Math.round(input.interval_days)),
      Math.max(0, Math.round(input.last_service_km)),
      input.last_service_date,
      (input.notes ?? '').trim(),
      (maxOrder?.max_order ?? 0) + 1,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateMaintenanceItem(
  itemId: number,
  input: {
    name?: string;
    category?: string;
    interval_km: number;
    interval_days: number;
    last_service_km?: number;
    last_service_date?: string;
    notes?: string;
  }
): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<MaintenanceItem>(
    'SELECT * FROM maintenance_items WHERE id = ?',
    [itemId]
  );
  if (!existing) return;

  await db.runAsync(
    `UPDATE maintenance_items
     SET name = ?, category = ?, interval_km = ?, interval_days = ?,
         last_service_km = ?, last_service_date = ?, notes = ?
     WHERE id = ?`,
    [
      (input.name ?? existing.name).trim(),
      (input.category ?? existing.category).trim(),
      Math.max(0, Math.round(input.interval_km)),
      Math.max(0, Math.round(input.interval_days)),
      input.last_service_km !== undefined
        ? Math.max(0, Math.round(input.last_service_km))
        : existing.last_service_km,
      input.last_service_date ?? existing.last_service_date,
      (input.notes ?? existing.notes).trim(),
      itemId,
    ]
  );
}

export async function deleteMaintenanceItem(itemId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM maintenance_items WHERE id = ?', [itemId]);
}

// ---------------- SERVICE LOGS ----------------

export async function getServiceLogs(bikeId?: number | null): Promise<ServiceLog[]> {
  const db = await getDatabase();
  if (bikeId) {
    return db.getAllAsync<ServiceLog>(
      `SELECT l.*, b.name as bike_name
       FROM service_logs l
       JOIN bikes b ON b.id = l.bike_id
       WHERE l.bike_id = ?
       ORDER BY l.service_date DESC, l.id DESC`,
      [bikeId]
    );
  }
  return db.getAllAsync<ServiceLog>(
    `SELECT l.*, b.name as bike_name
     FROM service_logs l
     JOIN bikes b ON b.id = l.bike_id
     ORDER BY l.service_date DESC, l.id DESC`
  );
}

export interface CreateServiceLogInput {
  bike_id: number;
  maintenance_item_id?: number | null;
  title: string;
  service_date: string;
  odometer_km: number;
  cost_php: number;
  shop_name?: string;
  notes?: string;
}

export async function createServiceLog(
  input: CreateServiceLogInput
): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const odo = Math.max(0, Math.round(input.odometer_km));
  const cost = Math.max(0, Number(input.cost_php) || 0);
  let insertedId = 0;

  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      `INSERT INTO service_logs (
        bike_id, maintenance_item_id, title, service_date, odometer_km,
        cost_php, shop_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.bike_id,
        input.maintenance_item_id ?? null,
        input.title.trim(),
        input.service_date,
        odo,
        cost,
        (input.shop_name ?? '').trim(),
        (input.notes ?? '').trim(),
        now,
      ]
    );
    insertedId = res.lastInsertRowId;

    // Update linked maintenance item's last service km & date
    if (input.maintenance_item_id) {
      await db.runAsync(
        `UPDATE maintenance_items
         SET last_service_km = ?, last_service_date = ?
         WHERE id = ?`,
        [odo, input.service_date, input.maintenance_item_id]
      );
    }

    // Advance bike odometer if logged odometer is higher
    await db.runAsync(
      `UPDATE bikes
       SET odometer_km = CASE WHEN ? > odometer_km THEN ? ELSE odometer_km END,
           updated_at = ?
       WHERE id = ?`,
      [odo, odo, now, input.bike_id]
    );
  });

  return insertedId;
}

async function resyncMaintenanceItemFromLogs(
  maintenanceItemId: number
): Promise<void> {
  const db = await getDatabase();
  const latestLog = await db.getFirstAsync<{
    odometer_km: number;
    service_date: string;
  }>(
    `SELECT odometer_km, service_date
     FROM service_logs
     WHERE maintenance_item_id = ?
     ORDER BY service_date DESC, odometer_km DESC, id DESC
     LIMIT 1`,
    [maintenanceItemId]
  );

  if (latestLog) {
    await db.runAsync(
      `UPDATE maintenance_items
       SET last_service_km = ?, last_service_date = ?
       WHERE id = ?`,
      [latestLog.odometer_km, latestLog.service_date, maintenanceItemId]
    );
  }
}

export async function updateServiceLog(
  logId: number,
  input: {
    title: string;
    service_date: string;
    odometer_km: number;
    cost_php: number;
    shop_name?: string;
    notes?: string;
  }
): Promise<void> {
  const db = await getDatabase();
  const odo = Math.max(0, Math.round(input.odometer_km));
  const cost = Math.max(0, Number(input.cost_php) || 0);

  const existing = await db.getFirstAsync<{
    maintenance_item_id: number | null;
  }>('SELECT maintenance_item_id FROM service_logs WHERE id = ?', [logId]);

  await db.runAsync(
    `UPDATE service_logs
     SET title = ?, service_date = ?, odometer_km = ?, cost_php = ?,
         shop_name = ?, notes = ?
     WHERE id = ?`,
    [
      input.title.trim(),
      input.service_date,
      odo,
      cost,
      (input.shop_name ?? '').trim(),
      (input.notes ?? '').trim(),
      logId,
    ]
  );

  if (existing?.maintenance_item_id) {
    await resyncMaintenanceItemFromLogs(existing.maintenance_item_id);
  }
}

export async function deleteServiceLog(logId: number): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{
    maintenance_item_id: number | null;
  }>('SELECT maintenance_item_id FROM service_logs WHERE id = ?', [logId]);

  await db.runAsync('DELETE FROM service_logs WHERE id = ?', [logId]);

  if (existing?.maintenance_item_id) {
    await resyncMaintenanceItemFromLogs(existing.maintenance_item_id);
  }
}

// ---------------- UPGRADE NOTES ----------------

export async function getUpgradeNotesForBike(
  bikeId: number
): Promise<UpgradeNote[]> {
  const db = await getDatabase();
  return db.getAllAsync<UpgradeNote>(
    `SELECT * FROM upgrade_notes
     WHERE bike_id = ?
     ORDER BY is_pinned DESC,
       CASE status WHEN 'planned' THEN 0 WHEN 'bought' THEN 1 ELSE 2 END ASC,
       updated_at DESC`,
    [bikeId]
  );
}

export async function createUpgradeNote(input: {
  bike_id: number;
  title: string;
  details?: string;
  estimated_cost_php?: number;
  status?: UpgradeStatus;
  photo_uri?: string;
  is_pinned?: boolean;
}): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.runAsync(
    `INSERT INTO upgrade_notes (
      bike_id, title, details, estimated_cost_php, status, photo_uri, is_pinned, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.bike_id,
      input.title.trim(),
      (input.details ?? '').trim(),
      Math.max(0, Number(input.estimated_cost_php) || 0),
      input.status ?? 'planned',
      (input.photo_uri ?? '').trim(),
      input.is_pinned ? 1 : 0,
      now,
      now,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateUpgradeNote(
  noteId: number,
  input: {
    title: string;
    details?: string;
    estimated_cost_php: number;
    status: UpgradeStatus;
    photo_uri?: string;
    is_pinned: boolean;
  }
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE upgrade_notes
     SET title = ?, details = ?, estimated_cost_php = ?, status = ?,
         photo_uri = COALESCE(?, photo_uri), is_pinned = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.title.trim(),
      (input.details ?? '').trim(),
      Math.max(0, Number(input.estimated_cost_php) || 0),
      input.status,
      input.photo_uri !== undefined ? input.photo_uri.trim() : null,
      input.is_pinned ? 1 : 0,
      now,
      noteId,
    ]
  );
}

export async function toggleUpgradePin(
  noteId: number,
  currentlyPinned: boolean
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE upgrade_notes SET is_pinned = ?, updated_at = ? WHERE id = ?',
    [currentlyPinned ? 0 : 1, now, noteId]
  );
}

export async function deleteUpgradeNote(noteId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM upgrade_notes WHERE id = ?', [noteId]);
}

export async function convertUpgradeToServiceLog(
  note: UpgradeNote,
  odometerKm: number,
  options?: {
    cost_php?: number;
    shop_name?: string;
    service_date?: string;
    notes?: string;
  }
): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const serviceDate = options?.service_date ?? getTodayISO();
  const cost =
    options?.cost_php !== undefined ? options.cost_php : note.estimated_cost_php;
  let logId = 0;

  await db.withTransactionAsync(async () => {
    const odo = Math.max(0, Math.round(odometerKm));
    const res = await db.runAsync(
      `INSERT INTO service_logs (
        bike_id, maintenance_item_id, title, service_date, odometer_km,
        cost_php, shop_name, notes, created_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
      [
        note.bike_id,
        note.title.trim(),
        serviceDate,
        odo,
        Math.max(0, Number(cost) || 0),
        (options?.shop_name ?? '').trim(),
        (options?.notes ?? note.details).trim(),
        now,
      ]
    );
    logId = res.lastInsertRowId;

    await db.runAsync(
      `UPDATE upgrade_notes
       SET status = 'installed', converted_log_id = ?, updated_at = ?
       WHERE id = ?`,
      [logId, now, note.id]
    );

    // Advance bike odometer if logged odometer is higher
    await db.runAsync(
      `UPDATE bikes
       SET odometer_km = CASE WHEN ? > odometer_km THEN ? ELSE odometer_km END,
           updated_at = ?
       WHERE id = ?`,
      [odo, odo, now, note.bike_id]
    );
  });

  return logId;
}

// ---------------- FREEFORM NOTES ----------------

export async function getAllFreeNotes(): Promise<FreeNote[]> {
  const db = await getDatabase();
  return db.getAllAsync<FreeNote>(
    'SELECT * FROM free_notes ORDER BY is_pinned DESC, updated_at DESC, id DESC'
  );
}

export async function createFreeNote(input: {
  title: string;
  body: string;
  is_pinned?: boolean;
}): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.runAsync(
    `INSERT INTO free_notes (title, body, is_pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [
      input.title.trim(),
      input.body.trimEnd(),
      input.is_pinned ? 1 : 0,
      now,
      now,
    ]
  );
  return res.lastInsertRowId;
}

export async function updateFreeNote(
  noteId: number,
  input: {
    title: string;
    body: string;
    is_pinned: boolean;
  }
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE free_notes
     SET title = ?, body = ?, is_pinned = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.title.trim(),
      input.body.trimEnd(),
      input.is_pinned ? 1 : 0,
      now,
      noteId,
    ]
  );
}

export async function toggleFreeNotePin(
  noteId: number,
  currentlyPinned: boolean
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE free_notes SET is_pinned = ?, updated_at = ? WHERE id = ?',
    [currentlyPinned ? 0 : 1, now, noteId]
  );
}

export async function deleteFreeNote(noteId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM free_notes WHERE id = ?', [noteId]);
}

// ---------------- BACKUP & RESTORE ----------------

export async function exportDatabaseData(): Promise<AlagaBackup> {
  const db = await getDatabase();
  const [bikes, maintenance_items, service_logs, upgrade_notes, free_notes] =
    await Promise.all([
      db.getAllAsync<Bike>('SELECT * FROM bikes ORDER BY id ASC'),
      db.getAllAsync<MaintenanceItem>(
        'SELECT * FROM maintenance_items ORDER BY id ASC'
      ),
      db.getAllAsync<ServiceLog>('SELECT * FROM service_logs ORDER BY id ASC'),
      db.getAllAsync<UpgradeNote>('SELECT * FROM upgrade_notes ORDER BY id ASC'),
      db.getAllAsync<FreeNote>('SELECT * FROM free_notes ORDER BY id ASC'),
    ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'ALAGA',
    data: {
      bikes,
      maintenance_items,
      service_logs,
      upgrade_notes,
      free_notes,
    },
  };
}

export async function importDatabaseData(backup: AlagaBackup): Promise<void> {
  if (
    !backup ||
    (backup.app !== 'ALAGA' && backup.app !== 'MotoLog') ||
    !backup.data ||
    !Array.isArray(backup.data.bikes) ||
    !Array.isArray(backup.data.maintenance_items) ||
    !Array.isArray(backup.data.service_logs) ||
    !Array.isArray(backup.data.upgrade_notes)
  ) {
    throw new Error('Invalid ALAGA backup file format.');
  }

  for (const b of backup.data.bikes) {
    if (
      !b ||
      typeof b.id !== 'number' ||
      typeof b.name !== 'string' ||
      !b.name.trim()
    ) {
      throw new Error('Backup contains an invalid motorcycle entry.');
    }
  }

  const safeNonNegInt = (v: unknown, fallback = 0): number => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
  };
  const safeNonNegFloat = (v: unknown, fallback = 0): number => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  const db = await getDatabase();

  await db.execAsync('PRAGMA foreign_keys = OFF;');
  try {
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM free_notes');
      await db.runAsync('DELETE FROM upgrade_notes');
      await db.runAsync('DELETE FROM service_logs');
      await db.runAsync('DELETE FROM maintenance_items');
      await db.runAsync('DELETE FROM bikes');

      for (const b of backup.data.bikes) {
        await db.runAsync(
          `INSERT INTO bikes (
            id, name, make_model, year, plate_number, type, odometer_km,
            due_soon_km, due_soon_days, photo_uri, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            b.id,
            b.name.trim(),
            b.make_model ?? '',
            typeof b.year === 'number' && Number.isFinite(b.year) ? b.year : null,
            b.plate_number ?? '',
            b.type === 'manual' ? 'manual' : 'scooter',
            safeNonNegInt(b.odometer_km, 0),
            safeNonNegInt(b.due_soon_km, 300),
            safeNonNegInt(b.due_soon_days, 14),
            b.photo_uri ?? '',
            b.is_active ? 1 : 0,
            b.created_at ?? new Date().toISOString(),
            b.updated_at ?? new Date().toISOString(),
          ]
        );
      }

      for (const m of backup.data.maintenance_items) {
        if (!m || typeof m.id !== 'number' || typeof m.bike_id !== 'number') {
          continue;
        }
        await db.runAsync(
          `INSERT INTO maintenance_items (
            id, bike_id, name, category, interval_km, interval_days,
            last_service_km, last_service_date, notes, sort_order, is_enabled
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            m.id,
            m.bike_id,
            (m.name ?? 'Maintenance').trim() || 'Maintenance',
            m.category ?? 'General',
            safeNonNegInt(m.interval_km, 0),
            safeNonNegInt(m.interval_days, 0),
            safeNonNegInt(m.last_service_km, 0),
            m.last_service_date ?? getTodayISO(),
            m.notes ?? '',
            safeNonNegInt(m.sort_order, 0),
            m.is_enabled === 0 ? 0 : 1,
          ]
        );
      }

      for (const l of backup.data.service_logs) {
        if (!l || typeof l.id !== 'number' || typeof l.bike_id !== 'number') {
          continue;
        }
        await db.runAsync(
          `INSERT INTO service_logs (
            id, bike_id, maintenance_item_id, title, service_date, odometer_km,
            cost_php, shop_name, notes, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            l.id,
            l.bike_id,
            l.maintenance_item_id ?? null,
            (l.title ?? 'Service').trim() || 'Service',
            l.service_date ?? getTodayISO(),
            safeNonNegInt(l.odometer_km, 0),
            safeNonNegFloat(l.cost_php, 0),
            l.shop_name ?? '',
            l.notes ?? '',
            l.created_at ?? new Date().toISOString(),
          ]
        );
      }

      for (const u of backup.data.upgrade_notes) {
        if (!u || typeof u.id !== 'number' || typeof u.bike_id !== 'number') {
          continue;
        }
        await db.runAsync(
          `INSERT INTO upgrade_notes (
            id, bike_id, title, details, estimated_cost_php, status,
            photo_uri, is_pinned, converted_log_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            u.id,
            u.bike_id,
            (u.title ?? 'Note').trim() || 'Note',
            u.details ?? '',
            safeNonNegFloat(u.estimated_cost_php, 0),
            u.status === 'bought' || u.status === 'installed'
              ? u.status
              : 'planned',
            u.photo_uri ?? '',
            u.is_pinned ? 1 : 0,
            u.converted_log_id ?? null,
            u.created_at ?? new Date().toISOString(),
            u.updated_at ?? new Date().toISOString(),
          ]
        );
      }

      if (Array.isArray(backup.data.free_notes)) {
        for (const fn of backup.data.free_notes) {
          if (!fn || typeof fn.id !== 'number') continue;
          await db.runAsync(
            `INSERT INTO free_notes (id, title, body, is_pinned, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              fn.id,
              fn.title ?? '',
              fn.body ?? '',
              fn.is_pinned ? 1 : 0,
              fn.created_at ?? new Date().toISOString(),
              fn.updated_at ?? new Date().toISOString(),
            ]
          );
        }
      }

      // Ensure at least one bike is active if bikes exist
      const active = await db.getFirstAsync<Bike>(
        'SELECT * FROM bikes WHERE is_active = 1 LIMIT 1'
      );
      if (!active && backup.data.bikes.length > 0) {
        await db.runAsync('UPDATE bikes SET is_active = 1 WHERE id = ?', [
          backup.data.bikes[0].id,
        ]);
      }
    });
  } finally {
    await db.execAsync('PRAGMA foreign_keys = ON;');
  }
}
