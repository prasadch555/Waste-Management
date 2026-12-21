import {
  doc,
  writeBatch,
  Timestamp,
  getDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { evaluatePriority } from './scheduling';
import {
  AreaType,
  RequestStatus,
  TAMIL_NADU_LOCALITIES,
  TIME_SLOTS,
} from '../types/models';

const DEMO_CATEGORIES = [
  {
    categoryId: 'cat-plastic',
    categoryName: 'Plastic Waste',
    description: 'Clean bottles, containers, packaging films, and rigid HDPE/PET plastics.',
    colorCode: '#0284c7',
    handlingNotes: 'Rinse food residue and keep dry before collection.',
  },
  {
    categoryId: 'cat-paper',
    categoryName: 'Paper Waste',
    description: 'Newspapers, cardboard cartons, office sheets, magazines, and packaging kraft.',
    colorCode: '#d97706',
    handlingNotes: 'Flatten cardboard boxes and bundle loose paper.',
  },
  {
    categoryId: 'cat-organic',
    categoryName: 'Organic Waste',
    description: 'Kitchen vegetable scraps, garden trimmings, fruit peels, and compostable food waste.',
    colorCode: '#16a34a',
    handlingNotes: 'Separate from plastics; ideal for municipal composting.',
  },
  {
    categoryId: 'cat-ewaste',
    categoryName: 'Electronic Waste',
    description: 'Old phones, chargers, batteries, circuit boards, small appliances, and cables.',
    colorCode: '#7c3aed',
    handlingNotes: 'Keep intact and dry; routed to certified e-waste recyclers.',
  },
  {
    categoryId: 'cat-glass',
    categoryName: 'Glass Waste',
    description: 'Beverage bottles, jars, window glass pieces, and ceramic containers.',
    colorCode: '#0d9488',
    handlingNotes: 'Wrap broken glass securely in thick paper and label.',
  },
  {
    categoryId: 'cat-metal',
    categoryName: 'Metal Waste',
    description: 'Aluminum cans, tin containers, scrap iron fittings, copper wire, and brass.',
    colorCode: '#475569',
    handlingNotes: 'Separate sharp scrap edges from household bags.',
  },
  {
    categoryId: 'cat-general',
    categoryName: 'General Waste',
    description: 'Non-recyclable mixed household sweepings, sanitary wrappers, and residual items.',
    colorCode: '#64748b',
    handlingNotes: 'Secure in tied bags to prevent littering during transit.',
  },
];

const DEMO_WORKERS = [
  { workerId: 'wrk-1', userId: 'demo-worker-1', fullName: 'Muthuvel Selvam', email: 'muthuvel.selvam@ecotrack.example', phone: '9840112201', assignedArea: 'Chennai South Zone', locality: 'Adyar', availability: 'Available' as const, completedCount: 4 },
  { workerId: 'wrk-2', userId: 'demo-worker-2', fullName: 'Karthik Rajan', email: 'karthik.rajan@ecotrack.example', phone: '9840112202', assignedArea: 'Tambaram & Chromepet', locality: 'Tambaram', availability: 'Assigned' as const, completedCount: 3 },
  { workerId: 'wrk-3', userId: 'demo-worker-3', fullName: 'Anitha Murugan', email: 'anitha.murugan@ecotrack.example', phone: '9840112203', assignedArea: 'Chengalpattu Urban & Rural', locality: 'Chengalpattu', availability: 'Available' as const, completedCount: 3 },
  { workerId: 'wrk-4', userId: 'demo-worker-4', fullName: 'Senthil Kumar', email: 'senthil.kumar@ecotrack.example', phone: '9840112204', assignedArea: 'Kanchipuram & Walajabad', locality: 'Kanchipuram', availability: 'Assigned' as const, completedCount: 2 },
  { workerId: 'wrk-5', userId: 'demo-worker-5', fullName: 'Divya Krishnan', email: 'divya.krishnan@ecotrack.example', phone: '9840112205', assignedArea: 'Anna Nagar & Sriperumbudur', locality: 'Anna Nagar', availability: 'Available' as const, completedCount: 2 },
];

const DEMO_CITIZENS: Array<{ id: string; name: string; email: string; phone: string; localityIdx: number; street: string }> = [
  { id: 'cit-01', name: 'Arun Prakash', email: 'arun.prakash@citizen.example', phone: '9444010001', localityIdx: 0, street: '14, 2nd Main Road, Gandhi Nagar' },
  { id: 'cit-02', name: 'Meenakshi Sundaram', email: 'meenakshi.s@citizen.example', phone: '9444010002', localityIdx: 1, street: '88, 6th Avenue, Anna Nagar West' },
  { id: 'cit-03', name: 'Vijayalakshmi Nair', email: 'vijaya.nair@citizen.example', phone: '9444010003', localityIdx: 2, street: '22, Taramani Link Road, Velachery' },
  { id: 'cit-04', name: 'Suresh Babu', email: 'suresh.babu@citizen.example', phone: '9444010004', localityIdx: 3, street: '45, GST Road, West Tambaram' },
  { id: 'cit-05', name: 'Priya Dharshini', email: 'priya.d@citizen.example', phone: '9444010005', localityIdx: 4, street: '9, Radha Nagar Main St, Chromepet' },
  { id: 'cit-06', name: 'Balasubramanian K', email: 'bala.k@citizen.example', phone: '9444010006', localityIdx: 5, street: '101, Raja Street, Chengalpattu' },
  { id: 'cit-07', name: 'Kavitha Ramesh', email: 'kavitha.r@citizen.example', phone: '9444010007', localityIdx: 6, street: '31, NH-45 Rail Nagar, Maraimalai Nagar' },
  { id: 'cit-08', name: 'Natarajan V', email: 'natarajan.v@citizen.example', phone: '9444010008', localityIdx: 7, street: '56, Pillaiyarpalayam Main St, Kanchipuram' },
  { id: 'cit-09', name: 'Revathi Balasamy', email: 'revathi.b@citizen.example', phone: '9444010009', localityIdx: 8, street: '18, Pondur Panchayat Road, Sriperumbudur' },
  { id: 'cit-10', name: 'Elango Murthy', email: 'elango.m@citizen.example', phone: '9444010010', localityIdx: 9, street: '7, Old Mahabalipuram St, Thiruporur' },
  { id: 'cit-11', name: 'Lakshmi Narayanan', email: 'lakshmi.n@citizen.example', phone: '9444010011', localityIdx: 10, street: '42, Karunguzhi Road, Madurantakam' },
  { id: 'cit-12', name: 'Gopalakrishnan T', email: 'gopal.t@citizen.example', phone: '9444010012', localityIdx: 11, street: '12, Palar Bridge St, Walajabad' },
  { id: 'cit-13', name: 'Deepa Venkatesh', email: 'deepa.v@citizen.example', phone: '9444010013', localityIdx: 0, street: '5, Besant Avenue Extension, Adyar' },
  { id: 'cit-14', name: 'Rajeshwari Mani', email: 'rajeshwari.m@citizen.example', phone: '9444010014', localityIdx: 3, street: '64, Mudichur Main Road, Tambaram' },
  { id: 'cit-15', name: 'Saravanan P', email: 'saravanan.p@citizen.example', phone: '9444010015', localityIdx: 5, street: '19, Alagesan Nagar, Chengalpattu' },
];

function dateDaysOffset(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function isoDate(days: number): string {
  return dateDaysOffset(days).toISOString().split('T')[0];
}

export async function isDatabaseSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'appMeta', 'seedStatus'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

/**
 * Seeds realistic Tamil Nadu demonstration dataset (7 waste categories, 15 citizens,
 * 5 workers, 30 pickup requests across 6 months, assignments, timeline history,
 * notifications, and public homepage summary stats). Admin-triggered only.
 */
export async function seedSampleDatabase(adminUid: string, adminName: string): Promise<void> {
  const batch = writeBatch(db);
  const nowTs = Timestamp.now();

  // 1. Seed 7 Waste Categories
  for (const cat of DEMO_CATEGORIES) {
    batch.set(doc(db, 'wasteCategories', cat.categoryId), {
      ...cat,
      isActive: true,
      createdAt: nowTs,
    });
  }

  // 2. Seed 5 Collection Workers
  for (const wrk of DEMO_WORKERS) {
    batch.set(doc(db, 'workers', wrk.workerId), {
      ...wrk,
      activeStatus: true,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  }

  // 3. Seed 15 Citizen Profiles
  for (const cit of DEMO_CITIZENS) {
    const loc = TAMIL_NADU_LOCALITIES[cit.localityIdx];
    batch.set(doc(db, 'users', cit.id), {
      userId: cit.id,
      fullName: cit.name,
      email: cit.email,
      phone: cit.phone,
      role: 'citizen',
      address: `${cit.street}, ${loc.name}, Tamil Nadu`,
      locality: loc.name,
      areaType: loc.areaType as AreaType,
      isDemo: true,
      createdAt: Timestamp.fromDate(dateDaysOffset(-45)),
      updatedAt: nowTs,
    });
  }

  // 4. Seed 30 Pickup Requests spanning statuses & months
  const statusPlan: RequestStatus[] = [
    'Completed', 'Completed', 'Completed', 'Completed', 'Completed',
    'Completed', 'Completed', 'Completed', 'Completed', 'Completed',
    'Completed', 'Completed',
    'In Progress', 'In Progress', 'In Progress',
    'Assigned', 'Assigned', 'Assigned', 'Assigned',
    'Scheduled', 'Scheduled', 'Scheduled',
    'Approved', 'Approved',
    'Submitted', 'Submitted', 'Submitted', 'Submitted',
    'Rejected', 'Unsuccessful',
  ];

  const qtyPlan = [
    18, 12.5, 42, 8.5, 25, 16, 38, 11, 22, 14,
    29, 9, 34, 15, 21, 19.5, 44, 10, 27, 13,
    31, 7.5, 40, 17, 12, 26, 6.5, 36, 15, 20,
  ];

  const createdOffsets = [
    -155, -142, -125, -112, -95, -88, -68, -56, -42, -31,
    -21, -14, -5, -4, -3, -3, -2, -2, -1, -1,
    -1, -1, 0, 0, 0, 0, 0, 0, -9, -6,
  ];

  let completedPickups = 0;
  let totalCollectedKg = 0;
  let urbanCount = 0;
  let ruralCount = 0;

  for (let i = 0; i < 30; i++) {
    const reqNum = i + 1;
    const requestId = `req-demo-${String(reqNum).padStart(2, '0')}`;
    const trackingCode = `SWM-2026-${1001 + i}`;
    const cit = DEMO_CITIZENS[i % DEMO_CITIZENS.length];
    const loc = TAMIL_NADU_LOCALITIES[cit.localityIdx];
    const cat = DEMO_CATEGORIES[i % DEMO_CATEGORIES.length];
    const status = statusPlan[i];
    const wasteQuantity = qtyPlan[i];
    const createdDate = dateDaysOffset(createdOffsets[i]);
    const preferredDate = isoDate(createdOffsets[i] + 2);

    const needsSchedule = ['Scheduled', 'Assigned', 'In Progress', 'Completed', 'Unsuccessful'].includes(status);
    const needsWorker = ['Assigned', 'In Progress', 'Completed', 'Unsuccessful'].includes(status);
    const worker = DEMO_WORKERS[i % DEMO_WORKERS.length];
    const scheduledDate = needsSchedule ? isoDate(status === 'Completed' ? createdOffsets[i] + 2 : (i % 3)) : '';
    const timeSlot = needsSchedule ? TIME_SLOTS[i % TIME_SLOTS.length] : '';

    const evalResult = evaluatePriority({
      wasteQuantity,
      categoryName: cat.categoryName,
      preferredDate,
      createdAt: createdDate,
    });

    if (loc.areaType === 'Urban') urbanCount += 1;
    else ruralCount += 1;
    if (status === 'Completed') {
      completedPickups += 1;
      totalCollectedKg += wasteQuantity;
    }

    // Small jitter so pins in the same locality spread cleanly on the map
    const latOffset = ((i % 5) - 2) * 0.0065;
    const lngOffset = ((Math.floor(i / 5) % 5) - 2) * 0.0065;

    const rejectionReason =
      status === 'Rejected'
        ? 'Waste category contains restricted industrial chemicals outside residential collection.'
        : status === 'Unsuccessful'
        ? 'Gate locked and citizen unavailable during scheduled morning slot.'
        : '';

    const statusRemarks =
      status === 'Completed'
        ? `Collected ${wasteQuantity} kg cleanly and routed to ${loc.zone} transfer center.`
        : status === 'In Progress'
        ? 'Collection crew en route to pickup location.'
        : status === 'Unsuccessful'
        ? 'Attempted collection during time slot; awaiting reschedule.'
        : '';

    batch.set(doc(db, 'pickupRequests', requestId), {
      requestId,
      trackingCode,
      userId: cit.id,
      citizenName: cit.name,
      citizenPhone: cit.phone,
      categoryId: cat.categoryId,
      categoryName: cat.categoryName,
      wasteQuantity,
      pickupAddress: `${cit.street}, ${loc.name}, Tamil Nadu`,
      locality: loc.name,
      areaType: loc.areaType,
      latitude: Number((loc.lat + latOffset).toFixed(5)),
      longitude: Number((loc.lng + lngOffset).toFixed(5)),
      preferredDate,
      scheduledDate,
      timeSlot,
      priority: evalResult.priority,
      priorityReason: evalResult.reason,
      status,
      assignedWorkerId: needsWorker ? worker.workerId : '',
      assignedWorkerName: needsWorker ? worker.fullName : '',
      assignedWorkerUserId: needsWorker ? worker.userId : '',
      instructions:
        cat.categoryId === 'cat-organic'
          ? 'Please ring the gate bell; segregated green bin is kept by the carport.'
          : cat.categoryId === 'cat-ewaste'
          ? 'Packed in a labeled cardboard box inside the porch.'
          : 'Bags placed near the front compound gate.',
      rejectionReason,
      statusRemarks,
      createdAt: Timestamp.fromDate(createdDate),
      updatedAt: nowTs,
    });

    // Status history entries
    batch.set(doc(db, 'statusHistory', `hist-${requestId}-1`), {
      historyId: `hist-${requestId}-1`,
      requestId,
      ownerUserId: cit.id,
      workerUserId: needsWorker ? worker.userId : '',
      previousStatus: '',
      newStatus: 'Submitted',
      updatedBy: cit.id,
      updatedByName: cit.name,
      remarks: `Request ${trackingCode} submitted for ${wasteQuantity} kg of ${cat.categoryName}.`,
      updatedAt: Timestamp.fromDate(createdDate),
    });

    if (status !== 'Submitted') {
      batch.set(doc(db, 'statusHistory', `hist-${requestId}-2`), {
        historyId: `hist-${requestId}-2`,
        requestId,
        ownerUserId: cit.id,
        workerUserId: needsWorker ? worker.userId : '',
        previousStatus: 'Submitted',
        newStatus: status,
        updatedBy: adminUid,
        updatedByName: adminName,
        remarks:
          rejectionReason ||
          statusRemarks ||
          (needsWorker
            ? `Scheduled on ${scheduledDate} (${timeSlot}) with ${worker.fullName}.`
            : `Updated status to ${status}.`),
        updatedAt: nowTs,
      });
    }

    // Worker assignment record
    if (needsWorker) {
      const assignmentStatus =
        status === 'Completed'
          ? 'Completed'
          : status === 'In Progress'
          ? 'In Progress'
          : status === 'Unsuccessful'
          ? 'Unsuccessful'
          : 'Assigned';

      batch.set(doc(db, 'workerAssignments', `asg-${requestId}`), {
        assignmentId: `asg-${requestId}`,
        requestId,
        trackingCode,
        workerId: worker.workerId,
        workerUserId: worker.userId,
        workerName: worker.fullName,
        locality: loc.name,
        pickupAddress: `${cit.street}, ${loc.name}`,
        assignedDate: scheduledDate,
        scheduledTime: timeSlot,
        assignmentStatus,
        createdAt: Timestamp.fromDate(createdDate),
        updatedAt: nowTs,
      });
    }
  }

  // 5. Sample Admin Notifications
  const sampleNotices = [
    {
      notificationId: 'notif-admin-1',
      userId: adminUid,
      requestId: 'req-demo-25',
      trackingCode: 'SWM-2026-1025',
      message: 'New pickup request SWM-2026-1025 submitted in Adyar awaiting approval.',
      type: 'submitted',
      isRead: false,
    },
    {
      notificationId: 'notif-admin-2',
      userId: adminUid,
      requestId: 'req-demo-30',
      trackingCode: 'SWM-2026-1030',
      message: 'Pickup SWM-2026-1030 in Chengalpattu reported unsuccessful: Gate locked.',
      type: 'unsuccessful',
      isRead: false,
    },
    {
      notificationId: 'notif-admin-3',
      userId: adminUid,
      requestId: 'req-demo-12',
      trackingCode: 'SWM-2026-1012',
      message: 'Pickup SWM-2026-1012 completed cleanly by Karthik Rajan (9.0 kg).',
      type: 'completed',
      isRead: true,
    },
  ];

  for (const n of sampleNotices) {
    batch.set(doc(db, 'notifications', n.notificationId), {
      ...n,
      createdAt: nowTs,
    });
  }

  // 6. Public summary statistics (non-PII)
  batch.set(doc(db, 'publicStats', 'summary'), {
    totalCitizens: DEMO_CITIZENS.length,
    totalRequests: 30,
    completedPickups,
    totalCollectedKg: Number(totalCollectedKg.toFixed(1)),
    activeWorkers: DEMO_WORKERS.length,
    urbanCount,
    ruralCount,
    updatedAt: nowTs,
  });

  // 7. Mark seeded flag
  batch.set(doc(db, 'appMeta', 'seedStatus'), {
    seeded: true,
    seededAt: nowTs,
    seededBy: adminUid,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedSampleDatabase');
  }
}
