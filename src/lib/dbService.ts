import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, toDate } from './firebase';
import {
  ADMIN_EMAIL,
  AppNotification,
  AreaType,
  NotificationType,
  PickupRequest,
  PriorityLevel,
  PublicStats,
  RequestStatus,
  StatusHistory,
  UserProfile,
  UserRole,
  WasteCategory,
  Worker,
  WorkerAssignment,
  WorkerAvailability,
} from '../types/models';
import { evaluatePriority } from './scheduling';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function makeTrackingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const year = new Date().getFullYear();
  return `SWM-${year}-${num}`;
}

function mapUser(id: string, data: Record<string, unknown>): UserProfile {
  return {
    userId: String(data.userId || id),
    fullName: String(data.fullName || ''),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    role: (data.role as UserRole) || 'citizen',
    address: String(data.address || ''),
    locality: String(data.locality || 'Adyar'),
    areaType: (data.areaType as AreaType) || 'Urban',
    isDemo: Boolean(data.isDemo),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapCategory(id: string, data: Record<string, unknown>): WasteCategory {
  return {
    categoryId: String(data.categoryId || id),
    categoryName: String(data.categoryName || ''),
    description: String(data.description || ''),
    colorCode: String(data.colorCode || '#16a34a'),
    handlingNotes: String(data.handlingNotes || ''),
    isActive: data.isActive !== false,
    createdAt: toDate(data.createdAt),
  };
}

function mapWorker(id: string, data: Record<string, unknown>): Worker {
  return {
    workerId: String(data.workerId || id),
    userId: String(data.userId || ''),
    fullName: String(data.fullName || ''),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    assignedArea: String(data.assignedArea || ''),
    locality: String(data.locality || ''),
    availability: (data.availability as WorkerAvailability) || 'Available',
    activeStatus: data.activeStatus !== false,
    completedCount: Number(data.completedCount || 0),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapPickupRequest(id: string, data: Record<string, unknown>): PickupRequest {
  return {
    requestId: String(data.requestId || id),
    trackingCode: String(data.trackingCode || id),
    userId: String(data.userId || ''),
    citizenName: String(data.citizenName || ''),
    citizenPhone: String(data.citizenPhone || ''),
    categoryId: String(data.categoryId || ''),
    categoryName: String(data.categoryName || ''),
    wasteQuantity: Number(data.wasteQuantity || 0),
    pickupAddress: String(data.pickupAddress || ''),
    locality: String(data.locality || ''),
    areaType: (data.areaType as AreaType) || 'Urban',
    latitude: Number(data.latitude || 13.0012),
    longitude: Number(data.longitude || 80.2565),
    preferredDate: String(data.preferredDate || ''),
    scheduledDate: String(data.scheduledDate || ''),
    timeSlot: String(data.timeSlot || ''),
    priority: (data.priority as PriorityLevel) || 'Low',
    priorityReason: String(data.priorityReason || ''),
    status: (data.status as RequestStatus) || 'Submitted',
    assignedWorkerId: String(data.assignedWorkerId || ''),
    assignedWorkerName: String(data.assignedWorkerName || ''),
    assignedWorkerUserId: String(data.assignedWorkerUserId || ''),
    instructions: String(data.instructions || ''),
    rejectionReason: String(data.rejectionReason || ''),
    statusRemarks: String(data.statusRemarks || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapAssignment(id: string, data: Record<string, unknown>): WorkerAssignment {
  return {
    assignmentId: String(data.assignmentId || id),
    requestId: String(data.requestId || ''),
    trackingCode: String(data.trackingCode || ''),
    workerId: String(data.workerId || ''),
    workerUserId: String(data.workerUserId || ''),
    workerName: String(data.workerName || ''),
    locality: String(data.locality || ''),
    pickupAddress: String(data.pickupAddress || ''),
    assignedDate: String(data.assignedDate || ''),
    scheduledTime: String(data.scheduledTime || ''),
    assignmentStatus: (data.assignmentStatus as WorkerAssignment['assignmentStatus']) || 'Assigned',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapHistory(id: string, data: Record<string, unknown>): StatusHistory {
  return {
    historyId: String(data.historyId || id),
    requestId: String(data.requestId || ''),
    ownerUserId: String(data.ownerUserId || ''),
    workerUserId: String(data.workerUserId || ''),
    previousStatus: String(data.previousStatus || ''),
    newStatus: String(data.newStatus || ''),
    updatedBy: String(data.updatedBy || ''),
    updatedByName: String(data.updatedByName || ''),
    remarks: String(data.remarks || ''),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapNotification(id: string, data: Record<string, unknown>): AppNotification {
  return {
    notificationId: String(data.notificationId || id),
    userId: String(data.userId || ''),
    requestId: String(data.requestId || ''),
    trackingCode: String(data.trackingCode || ''),
    message: String(data.message || ''),
    type: (data.type as NotificationType) || 'system',
    isRead: Boolean(data.isRead),
    createdAt: toDate(data.createdAt),
  };
}

// --- Users ---
export async function getOrCreateUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const isBootstrapAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = mapUser(snap.id, snap.data() as Record<string, unknown>);
      if (isBootstrapAdmin && existing.role !== 'admin') {
        await updateDoc(ref, { role: 'admin', updatedAt: serverTimestamp() }).catch(() => {});
        return { ...existing, role: 'admin' };
      }
      return existing;
    }

    const role: UserRole = isBootstrapAdmin ? 'admin' : 'citizen';

    const payload = {
      userId: uid,
      fullName: (displayName || email.split('@')[0] || 'Citizen').slice(0, 120),
      email: email.slice(0, 160),
      phone: '',
      role,
      address: '',
      locality: 'Adyar',
      areaType: 'Urban' as AreaType,
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);

    // Ensure admin membership doc exists if bootstrap admin
    if (isBootstrapAdmin) {
      await setDoc(doc(db, 'admins', uid), {
        seeded: true,
        seededAt: serverTimestamp(),
        seededBy: uid,
      }).catch(() => {});
    }

    return {
      userId: uid,
      fullName: payload.fullName,
      email: payload.email,
      phone: '',
      role,
      address: '',
      locality: 'Adyar',
      areaType: 'Urban',
      isDemo: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'address' | 'locality' | 'areaType' | 'role'>>,
  isAdmin = false
): Promise<void> {
  try {
    const clean: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) clean.fullName = updates.fullName.trim().slice(0, 120);
    if (updates.phone !== undefined) clean.phone = updates.phone.trim().slice(0, 30);
    if (updates.address !== undefined) clean.address = updates.address.trim().slice(0, 300);
    if (updates.locality !== undefined) clean.locality = updates.locality.trim().slice(0, 80);
    if (updates.areaType !== undefined) clean.areaType = updates.areaType;
    if (isAdmin && updates.role !== undefined) clean.role = updates.role;

    await updateDoc(doc(db, 'users', uid), clean);
    if (isAdmin && updates.role !== undefined) {
      if (updates.role === 'admin') {
        await setDoc(doc(db, 'admins', uid), {
          seeded: true,
          seededAt: serverTimestamp(),
          seededBy: uid,
        });
      } else {
        await deleteDoc(doc(db, 'admins', uid)).catch(() => {});
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs
      .map((d) => mapUser(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

// --- Public Stats ---
export async function fetchPublicStats(): Promise<PublicStats | null> {
  try {
    const snap = await getDoc(doc(db, 'publicStats', 'summary'));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      totalCitizens: Number(d.totalCitizens || 0),
      totalRequests: Number(d.totalRequests || 0),
      completedPickups: Number(d.completedPickups || 0),
      totalCollectedKg: Number(d.totalCollectedKg || 0),
      activeWorkers: Number(d.activeWorkers || 0),
      urbanCount: Number(d.urbanCount || 0),
      ruralCount: Number(d.ruralCount || 0),
      updatedAt: toDate(d.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function syncPublicStats(
  users: UserProfile[],
  requests: PickupRequest[],
  workers: Worker[]
): Promise<void> {
  try {
    const completed = requests.filter((r) => r.status === 'Completed');
    const totalCollectedKg = completed.reduce((sum, r) => sum + r.wasteQuantity, 0);
    const urbanCount = requests.filter((r) => r.areaType === 'Urban').length;
    const ruralCount = requests.filter((r) => r.areaType === 'Rural').length;

    await setDoc(doc(db, 'publicStats', 'summary'), {
      totalCitizens: users.filter((u) => u.role === 'citizen').length,
      totalRequests: requests.length,
      completedPickups: completed.length,
      totalCollectedKg: Number(totalCollectedKg.toFixed(1)),
      activeWorkers: workers.filter((w) => w.activeStatus).length,
      urbanCount,
      ruralCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'publicStats/summary');
  }
}

// --- Waste Categories ---
export async function fetchWasteCategories(): Promise<WasteCategory[]> {
  try {
    const snap = await getDocs(query(collection(db, 'wasteCategories'), limit(50)));
    return snap.docs
      .map((d) => mapCategory(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.categoryName.localeCompare(b.categoryName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wasteCategories');
  }
}

export async function saveWasteCategory(input: {
  categoryId?: string;
  categoryName: string;
  description: string;
  colorCode: string;
  handlingNotes: string;
  isActive: boolean;
}): Promise<string> {
  const id = input.categoryId || makeId('cat');
  try {
    await setDoc(doc(db, 'wasteCategories', id), {
      categoryId: id,
      categoryName: input.categoryName.trim().slice(0, 80),
      description: input.description.trim().slice(0, 300),
      colorCode: input.colorCode.trim().slice(0, 20) || '#16a34a',
      handlingNotes: input.handlingNotes.trim().slice(0, 250),
      isActive: input.isActive,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `wasteCategories/${id}`);
  }
}

export async function deleteWasteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'wasteCategories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `wasteCategories/${categoryId}`);
  }
}

// --- Workers ---
export async function fetchAllWorkers(): Promise<Worker[]> {
  try {
    const snap = await getDocs(query(collection(db, 'workers'), limit(100)));
    return snap.docs
      .map((d) => mapWorker(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workers');
  }
}

export async function fetchWorkerByUserId(userId: string): Promise<Worker | null> {
  try {
    const snap = await getDocs(
      query(collection(db, 'workers'), where('userId', '==', userId), limit(1))
    );
    if (snap.empty) return null;
    return mapWorker(snap.docs[0].id, snap.docs[0].data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function saveWorker(input: {
  workerId?: string;
  userId?: string;
  fullName: string;
  email: string;
  phone: string;
  assignedArea: string;
  locality: string;
  availability: WorkerAvailability;
  activeStatus: boolean;
  completedCount?: number;
}): Promise<string> {
  const id = input.workerId || makeId('wrk');
  try {
    if (input.workerId) {
      await updateDoc(doc(db, 'workers', id), {
        userId: (input.userId || '').trim().slice(0, 128),
        fullName: input.fullName.trim().slice(0, 120),
        email: input.email.trim().slice(0, 160),
        phone: input.phone.trim().slice(0, 30),
        assignedArea: input.assignedArea.trim().slice(0, 120),
        locality: input.locality.trim().slice(0, 80),
        availability: input.availability,
        activeStatus: input.activeStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'workers', id), {
        workerId: id,
        userId: (input.userId || '').trim().slice(0, 128),
        fullName: input.fullName.trim().slice(0, 120),
        email: input.email.trim().slice(0, 160),
        phone: input.phone.trim().slice(0, 30),
        assignedArea: input.assignedArea.trim().slice(0, 120),
        locality: input.locality.trim().slice(0, 80),
        availability: input.availability,
        activeStatus: input.activeStatus,
        completedCount: input.completedCount || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workers/${id}`);
  }
}

export async function updateWorkerAvailability(
  workerId: string,
  availability: WorkerAvailability
): Promise<void> {
  try {
    await updateDoc(doc(db, 'workers', workerId), {
      availability,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workers/${workerId}`);
  }
}

export async function deleteWorker(workerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workers', workerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workers/${workerId}`);
  }
}

// --- Pickup Requests ---
export async function fetchAllPickupRequests(): Promise<PickupRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'pickupRequests'), limit(250)));
    return snap.docs
      .map((d) => mapPickupRequest(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pickupRequests');
  }
}

export async function fetchCitizenPickupRequests(userId: string): Promise<PickupRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'pickupRequests'), where('userId', '==', userId), limit(100))
    );
    return snap.docs
      .map((d) => mapPickupRequest(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pickupRequests');
  }
}

export async function fetchWorkerPickupRequests(workerUserId: string): Promise<PickupRequest[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'pickupRequests'),
        where('assignedWorkerUserId', '==', workerUserId),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => mapPickupRequest(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.scheduledDate || a.preferredDate).localeCompare(b.scheduledDate || b.preferredDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pickupRequests');
  }
}

export async function createPickupRequest(input: {
  user: UserProfile;
  category: WasteCategory;
  wasteQuantity: number;
  pickupAddress: string;
  locality: string;
  areaType: AreaType;
  latitude: number;
  longitude: number;
  preferredDate: string;
  instructions: string;
}): Promise<PickupRequest> {
  const requestId = makeId('req');
  const trackingCode = makeTrackingCode();
  const priorityEval = evaluatePriority({
    wasteQuantity: input.wasteQuantity,
    categoryName: input.category.categoryName,
    preferredDate: input.preferredDate,
  });

  const batch = writeBatch(db);
  const historyId = makeId('hist');
  const notifId = makeId('notif');

  batch.set(doc(db, 'pickupRequests', requestId), {
    requestId,
    trackingCode,
    userId: input.user.userId,
    citizenName: input.user.fullName.slice(0, 120),
    citizenPhone: input.user.phone.slice(0, 30),
    categoryId: input.category.categoryId,
    categoryName: input.category.categoryName.slice(0, 80),
    wasteQuantity: Number(input.wasteQuantity),
    pickupAddress: input.pickupAddress.trim().slice(0, 350),
    locality: input.locality.trim().slice(0, 80),
    areaType: input.areaType,
    latitude: Number(input.latitude),
    longitude: Number(input.longitude),
    preferredDate: input.preferredDate,
    scheduledDate: '',
    timeSlot: '',
    priority: priorityEval.priority,
    priorityReason: priorityEval.reason.slice(0, 250),
    status: 'Submitted',
    assignedWorkerId: '',
    assignedWorkerName: '',
    assignedWorkerUserId: '',
    instructions: input.instructions.trim().slice(0, 400),
    rejectionReason: '',
    statusRemarks: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'statusHistory', historyId), {
    historyId,
    requestId,
    ownerUserId: input.user.userId,
    workerUserId: '',
    previousStatus: '',
    newStatus: 'Submitted',
    updatedBy: input.user.userId,
    updatedByName: input.user.fullName.slice(0, 120),
    remarks: `Request ${trackingCode} submitted for ${input.wasteQuantity} kg of ${input.category.categoryName}.`,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    userId: input.user.userId,
    requestId,
    trackingCode,
    message: `Your pickup request ${trackingCode} (${input.category.categoryName}, ${input.wasteQuantity} kg) was submitted and assigned ${priorityEval.priority} priority.`,
    type: 'submitted',
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      requestId,
      trackingCode,
      userId: input.user.userId,
      citizenName: input.user.fullName,
      citizenPhone: input.user.phone,
      categoryId: input.category.categoryId,
      categoryName: input.category.categoryName,
      wasteQuantity: input.wasteQuantity,
      pickupAddress: input.pickupAddress.trim(),
      locality: input.locality.trim(),
      areaType: input.areaType,
      latitude: input.latitude,
      longitude: input.longitude,
      preferredDate: input.preferredDate,
      scheduledDate: '',
      timeSlot: '',
      priority: priorityEval.priority,
      priorityReason: priorityEval.reason,
      status: 'Submitted',
      assignedWorkerId: '',
      assignedWorkerName: '',
      assignedWorkerUserId: '',
      instructions: input.instructions.trim(),
      rejectionReason: '',
      statusRemarks: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pickupRequests/${requestId}`);
  }
}

export async function updateCitizenRequestDetails(
  requestId: string,
  instructions: string,
  preferredDate: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'pickupRequests', requestId), {
      instructions: instructions.trim().slice(0, 400),
      preferredDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pickupRequests/${requestId}`);
  }
}

export async function adminUpdateRequestStatus(params: {
  request: PickupRequest;
  newStatus: RequestStatus;
  actorUid: string;
  actorName: string;
  remarks?: string;
  rejectionReason?: string;
  priority?: PriorityLevel;
  scheduledDate?: string;
  timeSlot?: string;
}): Promise<void> {
  const { request, newStatus, actorUid, actorName, remarks, rejectionReason, priority, scheduledDate, timeSlot } = params;
  const batch = writeBatch(db);
  const historyId = makeId('hist');
  const notifId = makeId('notif');

  const updates: Record<string, unknown> = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };
  if (priority) updates.priority = priority;
  if (scheduledDate !== undefined) updates.scheduledDate = scheduledDate;
  if (timeSlot !== undefined) updates.timeSlot = timeSlot;
  if (rejectionReason !== undefined) updates.rejectionReason = rejectionReason.trim().slice(0, 300);
  if (remarks !== undefined) updates.statusRemarks = remarks.trim().slice(0, 300);

  batch.update(doc(db, 'pickupRequests', request.requestId), updates);

  const histRemarks =
    rejectionReason?.trim() ||
    remarks?.trim() ||
    (newStatus === 'Scheduled' && scheduledDate
      ? `Scheduled for ${scheduledDate} (${timeSlot}).`
      : `Status updated from ${request.status} to ${newStatus}.`);

  batch.set(doc(db, 'statusHistory', historyId), {
    historyId,
    requestId: request.requestId,
    ownerUserId: request.userId,
    workerUserId: request.assignedWorkerUserId || '',
    previousStatus: request.status,
    newStatus,
    updatedBy: actorUid,
    updatedByName: actorName.slice(0, 120),
    remarks: histRemarks.slice(0, 350),
    updatedAt: serverTimestamp(),
  });

  const typeMap: Record<RequestStatus, NotificationType> = {
    Submitted: 'submitted',
    Approved: 'approved',
    Scheduled: 'scheduled',
    Assigned: 'assigned',
    'In Progress': 'in_progress',
    Completed: 'completed',
    Rejected: 'rejected',
    Unsuccessful: 'unsuccessful',
  };

  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    userId: request.userId,
    requestId: request.requestId,
    trackingCode: request.trackingCode,
    message: `Pickup ${request.trackingCode}: Status changed to ${newStatus}. ${histRemarks}`.slice(0, 400),
    type: typeMap[newStatus],
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pickupRequests/${request.requestId}`);
  }
}

export async function assignWorkerToRequest(params: {
  request: PickupRequest;
  worker: Worker;
  scheduledDate: string;
  timeSlot: string;
  actorUid: string;
  actorName: string;
  existingAssignments: WorkerAssignment[];
}): Promise<void> {
  const { request, worker, scheduledDate, timeSlot, actorUid, actorName, existingAssignments } = params;
  const batch = writeBatch(db);

  // Cancel any prior active assignment for this request
  const prior = existingAssignments.filter(
    (a) =>
      a.requestId === request.requestId &&
      (a.assignmentStatus === 'Assigned' || a.assignmentStatus === 'In Progress')
  );
  for (const old of prior) {
    batch.update(doc(db, 'workerAssignments', old.assignmentId), {
      assignmentStatus: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  }

  const assignmentId = makeId('asg');
  const historyId = makeId('hist');
  const citizenNotifId = makeId('notif');

  batch.update(doc(db, 'pickupRequests', request.requestId), {
    status: 'Assigned',
    scheduledDate,
    timeSlot,
    assignedWorkerId: worker.workerId,
    assignedWorkerName: worker.fullName.slice(0, 120),
    assignedWorkerUserId: worker.userId || '',
    statusRemarks: `Assigned to ${worker.fullName} for ${scheduledDate} (${timeSlot}).`,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workerAssignments', assignmentId), {
    assignmentId,
    requestId: request.requestId,
    trackingCode: request.trackingCode,
    workerId: worker.workerId,
    workerUserId: worker.userId || '',
    workerName: worker.fullName.slice(0, 120),
    locality: request.locality.slice(0, 80),
    pickupAddress: request.pickupAddress.slice(0, 350),
    assignedDate: scheduledDate,
    scheduledTime: timeSlot,
    assignmentStatus: 'Assigned',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'workers', worker.workerId), {
    availability: 'Assigned',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'statusHistory', historyId), {
    historyId,
    requestId: request.requestId,
    ownerUserId: request.userId,
    workerUserId: worker.userId || '',
    previousStatus: request.status,
    newStatus: 'Assigned',
    updatedBy: actorUid,
    updatedByName: actorName.slice(0, 120),
    remarks: `Worker ${worker.fullName} assigned for ${scheduledDate} (${timeSlot}).`,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'notifications', citizenNotifId), {
    notificationId: citizenNotifId,
    userId: request.userId,
    requestId: request.requestId,
    trackingCode: request.trackingCode,
    message: `Worker ${worker.fullName} has been assigned to pickup ${request.trackingCode} on ${scheduledDate} (${timeSlot}).`,
    type: 'assigned',
    isRead: false,
    createdAt: serverTimestamp(),
  });

  if (worker.userId && !worker.userId.startsWith('demo-')) {
    const workerNotifId = makeId('notif');
    batch.set(doc(db, 'notifications', workerNotifId), {
      notificationId: workerNotifId,
      userId: worker.userId,
      requestId: request.requestId,
      trackingCode: request.trackingCode,
      message: `New assignment ${request.trackingCode} in ${request.locality} on ${scheduledDate} (${timeSlot}).`,
      type: 'assigned',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workerAssignments/${assignmentId}`);
  }
}

export async function workerUpdateRequestStatus(params: {
  request: PickupRequest;
  newStatus: 'In Progress' | 'Completed' | 'Unsuccessful';
  actorUid: string;
  actorName: string;
  reason?: string;
  isAdminOverride?: boolean;
}): Promise<void> {
  const { request, newStatus, actorUid, actorName, reason = '', isAdminOverride = false } = params;
  const batch = writeBatch(db);
  const historyId = makeId('hist');
  const notifId = makeId('notif');

  const remarks =
    newStatus === 'Unsuccessful'
      ? reason.trim() || 'Pickup could not be completed.'
      : newStatus === 'Completed'
      ? reason.trim() || `Collected ${request.wasteQuantity} kg cleanly.`
      : 'Collection worker started pickup route.';

  batch.update(doc(db, 'pickupRequests', request.requestId), {
    status: newStatus,
    rejectionReason: newStatus === 'Unsuccessful' ? remarks.slice(0, 300) : '',
    statusRemarks: remarks.slice(0, 300),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'statusHistory', historyId), {
    historyId,
    requestId: request.requestId,
    ownerUserId: request.userId,
    workerUserId: request.assignedWorkerUserId || actorUid,
    previousStatus: request.status,
    newStatus,
    updatedBy: actorUid,
    updatedByName: actorName.slice(0, 120),
    remarks: remarks.slice(0, 350),
    updatedAt: serverTimestamp(),
  });

  const typeMap: Record<'In Progress' | 'Completed' | 'Unsuccessful', NotificationType> = {
    'In Progress': 'in_progress',
    Completed: 'completed',
    Unsuccessful: 'unsuccessful',
  };

  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    userId: request.userId,
    requestId: request.requestId,
    trackingCode: request.trackingCode,
    message: `Pickup ${request.trackingCode}: ${newStatus}. ${remarks}`.slice(0, 400),
    type: typeMap[newStatus],
    isRead: false,
    createdAt: serverTimestamp(),
  });

  if (isAdminOverride && request.assignedWorkerId && newStatus === 'Completed') {
    batch.update(doc(db, 'workers', request.assignedWorkerId), {
      completedCount: increment(1),
      availability: 'Available',
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pickupRequests/${request.requestId}`);
  }
}

export async function deletePickupRequest(requestId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'pickupRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pickupRequests/${requestId}`);
  }
}

// --- Assignments ---
export async function fetchAllAssignments(): Promise<WorkerAssignment[]> {
  try {
    const snap = await getDocs(query(collection(db, 'workerAssignments'), limit(300)));
    return snap.docs
      .map((d) => mapAssignment(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.assignedDate.localeCompare(a.assignedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workerAssignments');
  }
}

// --- Status History ---
export async function fetchRequestHistory(
  requestId: string,
  ownerUserId?: string,
  isAdmin = false
): Promise<StatusHistory[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'statusHistory'), where('requestId', '==', requestId), limit(50))
      : ownerUserId
      ? query(
          collection(db, 'statusHistory'),
          where('requestId', '==', requestId),
          where('ownerUserId', '==', ownerUserId),
          limit(50)
        )
      : query(collection(db, 'statusHistory'), where('requestId', '==', requestId), limit(50));

    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapHistory(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'statusHistory');
  }
}

// --- Notifications ---
export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, 'notifications', n.notificationId), { isRead: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
  }
}
