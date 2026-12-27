import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getActiveBike,
  getAllBikes,
  getAllEnabledMaintenanceItems,
  getMaintenanceItemsForBike,
  getServiceLogs,
  getUpgradeNotesForBike,
  setActiveBike as repoSetActiveBike,
} from '../db/repository';
import {
  Bike,
  MaintenanceItem,
  MaintenanceItemWithStatus,
  ServiceLog,
  UpgradeNote,
} from '../types/models';
import {
  computeMaintenanceStatus,
  sortMaintenanceByUrgency,
} from '../utils/maintenanceStatus';
import { syncMaintenanceReminders } from '../utils/reminders';

export interface BikeAlertSummary {
  overdue: number;
  dueSoon: number;
}

interface GarageContextValue {
  isLoading: boolean;
  bikes: Bike[];
  activeBike: Bike | null;
  bikeAlerts: Record<number, BikeAlertSummary>;
  maintenanceItems: MaintenanceItemWithStatus[];
  serviceLogs: ServiceLog[];
  upgradeNotes: UpgradeNote[];
  refreshAll: () => Promise<void>;
  switchBike: (bikeId: number) => Promise<void>;

  // Global modal triggers (accessible from Top Header & any tab)
  isBikeSwitcherOpen: boolean;
  openBikeSwitcher: () => void;
  closeBikeSwitcher: () => void;

  isOdoModalOpen: boolean;
  openOdoModal: () => void;
  closeOdoModal: () => void;

  logServiceTarget: {
    open: boolean;
    maintenanceItem?: MaintenanceItem | null;
    prefillTitle?: string;
    prefillCost?: number;
    prefillNotes?: string;
    sourceUpgradeNote?: UpgradeNote | null;
  };
  openLogServiceModal: (opts?: {
    maintenanceItem?: MaintenanceItem | null;
    prefillTitle?: string;
    prefillCost?: number;
    prefillNotes?: string;
    sourceUpgradeNote?: UpgradeNote | null;
  }) => void;
  closeLogServiceModal: () => void;

  toastMessage: string | null;
  showToast: (message: string) => void;
}

const GarageContext = createContext<GarageContextValue | null>(null);

export function GarageProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [activeBike, setActiveBikeState] = useState<Bike | null>(null);
  const [rawMaintenanceItems, setRawMaintenanceItems] = useState<
    MaintenanceItem[]
  >([]);
  const [allEnabledItems, setAllEnabledItems] = useState<MaintenanceItem[]>([]);
  const [serviceLogs, setServiceLogs] = useState<ServiceLog[]>([]);
  const [upgradeNotes, setUpgradeNotes] = useState<UpgradeNote[]>([]);

  const [isBikeSwitcherOpen, setIsBikeSwitcherOpen] = useState(false);
  const [isOdoModalOpen, setIsOdoModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [logServiceTarget, setLogServiceTarget] = useState<{
    open: boolean;
    maintenanceItem?: MaintenanceItem | null;
    prefillTitle?: string;
    prefillCost?: number;
    prefillNotes?: string;
    sourceUpgradeNote?: UpgradeNote | null;
  }>({ open: false });

  const refreshAll = useCallback(async () => {
    try {
      const [allBikes, currentActive, allLogs, allItems] = await Promise.all([
        getAllBikes(),
        getActiveBike(),
        getServiceLogs(null),
        getAllEnabledMaintenanceItems(),
      ]);

      setBikes(allBikes);
      setActiveBikeState(currentActive);
      setServiceLogs(allLogs);
      setAllEnabledItems(allItems);

      if (currentActive) {
        const [items, notes] = await Promise.all([
          getMaintenanceItemsForBike(currentActive.id),
          getUpgradeNotesForBike(currentActive.id),
        ]);
        setRawMaintenanceItems(items);
        setUpgradeNotes(notes);
      } else {
        setRawMaintenanceItems([]);
        setUpgradeNotes([]);
      }

      syncMaintenanceReminders().catch(() => {});
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const switchBike = useCallback(
    async (bikeId: number) => {
      await repoSetActiveBike(bikeId);
      setIsBikeSwitcherOpen(false);
      await refreshAll();
    },
    [refreshAll]
  );

  const bikeAlerts = useMemo<Record<number, BikeAlertSummary>>(() => {
    const bikeById = new Map<number, Bike>();
    for (const b of bikes) bikeById.set(b.id, b);

    const summary: Record<number, BikeAlertSummary> = {};
    for (const item of allEnabledItems) {
      const bike = bikeById.get(item.bike_id);
      if (!bike) continue;
      const computed = computeMaintenanceStatus(item, bike);
      if (!summary[bike.id]) {
        summary[bike.id] = { overdue: 0, dueSoon: 0 };
      }
      if (computed.status === 'overdue') summary[bike.id].overdue++;
      else if (computed.status === 'due_soon') summary[bike.id].dueSoon++;
    }
    return summary;
  }, [bikes, allEnabledItems]);

  const maintenanceItems = useMemo(() => {
    if (!activeBike) return [];
    const computed = rawMaintenanceItems.map((item) =>
      computeMaintenanceStatus(item, activeBike)
    );
    return sortMaintenanceByUrgency(computed);
  }, [rawMaintenanceItems, activeBike]);

  const openLogServiceModal = useCallback(
    (opts?: {
      maintenanceItem?: MaintenanceItem | null;
      prefillTitle?: string;
      prefillCost?: number;
      prefillNotes?: string;
      sourceUpgradeNote?: UpgradeNote | null;
    }) => {
      setLogServiceTarget({
        open: true,
        maintenanceItem: opts?.maintenanceItem ?? null,
        prefillTitle: opts?.prefillTitle,
        prefillCost: opts?.prefillCost,
        prefillNotes: opts?.prefillNotes,
        sourceUpgradeNote: opts?.sourceUpgradeNote ?? null,
      });
    },
    []
  );

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const closeLogServiceModal = useCallback(() => {
    setLogServiceTarget({ open: false });
  }, []);

  const value = useMemo<GarageContextValue>(
    () => ({
      isLoading,
      bikes,
      activeBike,
      bikeAlerts,
      maintenanceItems,
      serviceLogs,
      upgradeNotes,
      refreshAll,
      switchBike,
      isBikeSwitcherOpen,
      openBikeSwitcher: () => setIsBikeSwitcherOpen(true),
      closeBikeSwitcher: () => setIsBikeSwitcherOpen(false),
      isOdoModalOpen,
      openOdoModal: () => setIsOdoModalOpen(true),
      closeOdoModal: () => setIsOdoModalOpen(false),
      logServiceTarget,
      openLogServiceModal,
      closeLogServiceModal,
      toastMessage,
      showToast,
    }),
    [
      isLoading,
      bikes,
      activeBike,
      bikeAlerts,
      maintenanceItems,
      serviceLogs,
      upgradeNotes,
      refreshAll,
      switchBike,
      isBikeSwitcherOpen,
      isOdoModalOpen,
      logServiceTarget,
      openLogServiceModal,
      closeLogServiceModal,
      toastMessage,
      showToast,
    ]
  );

  return (
    <GarageContext.Provider value={value}>{children}</GarageContext.Provider>
  );
}

export function useGarage(): GarageContextValue {
  const ctx = useContext(GarageContext);
  if (!ctx) {
    throw new Error('useGarage must be used within a GarageProvider');
  }
  return ctx;
}
