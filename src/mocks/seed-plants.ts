import type { Plant } from '@/types/domain';

export const MOCK_PLANTS: Plant[] = [
  {
    id: 'p-001',
    serialNumber: 'SOS15SHVBMS2404B01-0005',
    name: 'Turno Truck #5',
    type: 'ev',
    address: 'Mahadevpura, KR Puram, Bengaluru',
    timezone: 'Asia/Kolkata',
    installedAt: '2024-06-12T10:30:00+05:30',
    cellCount: 96,
    tempSensorCount: 40,
  },
  {
    id: 'p-002',
    serialNumber: 'SOS16SBMS2402B01-0316',
    name: 'Turno ESS — Warehouse',
    type: 'stationary',
    address: 'Singayyanapalya, Karnataka',
    timezone: 'Asia/Kolkata',
    installedAt: '2024-02-20T09:00:00+05:30',
    cellCount: 16,
    tempSensorCount: 4,
  },
];
