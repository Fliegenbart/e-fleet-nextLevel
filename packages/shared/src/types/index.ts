// User & Auth Types
export type Role = 'ADMIN' | 'HR' | 'FLEET_MANAGER' | 'DRIVER';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  personnelNumber?: string;
  homeAddress?: string;
  homeLatitude?: number;
  homeLongitude?: number;
  electricityTariff?: number;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  primaryColor?: string;
}

// Vehicle Types
export interface Vehicle {
  id: string;
  userId: string;
  make: string;
  model: string;
  licensePlate?: string;
  vin?: string;
  enodeVehicleId?: string;
  isActive: boolean;
}

// Onboarding Types
export type OnboardingStatus = 'PENDING' | 'CLICKED' | 'VEHICLE_CONNECTED' | 'COMPLETED' | 'EXPIRED';

export interface OnboardingInvite {
  id: string;
  organizationId: string;
  email: string;
  phone?: string;
  firstName: string;
  lastName: string;
  personnelNumber?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  licensePlate?: string;
  token: string;
  expiresAt: string;
  status: OnboardingStatus;
  clickedAt?: string;
  vehicleConnectedAt?: string;
  completedAt?: string;
  userId?: string;
  createdAt: string;
  createdBy: string;
}

// Charging Types
export type LocationType = 'HOME' | 'OFFICE' | 'PUBLIC' | 'UNKNOWN';
export type ReimbursementStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPORTED';

export interface ChargingEvent {
  id: string;
  vehicleId: string;
  startedAt: string;
  endedAt?: string;
  energyKwh: number;
  durationMinutes?: number;
  latitude?: number;
  longitude?: number;
  locationType: LocationType;
  locationName?: string;
  estimatedCostEur?: number;
  reimbursementAmountEur?: number;
  reimbursementStatus: ReimbursementStatus;
  autoDetected: boolean;
  confidenceScore?: number;
  anomalyFlags: string[];
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: {
    message: string;
    code?: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Dashboard Types
export interface DashboardStats {
  totalUsers: number;
  totalVehicles: number;
  pendingInvites: number;
  completedOnboardingsLast30Days: number;
}

export interface OnboardingStats {
  total: number;
  pending: number;
  clicked: number;
  completed: number;
  expired: number;
}
