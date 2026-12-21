import {
  PickupRequest,
  PriorityLevel,
  Worker,
  WorkerAssignment,
} from '../types/models';

export interface PriorityEvaluation {
  priority: PriorityLevel;
  score: number;
  reason: string;
}

/**
 * Rule-based priority calculation.
 * Evaluates waste quantity, waste category urgency, preferred date proximity,
 * and submission age without external AI or ML services.
 */
export function evaluatePriority(params: {
  wasteQuantity: number;
  categoryName: string;
  preferredDate: string;
  createdAt?: Date;
}): PriorityEvaluation {
  let score = 0;
  const factors: string[] = [];

  // 1. Waste quantity factor
  if (params.wasteQuantity >= 35) {
    score += 4;
    factors.push(`Large load (${params.wasteQuantity} kg)`);
  } else if (params.wasteQuantity >= 15) {
    score += 2;
    factors.push(`Moderate load (${params.wasteQuantity} kg)`);
  } else {
    score += 1;
    factors.push(`Standard load (${params.wasteQuantity} kg)`);
  }

  // 2. Category urgency factor
  const cat = params.categoryName.toLowerCase();
  if (cat.includes('electronic') || cat.includes('e-waste')) {
    score += 3;
    factors.push('Hazardous handling category (E-waste)');
  } else if (cat.includes('organic')) {
    score += 3;
    factors.push('Perishable organic waste');
  } else if (cat.includes('glass') || cat.includes('metal')) {
    score += 2;
    factors.push('Sharp/heavy recyclable stream');
  } else {
    score += 1;
    factors.push('Dry recyclable/general waste');
  }

  // 3. Preferred pickup date proximity
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const pref = new Date(`${params.preferredDate}T00:00:00`);
  if (!Number.isNaN(pref.getTime())) {
    const diffDays = Math.round((pref.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) {
      score += 3;
      factors.push('Preferred date due within 24h');
    } else if (diffDays <= 3) {
      score += 2;
      factors.push('Preferred date within 3 days');
    } else {
      score += 1;
      factors.push('Scheduled ahead (>3 days)');
    }
  }

  // 4. Waiting age bonus
  if (params.createdAt) {
    const ageDays = Math.floor((Date.now() - params.createdAt.getTime()) / (1000 * 60 * 60 * 24));
    if (ageDays >= 3) {
      score += 2;
      factors.push(`Waiting ${ageDays} days in queue`);
    } else if (ageDays >= 1) {
      score += 1;
    }
  }

  let priority: PriorityLevel = 'Low';
  if (score >= 9) {
    priority = 'High';
  } else if (score >= 6) {
    priority = 'Medium';
  }

  return {
    priority,
    score,
    reason: `${factors.join(' · ')} (Score ${score}/12)`,
  };
}

/**
 * Checks whether a worker already has an active overlapping assignment
 * for the given date and time slot.
 */
export function hasWorkerConflict(
  assignments: WorkerAssignment[],
  workerId: string,
  assignedDate: string,
  timeSlot: string,
  excludeRequestId?: string
): WorkerAssignment | undefined {
  return assignments.find(
    (a) =>
      a.workerId === workerId &&
      a.assignedDate === assignedDate &&
      a.scheduledTime === timeSlot &&
      a.requestId !== excludeRequestId &&
      a.assignmentStatus !== 'Cancelled' &&
      a.assignmentStatus !== 'Completed' &&
      a.assignmentStatus !== 'Unsuccessful'
  );
}

/**
 * Suggests best available workers for a request, preferring matching locality,
 * active status, no slot conflict, and fewer active assignments.
 */
export function rankWorkersForRequest(
  workers: Worker[],
  assignments: WorkerAssignment[],
  request: Pick<PickupRequest, 'locality' | 'areaType' | 'requestId'>,
  scheduledDate: string,
  timeSlot: string
): Array<{ worker: Worker; conflict: WorkerAssignment | undefined; activeLoad: number; areaMatch: boolean }> {
  return workers
    .filter((w) => w.activeStatus)
    .map((worker) => {
      const conflict =
        scheduledDate && timeSlot
          ? hasWorkerConflict(assignments, worker.workerId, scheduledDate, timeSlot, request.requestId)
          : undefined;
      const activeLoad = assignments.filter(
        (a) =>
          a.workerId === worker.workerId &&
          (a.assignmentStatus === 'Assigned' || a.assignmentStatus === 'In Progress')
      ).length;
      const areaMatch =
        worker.locality.toLowerCase() === request.locality.toLowerCase() ||
        worker.assignedArea.toLowerCase().includes(request.locality.toLowerCase());

      return { worker, conflict, activeLoad, areaMatch };
    })
    .sort((a, b) => {
      if (Boolean(a.conflict) !== Boolean(b.conflict)) return a.conflict ? 1 : -1;
      if (a.worker.availability === 'On Leave' && b.worker.availability !== 'On Leave') return 1;
      if (b.worker.availability === 'On Leave' && a.worker.availability !== 'On Leave') return -1;
      if (a.areaMatch !== b.areaMatch) return a.areaMatch ? -1 : 1;
      return a.activeLoad - b.activeLoad;
    });
}

export interface LocalityCluster {
  locality: string;
  areaType: 'Urban' | 'Rural';
  requests: PickupRequest[];
  totalKg: number;
  highPriorityCount: number;
}

/**
 * Groups requests by locality to minimize unnecessary worker travel between neighborhoods.
 */
export function groupRequestsByLocality(requests: PickupRequest[]): LocalityCluster[] {
  const map = new Map<string, LocalityCluster>();

  for (const req of requests) {
    const existing = map.get(req.locality);
    if (existing) {
      existing.requests.push(req);
      existing.totalKg += req.wasteQuantity;
      if (req.priority === 'High') existing.highPriorityCount += 1;
    } else {
      map.set(req.locality, {
        locality: req.locality,
        areaType: req.areaType,
        requests: [req],
        totalKg: req.wasteQuantity,
        highPriorityCount: req.priority === 'High' ? 1 : 0,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.highPriorityCount !== a.highPriorityCount) return b.highPriorityCount - a.highPriorityCount;
    return b.totalKg - a.totalKg;
  });
}

export function exportRequestsToCSV(requests: PickupRequest[], filename: string): void {
  const headers = [
    'Tracking Code',
    'Citizen Name',
    'Category',
    'Quantity (kg)',
    'Area Type',
    'Locality',
    'Pickup Address',
    'Latitude',
    'Longitude',
    'Preferred Date',
    'Scheduled Date',
    'Time Slot',
    'Priority',
    'Status',
    'Assigned Worker',
    'Rejection/Failure Reason',
    'Created At',
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = requests.map((r) => [
    r.trackingCode,
    r.citizenName,
    r.categoryName,
    r.wasteQuantity.toFixed(1),
    r.areaType,
    r.locality,
    r.pickupAddress,
    r.latitude.toFixed(5),
    r.longitude.toFixed(5),
    r.preferredDate,
    r.scheduledDate,
    r.timeSlot,
    r.priority,
    r.status,
    r.assignedWorkerName,
    r.rejectionReason,
    r.createdAt.toISOString().split('T')[0],
  ]);

  const csvContent = [
    headers.map(escapeCsv).join(','),
    ...rows.map((row) => row.map(escapeCsv).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatShortDate(date: Date | string): string {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date.length === 10 ? `${date}T00:00:00` : date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Formats how much time remains until a scheduled pickup date and time slot.
 */
export function formatTimeRemaining(
  scheduledDate: string,
  timeSlot = '',
  status?: string
): { label: string; isUrgent: boolean; isOverdue: boolean } {
  if (status === 'Completed') {
    return { label: 'Completed', isUrgent: false, isOverdue: false };
  }
  if (status === 'Rejected') {
    return { label: 'Rejected', isUrgent: false, isOverdue: false };
  }
  if (!scheduledDate) {
    return { label: 'Awaiting allocation', isUrgent: false, isOverdue: false };
  }

  const now = new Date();
  const startHour = timeSlot ? Number(timeSlot.split(':')[0]) : 9;
  const target = new Date(`${scheduledDate}T${String(Number.isFinite(startHour) ? startHour : 9).padStart(2, '0')}:00:00`);
  if (Number.isNaN(target.getTime())) {
    return { label: scheduledDate, isUrgent: false, isOverdue: false };
  }

  const diffMs = target.getTime() - now.getTime();
  const diffHours = Math.round(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0) {
    const pastHours = Math.abs(diffHours);
    if (pastHours < 24) {
      return { label: `Due ${pastHours}h ago`, isUrgent: true, isOverdue: true };
    }
    const pastDays = Math.ceil(pastHours / 24);
    return { label: `Overdue by ${pastDays}d`, isUrgent: true, isOverdue: true };
  }

  if (diffHours <= 2) {
    return { label: `In ${Math.max(1, diffHours)}h`, isUrgent: true, isOverdue: false };
  }
  if (diffHours < 24) {
    return { label: `Today · in ${diffHours}h`, isUrgent: true, isOverdue: false };
  }
  if (diffDays === 1) {
    return { label: 'Tomorrow', isUrgent: false, isOverdue: false };
  }
  return { label: `${diffDays} days left`, isUrgent: false, isOverdue: false };
}

/**
 * Computes how many active workers remain free for a given date and time slot.
 */
export function getSlotCapacity(
  workers: Worker[],
  assignments: WorkerAssignment[],
  date: string,
  timeSlot: string,
  excludeRequestId?: string
): { totalWorkers: number; bookedWorkers: number; remainingWorkers: number } {
  const activeWorkers = workers.filter((w) => w.activeStatus && w.availability !== 'On Leave');
  const bookedWorkerIds = new Set(
    assignments
      .filter(
        (a) =>
          a.assignedDate === date &&
          a.scheduledTime === timeSlot &&
          a.requestId !== excludeRequestId &&
          a.assignmentStatus !== 'Cancelled' &&
          a.assignmentStatus !== 'Completed' &&
          a.assignmentStatus !== 'Unsuccessful'
      )
      .map((a) => a.workerId)
  );
  const totalWorkers = activeWorkers.length;
  const bookedWorkers = activeWorkers.filter((w) => bookedWorkerIds.has(w.workerId)).length;
  return {
    totalWorkers,
    bookedWorkers,
    remainingWorkers: Math.max(0, totalWorkers - bookedWorkers),
  };
}

