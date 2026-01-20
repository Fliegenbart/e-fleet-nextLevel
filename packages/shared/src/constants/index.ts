// Vehicle Makes supported by Enode
export const VEHICLE_MAKES = [
  { id: 'TESLA', name: 'Tesla' },
  { id: 'VOLKSWAGEN', name: 'Volkswagen' },
  { id: 'BMW', name: 'BMW' },
  { id: 'MERCEDES', name: 'Mercedes-Benz' },
  { id: 'AUDI', name: 'Audi' },
  { id: 'PORSCHE', name: 'Porsche' },
  { id: 'HYUNDAI', name: 'Hyundai' },
  { id: 'KIA', name: 'Kia' },
  { id: 'FORD', name: 'Ford' },
  { id: 'POLESTAR', name: 'Polestar' },
  { id: 'VOLVO', name: 'Volvo' },
  { id: 'SKODA', name: 'Skoda' },
  { id: 'SEAT', name: 'SEAT / Cupra' },
  { id: 'RENAULT', name: 'Renault' },
  { id: 'PEUGEOT', name: 'Peugeot' },
  { id: 'OPEL', name: 'Opel' },
  { id: 'FIAT', name: 'Fiat' },
  { id: 'NISSAN', name: 'Nissan' },
  { id: 'MINI', name: 'Mini' },
  { id: 'SMART', name: 'Smart' },
] as const;

// Onboarding Status Labels (German)
export const ONBOARDING_STATUS_LABELS = {
  PENDING: 'Ausstehend',
  CLICKED: 'Geöffnet',
  VEHICLE_CONNECTED: 'Fahrzeug verbunden',
  COMPLETED: 'Abgeschlossen',
  EXPIRED: 'Abgelaufen',
} as const;

// Role Labels (German)
export const ROLE_LABELS = {
  ADMIN: 'Administrator',
  HR: 'HR-Mitarbeiter',
  FLEET_MANAGER: 'Flottenmanager',
  DRIVER: 'Fahrer',
} as const;

// Location Type Labels (German)
export const LOCATION_TYPE_LABELS = {
  HOME: 'Zuhause',
  OFFICE: 'Büro',
  PUBLIC: 'Öffentlich',
  UNKNOWN: 'Unbekannt',
} as const;

// Reimbursement Status Labels (German)
export const REIMBURSEMENT_STATUS_LABELS = {
  PENDING: 'Offen',
  APPROVED: 'Freigegeben',
  REJECTED: 'Abgelehnt',
  EXPORTED: 'Exportiert',
} as const;

// Default electricity tariff (Germany average 2024)
export const DEFAULT_ELECTRICITY_TARIFF_EUR = 0.32;

// Home detection confidence threshold
export const HOME_DETECTION_CONFIDENCE_THRESHOLD = 0.6;

// Anomaly detection thresholds
export const ANOMALY_THRESHOLDS = {
  MAX_DAILY_KWH: 100,
  LOCATION_RADIUS_KM: 0.1, // 100m
  MIN_CHARGING_SPEED_KW: 3.6, // Below this is suspicious
  MAX_CHARGING_SPEED_KW: 350, // DC fast charging max
} as const;

// Invite expiration
export const INVITE_EXPIRATION_DAYS = 7;

// DATEV export settings
export const DATEV_EXPORT_DAY_OF_MONTH = 25;
