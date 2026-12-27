export type BikeType = 'scooter' | 'manual';

export type MaintenanceStatusLevel = 'good' | 'due_soon' | 'overdue';

export type UpgradeStatus = 'planned' | 'bought' | 'installed';

export interface Bike {
  id: number;
  name: string;
  make_model: string;
  year: number | null;
  plate_number: string;
  type: BikeType;
  odometer_km: number;
  due_soon_km: number;
  due_soon_days: number;
  photo_uri: string;
  is_active: number; // 1 or 0
  created_at: string;
  updated_at: string;
}

export interface MaintenanceItem {
  id: number;
  bike_id: number;
  name: string;
  category: string;
  interval_km: number;
  interval_days: number;
  last_service_km: number;
  last_service_date: string; // YYYY-MM-DD
  notes: string;
  sort_order: number;
  is_enabled: number; // 1 or 0
}

export interface MaintenanceItemWithStatus extends MaintenanceItem {
  status: MaintenanceStatusLevel;
  remainingKm: number | null;
  remainingDays: number | null;
  nextDueKm: number | null;
  nextDueDate: string | null;
  progress: number; // 0..1 (1 = due or overdue)
  kmProgress: number;
  dayProgress: number;
}

export interface ServiceLog {
  id: number;
  bike_id: number;
  maintenance_item_id: number | null;
  title: string;
  service_date: string; // YYYY-MM-DD
  odometer_km: number;
  cost_php: number;
  shop_name: string;
  notes: string;
  created_at: string;
  bike_name?: string;
}

export interface UpgradeNote {
  id: number;
  bike_id: number;
  title: string;
  details: string;
  estimated_cost_php: number;
  status: UpgradeStatus;
  photo_uri: string;
  is_pinned: number; // 1 or 0
  converted_log_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface FreeNote {
  id: number;
  title: string;
  body: string;
  is_pinned: number; // 1 or 0
  created_at: string;
  updated_at: string;
}

export interface AlagaBackup {
  version: number;
  exportedAt: string;
  app: 'ALAGA' | 'MotoLog';
  data: {
    bikes: Bike[];
    maintenance_items: MaintenanceItem[];
    service_logs: ServiceLog[];
    upgrade_notes: UpgradeNote[];
    free_notes?: FreeNote[];
  };
}
