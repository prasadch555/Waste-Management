export type UserRole = 'citizen' | 'worker' | 'admin';

export type AreaType = 'Urban' | 'Rural';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type WorkerAvailability = 'Available' | 'Assigned' | 'On Leave';

export type RequestStatus =
  | 'Submitted'
  | 'Approved'
  | 'Scheduled'
  | 'Assigned'
  | 'In Progress'
  | 'Completed'
  | 'Rejected'
  | 'Unsuccessful';

export type AssignmentStatus =
  | 'Assigned'
  | 'In Progress'
  | 'Completed'
  | 'Unsuccessful'
  | 'Cancelled';

export type NotificationType =
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'scheduled'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'unsuccessful'
  | 'system';

export const TIME_SLOTS = [
  '07:00 - 09:00',
  '09:00 - 11:00',
  '11:00 - 13:00',
  '14:00 - 16:00',
  '16:00 - 18:00',
] as const;

export const REQUEST_STATUSES: RequestStatus[] = [
  'Submitted',
  'Approved',
  'Scheduled',
  'Assigned',
  'In Progress',
  'Completed',
  'Rejected',
  'Unsuccessful',
];

export const ADMIN_EMAIL = 'pannidurgach555@gmail.com';

export interface UserProfile {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  address: string;
  locality: string;
  areaType: AreaType;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface WasteCategory {
  categoryId: string;
  categoryName: string;
  description: string;
  colorCode: string;
  handlingNotes: string;
  isActive: boolean;
  createdAt: Date;
}

export interface Worker {
  workerId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  assignedArea: string;
  locality: string;
  availability: WorkerAvailability;
  activeStatus: boolean;
  completedCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PickupRequest {
  requestId: string;
  trackingCode: string;
  userId: string;
  citizenName: string;
  citizenPhone: string;
  categoryId: string;
  categoryName: string;
  wasteQuantity: number;
  pickupAddress: string;
  locality: string;
  areaType: AreaType;
  latitude: number;
  longitude: number;
  preferredDate: string;
  scheduledDate: string;
  timeSlot: string;
  priority: PriorityLevel;
  priorityReason: string;
  status: RequestStatus;
  assignedWorkerId: string;
  assignedWorkerName: string;
  assignedWorkerUserId: string;
  instructions: string;
  rejectionReason: string;
  statusRemarks: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkerAssignment {
  assignmentId: string;
  requestId: string;
  trackingCode: string;
  workerId: string;
  workerUserId: string;
  workerName: string;
  locality: string;
  pickupAddress: string;
  assignedDate: string;
  scheduledTime: string;
  assignmentStatus: AssignmentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatusHistory {
  historyId: string;
  requestId: string;
  ownerUserId: string;
  workerUserId: string;
  previousStatus: string;
  newStatus: string;
  updatedBy: string;
  updatedByName: string;
  remarks: string;
  updatedAt: Date;
}

export interface AppNotification {
  notificationId: string;
  userId: string;
  requestId: string;
  trackingCode: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: Date;
}

export interface PublicStats {
  totalCitizens: number;
  totalRequests: number;
  completedPickups: number;
  totalCollectedKg: number;
  activeWorkers: number;
  urbanCount: number;
  ruralCount: number;
  updatedAt: Date;
}

export interface LocalityPreset {
  name: string;
  areaType: AreaType;
  lat: number;
  lng: number;
  zone: string;
}

export const TAMIL_NADU_LOCALITIES: LocalityPreset[] = [
  { name: 'Adyar', areaType: 'Urban', lat: 13.0012, lng: 80.2565, zone: 'Chennai South' },
  { name: 'Anna Nagar', areaType: 'Urban', lat: 13.085, lng: 80.2101, zone: 'Chennai Central' },
  { name: 'Velachery', areaType: 'Urban', lat: 12.9815, lng: 80.218, zone: 'Chennai South' },
  { name: 'Tambaram', areaType: 'Urban', lat: 12.9249, lng: 80.1, zone: 'Tambaram Corporation' },
  { name: 'Chromepet', areaType: 'Urban', lat: 12.9516, lng: 80.1462, zone: 'Tambaram Corporation' },
  { name: 'Chengalpattu', areaType: 'Urban', lat: 12.6819, lng: 79.9888, zone: 'Chengalpattu' },
  { name: 'Maraimalai Nagar', areaType: 'Urban', lat: 12.7933, lng: 80.0252, zone: 'Chengalpattu' },
  { name: 'Kanchipuram', areaType: 'Urban', lat: 12.8342, lng: 79.7036, zone: 'Kanchipuram' },
  { name: 'Sriperumbudur', areaType: 'Rural', lat: 12.9675, lng: 79.9419, zone: 'Kanchipuram Rural' },
  { name: 'Thiruporur', areaType: 'Rural', lat: 12.7244, lng: 80.1847, zone: 'Chengalpattu Rural' },
  { name: 'Madurantakam', areaType: 'Rural', lat: 12.5091, lng: 79.8878, zone: 'Chengalpattu Rural' },
  { name: 'Walajabad', areaType: 'Rural', lat: 12.7925, lng: 79.8266, zone: 'Kanchipuram Rural' },
];

export const ALLOWED_STATUS_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  Submitted: ['Approved', 'Rejected'],
  Approved: ['Scheduled', 'Assigned', 'Rejected'],
  Scheduled: ['Assigned', 'In Progress', 'Rejected'],
  Assigned: ['In Progress', 'Assigned', 'Completed', 'Unsuccessful'],
  'In Progress': ['Completed', 'Unsuccessful'],
  Unsuccessful: ['Scheduled', 'Assigned', 'Rejected'],
  Completed: [],
  Rejected: [],
};

export const WORKER_ALLOWED_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  Submitted: [],
  Approved: [],
  Scheduled: [],
  Assigned: ['In Progress', 'Completed', 'Unsuccessful'],
  'In Progress': ['Completed', 'Unsuccessful'],
  Unsuccessful: ['In Progress'],
  Completed: [],
  Rejected: [],
};

export const FIELD_LIMITS = {
  fullNameMax: 120,
  emailMax: 160,
  phoneMax: 30,
  addressMax: 350,
  localityMax: 80,
  instructionsMax: 400,
  remarksMax: 300,
  minQuantityKg: 0.5,
  maxQuantityKg: 5000,
} as const;
