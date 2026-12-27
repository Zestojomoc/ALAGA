import {
  Bike,
  MaintenanceItem,
  MaintenanceItemWithStatus,
  MaintenanceStatusLevel,
} from '../types/models';
import { addDaysISO, diffDaysFromToday, getTodayISO } from './formatters';

export function computeMaintenanceStatus(
  item: MaintenanceItem,
  bike: Pick<Bike, 'odometer_km' | 'due_soon_km' | 'due_soon_days'>,
  todayISO: string = getTodayISO()
): MaintenanceItemWithStatus {
  const hasKmInterval = item.interval_km > 0;
  const hasDayInterval = item.interval_days > 0;

  let nextDueKm: number | null = null;
  let remainingKm: number | null = null;
  let kmProgress = 0;

  if (hasKmInterval) {
    nextDueKm = item.last_service_km + item.interval_km;
    remainingKm = nextDueKm - bike.odometer_km;
    const usedKm = bike.odometer_km - item.last_service_km;
    kmProgress = Math.max(0, Math.min(1, usedKm / item.interval_km));
  }

  let nextDueDate: string | null = null;
  let remainingDays: number | null = null;
  let dayProgress = 0;

  if (hasDayInterval && item.last_service_date) {
    nextDueDate = addDaysISO(item.last_service_date, item.interval_days);
    remainingDays = diffDaysFromToday(nextDueDate, todayISO);
    const elapsedDays = item.interval_days - remainingDays;
    dayProgress = Math.max(0, Math.min(1, elapsedDays / item.interval_days));
  }

  let status: MaintenanceStatusLevel = 'good';

  const isKmOverdue = remainingKm !== null && remainingKm <= 0;
  const isDayOverdue = remainingDays !== null && remainingDays <= 0;
  const isKmDueSoon = remainingKm !== null && remainingKm <= bike.due_soon_km;
  const isDayDueSoon = remainingDays !== null && remainingDays <= bike.due_soon_days;

  if (isKmOverdue || isDayOverdue) {
    status = 'overdue';
  } else if (isKmDueSoon || isDayDueSoon) {
    status = 'due_soon';
  }

  const progress = Math.max(kmProgress, dayProgress);

  return {
    ...item,
    status,
    remainingKm,
    remainingDays,
    nextDueKm,
    nextDueDate,
    progress,
    kmProgress,
    dayProgress,
  };
}

export function sortMaintenanceByUrgency(
  items: MaintenanceItemWithStatus[]
): MaintenanceItemWithStatus[] {
  const rank: Record<MaintenanceStatusLevel, number> = {
    overdue: 0,
    due_soon: 1,
    good: 2,
  };

  return [...items].sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) {
      return rank[a.status] - rank[b.status];
    }
    if (b.progress !== a.progress) {
      return b.progress - a.progress;
    }
    return a.sort_order - b.sort_order;
  });
}

export function getStatusLabel(status: MaintenanceStatusLevel): string {
  switch (status) {
    case 'overdue':
      return 'Overdue';
    case 'due_soon':
      return 'Due Soon';
    case 'good':
      return 'Good';
  }
}

export function formatRemainingSummary(item: MaintenanceItemWithStatus): string {
  const parts: string[] = [];
  if (item.remainingKm !== null) {
    if (item.remainingKm < 0) {
      parts.push(`${Math.abs(Math.round(item.remainingKm)).toLocaleString('en-PH')} km overdue`);
    } else if (item.remainingKm === 0) {
      parts.push('Due now (0 km)');
    } else {
      parts.push(`${Math.round(item.remainingKm).toLocaleString('en-PH')} km left`);
    }
  }
  if (item.remainingDays !== null) {
    if (item.remainingDays < 0) {
      parts.push(`${Math.abs(item.remainingDays)}d overdue`);
    } else if (item.remainingDays === 0) {
      parts.push('Due today');
    } else {
      parts.push(`${item.remainingDays}d left`);
    }
  }
  return parts.join(' · ') || 'No interval set';
}
