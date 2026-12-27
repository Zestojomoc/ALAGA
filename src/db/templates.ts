import { BikeType } from '../types/models';

export interface MaintenanceTemplateItem {
  name: string;
  category: string;
  interval_km: number;
  interval_days: number;
  notes: string;
}

export const SCOOTER_MAINTENANCE_TEMPLATE: MaintenanceTemplateItem[] = [
  {
    name: 'Engine Oil',
    category: 'Fluids',
    interval_km: 1500,
    interval_days: 90,
    notes: '10W-40 / 10W-30 JASO MB scooter oil',
  },
  {
    name: 'Gear Oil',
    category: 'Fluids',
    interval_km: 3000,
    interval_days: 180,
    notes: 'Final drive gear oil (every 2 engine oil changes)',
  },
  {
    name: 'CVT Cleaning',
    category: 'Drivetrain',
    interval_km: 3000,
    interval_days: 120,
    notes: 'Clean pulley, clutch bell, dust & inspect grease',
  },
];

export const MANUAL_MAINTENANCE_TEMPLATE: MaintenanceTemplateItem[] = [
  {
    name: 'Engine Oil',
    category: 'Fluids',
    interval_km: 1500,
    interval_days: 90,
    notes: '10W-40 JASO MA/MA2 motorcycle oil for wet clutch',
  },
  {
    name: 'Chain and Sprocket',
    category: 'Drivetrain',
    interval_km: 12000,
    interval_days: 365,
    notes: 'Clean & lube every 500 km; check slack and sprocket teeth',
  },
  {
    name: 'Clutch Lining',
    category: 'Drivetrain',
    interval_km: 15000,
    interval_days: 540,
    notes: 'Check lever free play and slipping under load',
  },
];

export function getMaintenanceTemplate(type: BikeType): MaintenanceTemplateItem[] {
  return type === 'scooter'
    ? SCOOTER_MAINTENANCE_TEMPLATE
    : MANUAL_MAINTENANCE_TEMPLATE;
}
