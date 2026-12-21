import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarClock,
  Users,
  Truck,
  Tags,
  MapPin,
  BarChart3,
  Bell,
  Search,
  Download,
  CheckCircle2,
  XCircle,
  UserCheck,
  Database,
  Plus,
  Trash2,
  Eye,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { DashboardShell, NavItem } from './DashboardShell';
import { LeafletMap } from './LeafletMap';
import { StatusBadge, PriorityLabel, AvailabilityBadge } from './StatusBadge';
import { TrackingTimeline } from './TrackingTimeline';
import { NotificationsView } from './NotificationsView';
import { AdminCharts } from './AdminCharts';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import {
  adminUpdateRequestStatus,
  assignWorkerToRequest,
  deletePickupRequest,
  deleteWasteCategory,
  deleteWorker,
  fetchAllAssignments,
  fetchAllPickupRequests,
  fetchAllUsers,
  fetchAllWorkers,
  fetchRequestHistory,
  fetchWasteCategories,
  saveWasteCategory,
  saveWorker,
  syncPublicStats,
  updateUserProfile,
} from '../lib/dbService';
import {
  evaluatePriority,
  exportRequestsToCSV,
  formatShortDate,
  formatTimeRemaining,
  getSlotCapacity,
  groupRequestsByLocality,
  hasWorkerConflict,
  rankWorkersForRequest,
  todayISO,
} from '../lib/scheduling';
import { seedSampleDatabase } from '../lib/seedData';
import {
  PickupRequest,
  PriorityLevel,
  REQUEST_STATUSES,
  StatusHistory,
  TAMIL_NADU_LOCALITIES,
  TIME_SLOTS,
  UserProfile,
  UserRole,
  WasteCategory,
  Worker,
  WorkerAssignment,
  WorkerAvailability,
} from '../types/models';

export function AdminPortal({ onGoHome }: { onGoHome: () => void }) {
  const { profile, notifications, unreadCount } = useAuth();
  const { showToast, confirmAction } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);

  // Request filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Citizen search
  const [citizenSearch, setCitizenSearch] = useState('');
  const [citizenAreaFilter, setCitizenAreaFilter] = useState('All');

  // Detail & action modals
  const [detailReq, setDetailReq] = useState<PickupRequest | null>(null);
  const [detailHistory, setDetailHistory] = useState<StatusHistory[]>([]);
  const [scheduleReq, setScheduleReq] = useState<PickupRequest | null>(null);
  const [schedDate, setSchedDate] = useState(todayISO());
  const [schedSlot, setSchedSlot] = useState<string>(TIME_SLOTS[0]);
  const [schedWorkerId, setSchedWorkerId] = useState('');
  const [schedPriority, setSchedPriority] = useState<PriorityLevel>('Medium');

  const [rejectReq, setRejectReq] = useState<PickupRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Worker modal
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | undefined>();
  const [wName, setWName] = useState('');
  const [wEmail, setWEmail] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [wUserId, setWUserId] = useState('');
  const [wArea, setWArea] = useState('Chennai South Zone');
  const [wLocality, setWLocality] = useState('Adyar');
  const [wAvailability, setWAvailability] = useState<WorkerAvailability>('Available');

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | undefined>();
  const [cName, setCName] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cColor, setCColor] = useState('#16a34a');
  const [cNotes, setCNotes] = useState('');
  const [cActive, setCActive] = useState(true);

  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const results = await Promise.allSettled([
      fetchAllPickupRequests(),
      fetchAllWorkers(),
      fetchAllUsers(),
      fetchWasteCategories(),
      fetchAllAssignments(),
    ]);

    if (results[0].status === 'fulfilled') {
      setRequests(results[0].value);
    } else {
      setLoadError('Could not load pickup requests. Verify you are signed in with the administrator account (pannidurgach555@gmail.com).');
    }
    if (results[1].status === 'fulfilled') setWorkers(results[1].value);
    if (results[2].status === 'fulfilled') setUsers(results[2].value);
    if (results[3].status === 'fulfilled') setCategories(results[3].value);
    if (results[4].status === 'fulfilled') setAssignments(results[4].value);

    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!detailReq) return;
    fetchRequestHistory(detailReq.requestId, detailReq.userId, true)
      .then(setDetailHistory)
      .catch(() => setDetailHistory([]));
  }, [detailReq]);

  const handleSeedDemo = async () => {
    if (!profile) return;
    const ok = await confirmAction({
      title: 'Load Sample Tamil Nadu Data?',
      description:
        'This will populate 7 waste categories, 15 citizens, 5 collection workers, 30 pickup requests across Chennai, Tambaram, Chengalpattu, Kanchipuram and rural areas, worker assignments, history, and sample notifications into Firestore.',
      confirmLabel: 'Load Sample Data',
    });
    if (!ok) return;

    setSeeding(true);
    try {
      await seedSampleDatabase(profile.userId, profile.fullName);
      await loadAll();
      showToast('Sample Tamil Nadu dataset loaded successfully.');
    } catch {
      showToast('Could not seed sample dataset.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  // KPI metrics computed strictly from real DB records
  const kpis = useMemo(() => {
    const citizensCount = users.filter((u) => u.role === 'citizen').length;
    const pending = requests.filter((r) => r.status === 'Submitted').length;
    const approved = requests.filter((r) => r.status === 'Approved').length;
    const scheduled = requests.filter((r) => r.status === 'Scheduled').length;
    const assigned = requests.filter((r) => r.status === 'Assigned' || r.status === 'In Progress').length;
    const completed = requests.filter((r) => r.status === 'Completed');
    const rejected = requests.filter((r) => r.status === 'Rejected' || r.status === 'Unsuccessful').length;
    const totalCollectedKg = completed.reduce((s, r) => s + r.wasteQuantity, 0);
    const availWorkers = workers.filter((w) => w.activeStatus && w.availability === 'Available').length;
    const busyWorkers = workers.filter((w) => w.activeStatus && w.availability === 'Assigned').length;

    return {
      citizensCount,
      totalRequests: requests.length,
      pending,
      approved,
      scheduled,
      assigned,
      completedCount: completed.length,
      rejected,
      totalCollectedKg,
      availWorkers,
      busyWorkers,
    };
  }, [requests, workers, users]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (areaFilter !== 'All' && r.areaType !== areaFilter) return false;
      if (categoryFilter !== 'All' && r.categoryId !== categoryFilter) return false;
      const dStr = r.scheduledDate || r.preferredDate;
      if (dateFrom && dStr < dateFrom) return false;
      if (dateTo && dStr > dateTo) return false;
      const q = searchQuery.toLowerCase().trim();
      if (
        q &&
        !r.trackingCode.toLowerCase().includes(q) &&
        !r.citizenName.toLowerCase().includes(q) &&
        !r.locality.toLowerCase().includes(q) &&
        !r.categoryName.toLowerCase().includes(q) &&
        !r.assignedWorkerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [requests, statusFilter, areaFilter, categoryFilter, dateFrom, dateTo, searchQuery]);

  const schedulableQueue = useMemo(() => {
    const rankOrder: Record<PriorityLevel, number> = { High: 0, Medium: 1, Low: 2 };
    return requests
      .filter((r) => ['Submitted', 'Approved', 'Scheduled', 'Unsuccessful'].includes(r.status))
      .sort((a, b) => {
        if (rankOrder[a.priority] !== rankOrder[b.priority]) {
          return rankOrder[a.priority] - rankOrder[b.priority];
        }
        return a.createdAt.getTime() - b.createdAt.getTime();
      });
  }, [requests]);

  const localityClusters = useMemo(
    () => groupRequestsByLocality(schedulableQueue),
    [schedulableQueue]
  );

  const workerRankingForModal = useMemo(() => {
    if (!scheduleReq) return [];
    return rankWorkersForRequest(workers, assignments, scheduleReq, schedDate, schedSlot);
  }, [scheduleReq, workers, assignments, schedDate, schedSlot]);

  const openScheduleModal = (req: PickupRequest) => {
    setScheduleReq(req);
    setSchedDate(req.scheduledDate || req.preferredDate || todayISO());
    setSchedSlot(req.timeSlot || TIME_SLOTS[0]);
    setSchedWorkerId(req.assignedWorkerId || '');
    setSchedPriority(req.priority);
  };

  const handleApprove = async (req: PickupRequest) => {
    if (!profile) return;
    try {
      await adminUpdateRequestStatus({
        request: req,
        newStatus: 'Approved',
        actorUid: profile.userId,
        actorName: profile.fullName,
        remarks: 'Request approved for collection scheduling.',
      });
      await loadAll();
      showToast(`${req.trackingCode} approved.`);
    } catch {
      showToast('Failed to approve request.', 'error');
    }
  };

  const handleRejectConfirm = async () => {
    if (!profile || !rejectReq) return;
    if (!rejectReason.trim()) {
      showToast('Please provide a rejection reason.', 'error');
      return;
    }
    try {
      await adminUpdateRequestStatus({
        request: rejectReq,
        newStatus: 'Rejected',
        actorUid: profile.userId,
        actorName: profile.fullName,
        rejectionReason: rejectReason,
      });
      setRejectReq(null);
      setRejectReason('');
      await loadAll();
      showToast(`${rejectReq.trackingCode} rejected.`, 'info');
    } catch {
      showToast('Could not reject request.', 'error');
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !scheduleReq) return;

    try {
      if (schedWorkerId) {
        const worker = workers.find((w) => w.workerId === schedWorkerId);
        if (!worker) return;

        // Overlap conflict protection
        const conflict = hasWorkerConflict(
          assignments,
          worker.workerId,
          schedDate,
          schedSlot,
          scheduleReq.requestId
        );
        if (conflict) {
          showToast(
            `Schedule conflict: ${worker.fullName} is already assigned to ${conflict.trackingCode} on ${schedDate} (${schedSlot}). Choose another worker or slot.`,
            'error'
          );
          return;
        }

        // First override priority if changed
        if (schedPriority !== scheduleReq.priority) {
          await adminUpdateRequestStatus({
            request: scheduleReq,
            newStatus: scheduleReq.status,
            actorUid: profile.userId,
            actorName: profile.fullName,
            priority: schedPriority,
            remarks: `Priority adjusted to ${schedPriority}.`,
          });
        }

        await assignWorkerToRequest({
          request: { ...scheduleReq, priority: schedPriority },
          worker,
          scheduledDate: schedDate,
          timeSlot: schedSlot,
          actorUid: profile.userId,
          actorName: profile.fullName,
          existingAssignments: assignments,
        });
        showToast(`${scheduleReq.trackingCode} assigned to ${worker.fullName}.`);
      } else {
        await adminUpdateRequestStatus({
          request: scheduleReq,
          newStatus: 'Scheduled',
          actorUid: profile.userId,
          actorName: profile.fullName,
          priority: schedPriority,
          scheduledDate: schedDate,
          timeSlot: schedSlot,
          remarks: `Scheduled for ${schedDate} (${schedSlot}).`,
        });
        showToast(`${scheduleReq.trackingCode} scheduled for ${schedDate}.`);
      }

      setScheduleReq(null);
      await loadAll();
    } catch {
      showToast('Failed to save schedule.', 'error');
    }
  };

  const handleDeleteRequest = async (req: PickupRequest) => {
    const ok = await confirmAction({
      title: `Delete ${req.trackingCode}?`,
      description: 'This permanently removes the pickup request from the database.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await deletePickupRequest(req.requestId);
      setRequests((prev) => prev.filter((r) => r.requestId !== req.requestId));
      showToast('Pickup request deleted.', 'info');
    } catch {
      showToast('Could not delete request.', 'error');
    }
  };

  const handleSaveWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim() || !wArea.trim()) {
      showToast('Worker name and assigned area are required.', 'error');
      return;
    }
    try {
      await saveWorker({
        workerId: editingWorkerId,
        userId: wUserId,
        fullName: wName,
        email: wEmail,
        phone: wPhone,
        assignedArea: wArea,
        locality: wLocality,
        availability: wAvailability,
        activeStatus: true,
      });
      setWorkerModalOpen(false);
      await loadAll();
      showToast(editingWorkerId ? 'Worker updated.' : 'Worker added.');
    } catch {
      showToast('Failed to save worker.', 'error');
    }
  };

  const handleDeleteWorker = async (wrk: Worker) => {
    const ok = await confirmAction({
      title: `Remove ${wrk.fullName}?`,
      description: 'The worker will be removed from the active roster.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteWorker(wrk.workerId);
      await loadAll();
      showToast('Worker removed.', 'info');
    } catch {
      showToast('Could not remove worker.', 'error');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) {
      showToast('Category name is required.', 'error');
      return;
    }
    try {
      await saveWasteCategory({
        categoryId: editingCatId,
        categoryName: cName,
        description: cDesc,
        colorCode: cColor,
        handlingNotes: cNotes,
        isActive: cActive,
      });
      setCatModalOpen(false);
      await loadAll();
      showToast(editingCatId ? 'Category updated.' : 'Category created.');
    } catch {
      showToast('Failed to save waste category.', 'error');
    }
  };

  const handleDeleteCategory = async (cat: WasteCategory) => {
    const ok = await confirmAction({
      title: `Delete ${cat.categoryName}?`,
      description: 'Existing historical requests keep their category label.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteWasteCategory(cat.categoryId);
      await loadAll();
      showToast('Category deleted.', 'info');
    } catch {
      showToast('Could not delete category.', 'error');
    }
  };

  const handleChangeUserRole = async (usr: UserProfile, role: UserRole) => {
    try {
      await updateUserProfile(usr.userId, { role }, true);
      setUsers((prev) => prev.map((u) => (u.userId === usr.userId ? { ...u, role } : u)));
      showToast(`${usr.fullName} updated to ${role}.`);
    } catch {
      showToast('Could not change role.', 'error');
    }
  };

  const handleSyncStats = async () => {
    try {
      await syncPublicStats(users, requests, workers);
      showToast('Public homepage statistics synced from database.');
    } catch {
      showToast('Failed to sync statistics.', 'error');
    }
  };

  const areaStats = useMemo(() => {
    const map = new Map<string, { locality: string; areaType: string; total: number; completed: number; totalKg: number }>();
    for (const r of requests) {
      const curr = map.get(r.locality) || {
        locality: r.locality,
        areaType: r.areaType,
        total: 0,
        completed: 0,
        totalKg: 0,
      };
      curr.total += 1;
      if (r.status === 'Completed') curr.completed += 1;
      curr.totalKg += r.wasteQuantity;
      map.set(r.locality, curr);
    }
    return Array.from(map.values()).sort((a, b) => b.totalKg - a.totalKg);
  }, [requests]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (citizenAreaFilter !== 'All' && u.areaType !== citizenAreaFilter) return false;
      const q = citizenSearch.toLowerCase().trim();
      if (
        q &&
        !u.fullName.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.locality.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, citizenSearch, citizenAreaFilter]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Pickup Requests', icon: ClipboardList, badge: kpis.pending || undefined },
    { id: 'scheduling', label: 'Scheduling & Groups', icon: CalendarClock },
    { id: 'workers', label: 'Workers', icon: Truck },
    { id: 'citizens', label: 'Citizens', icon: Users },
    { id: 'categories', label: 'Waste Categories', icon: Tags },
    { id: 'areas', label: 'Area Monitoring', icon: MapPin },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined },
  ];

  return (
    <DashboardShell
      portalLabel="Admin Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onGoHome={onGoHome}
      onOpenNotifications={() => setActiveTab('notifications')}
      headerActions={
        <div className="flex items-center gap-2">
          <button
            onClick={handleSyncStats}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Stats
          </button>
          <button
            onClick={() => exportRequestsToCSV(filteredRequests, `smart-waste-report-${todayISO()}.csv`)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      }
    >
      {/* Empty Database Seed Prompt */}
      {!loading && requests.length === 0 && (
        <div className="mb-6 bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-emerald-950">
                Initialize Tamil Nadu Demonstration Dataset
              </h3>
              <p className="text-xs text-emerald-900/80 mt-0.5">
                Your database is clean. Load 7 waste categories, 15 citizens, 5 workers, and 30 realistic pickup requests across Chennai, Tambaram, Chengalpattu, Kanchipuram and rural areas to explore analytics, mapping, and scheduling right away.
              </p>
            </div>
          </div>
          <button
            onClick={handleSeedDemo}
            disabled={seeding}
            className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
          </button>
        </div>
      )}

      {loadError && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-red-900">
          <span>{loadError}</span>
          <button
            onClick={() => loadAll()}
            className="px-3.5 py-1.5 text-xs font-semibold bg-white border border-red-300 rounded-lg hover:bg-red-100 cursor-pointer shrink-0"
          >
            Retry Loading
          </button>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Prominent Pending Approval & Time Allocation Panel */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Requests Waiting for Approval &amp; Time Allocation
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Review citizen requests below, click Approve to accept, or click Allocate to assign a date, time slot, and worker.
                </p>
              </div>
              <button
                onClick={() => setActiveTab('requests')}
                className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                Open Full Requests Table
              </button>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading pickup requests...</div>
            ) : schedulableQueue.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No pending pickup requests awaiting approval or time allocation right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {schedulableQueue.slice(0, 6).map((r) => {
                  const analysis = evaluatePriority({
                    wasteQuantity: r.wasteQuantity,
                    categoryName: r.categoryName,
                    preferredDate: r.preferredDate,
                    createdAt: r.createdAt,
                  });
                  return (
                    <div
                      key={r.requestId}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">{r.trackingCode}</span>
                          <StatusBadge status={r.status} />
                          <PriorityLabel priority={r.priority} />
                        </div>
                        <p className="text-sm text-slate-800">
                          <span className="font-medium">{r.citizenName}</span> · {r.categoryName} ({r.wasteQuantity.toFixed(1)} kg) · {r.locality} ({r.areaType})
                        </p>
                        <p className="text-xs text-slate-500">
                          Preferred: {formatShortDate(r.preferredDate)} · Analysis: {analysis.reason}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {r.status === 'Submitted' && (
                          <button
                            onClick={() => handleApprove(r)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Approve Request
                          </button>
                        )}
                        <button
                          onClick={() => openScheduleModal(r)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                        >
                          <UserCheck className="w-4 h-4" />
                          Allocate Date &amp; Time
                        </button>
                        <button
                          onClick={() => {
                            setRejectReq(r);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 10 KPI Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Citizens', value: kpis.citizensCount, tone: 'text-slate-900' },
              { label: 'Total Requests', value: kpis.totalRequests, tone: 'text-slate-900' },
              { label: 'Pending Review', value: kpis.pending, tone: 'text-amber-700' },
              { label: 'Approved', value: kpis.approved, tone: 'text-sky-700' },
              { label: 'Scheduled', value: kpis.scheduled, tone: 'text-teal-700' },
              { label: 'Assigned / Active', value: kpis.assigned, tone: 'text-indigo-700' },
              { label: 'Completed Pickups', value: kpis.completedCount, tone: 'text-emerald-700' },
              { label: 'Rejected / Failed', value: kpis.rejected, tone: 'text-red-700' },
              { label: 'Total Collected', value: `${kpis.totalCollectedKg.toFixed(1)} kg`, tone: 'text-emerald-800' },
              { label: 'Workers (Avail / Busy)', value: `${kpis.availWorkers} / ${kpis.busyWorkers}`, tone: 'text-slate-900' },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">{k.label}</p>
                <p className={`text-xl font-bold font-display tabular-nums mt-1 ${k.tone}`}>
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Live Admin Map */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-slate-900">Pickup Locations Overview</h3>
                <span className="text-xs text-slate-500 tabular-nums">{requests.length} requests</span>
              </div>
              <LeafletMap
                mode="markers"
                requests={requests}
                onSelectRequest={(r) => setDetailReq(r)}
                heightClass="h-[340px]"
              />
            </div>

            {/* Priority Queue Snapshot */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">Action Queue</h3>
                <button
                  onClick={() => setActiveTab('requests')}
                  className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  Manage All
                </button>
              </div>
              <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[340px]">
                {schedulableQueue.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">Queue is clear.</div>
                ) : (
                  schedulableQueue.slice(0, 8).map((r) => (
                    <div key={r.requestId} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">{r.trackingCode}</span>
                          <PriorityLabel priority={r.priority} />
                        </div>
                        <p className="text-xs text-slate-600 truncate mt-0.5">
                          {r.locality} · {r.categoryName} ({r.wasteQuantity} kg)
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {r.status === 'Submitted' && (
                          <button
                            onClick={() => handleApprove(r)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer whitespace-nowrap"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => openScheduleModal(r)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                        >
                          Allocate
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <AdminCharts requests={requests} />
        </div>
      )}

      {activeTab === 'requests' && (
        <div className="space-y-5">
          {/* Filter toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search ID, citizen, locality, worker..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Statuses</option>
              {REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">Urban & Rural</option>
              <option value="Urban">Urban Only</option>
              <option value="Rural">Rural Only</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>{c.categoryName}</option>
              ))}
            </select>
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
                setAreaFilter('All');
                setCategoryFilter('All');
                setDateFrom('');
                setDateTo('');
              }}
              className="px-3 py-2 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 text-left border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-medium">Request</th>
                    <th className="py-3 px-4 font-medium">Citizen</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Qty</th>
                    <th className="py-3 px-4 font-medium">Area</th>
                    <th className="py-3 px-4 font-medium">Schedule / Worker</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right sticky right-0 bg-slate-50 shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.08)]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500">
                        No requests match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((r) => (
                      <tr key={r.requestId} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs font-semibold text-slate-900">{r.trackingCode}</div>
                          <PriorityLabel priority={r.priority} />
                        </td>
                        <td className="py-3 px-4 text-slate-800">{r.citizenName}</td>
                        <td className="py-3 px-4 text-slate-600">{r.categoryName}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">{r.wasteQuantity.toFixed(1)} kg</td>
                        <td className="py-3 px-4 text-xs">
                          <div className="text-slate-800 font-medium">{r.locality}</div>
                          <div className="text-slate-500">{r.areaType}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                          {r.scheduledDate ? (
                            <>
                              <div className="font-medium text-slate-800">{formatShortDate(r.scheduledDate)} · {r.timeSlot}</div>
                              {(() => {
                                const rem = formatTimeRemaining(r.scheduledDate, r.timeSlot, r.status);
                                return (
                                  <div className={`font-medium ${rem.isOverdue ? 'text-red-700' : rem.isUrgent ? 'text-amber-700' : 'text-teal-700'}`}>
                                    {rem.label}
                                  </div>
                                );
                              })()}
                            </>
                          ) : (
                            <div>Pref: {formatShortDate(r.preferredDate)} · Pending allocation</div>
                          )}
                          {r.assignedWorkerName && (
                            <div className="text-emerald-700 font-medium">{r.assignedWorkerName}</div>
                          )}
                        </td>
                        <td className="py-3 px-4"><StatusBadge status={r.status} /></td>
                        <td className="py-3 px-4 text-right whitespace-nowrap sticky right-0 bg-white shadow-[-6px_0_8px_-6px_rgba(15,23,42,0.08)]">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setDetailReq(r)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                              title="View timeline & map"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            {r.status === 'Submitted' && (
                              <button
                                onClick={() => handleApprove(r)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 cursor-pointer"
                                title="Approve request"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            {r.status !== 'Completed' && r.status !== 'Rejected' && (
                              <>
                                <button
                                  onClick={() => openScheduleModal(r)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                                  title="Analyze, allocate date/time & assign worker"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  Allocate
                                </button>
                                <button
                                  onClick={() => {
                                    setRejectReq(r);
                                    setRejectReason('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer"
                                  title="Reject request"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => handleDeleteRequest(r)}
                              className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'scheduling' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-lg font-bold text-slate-900 mb-1">
              Locality Grouping & Rule-Based Queue
            </h2>
            <p className="text-xs text-slate-600">
              Pending, approved, scheduled, and unsuccessful requests are grouped by locality to reduce unnecessary worker travel and sorted by priority (High → Medium → Low) then submission time.
            </p>
          </div>

          {localityClusters.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              All pickup requests are currently assigned or completed.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {localityClusters.map((cluster) => (
                <div key={cluster.locality} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {cluster.locality}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {cluster.areaType} · {cluster.requests.length} requests · {cluster.totalKg.toFixed(1)} kg total
                      </p>
                    </div>
                    {cluster.highPriorityCount > 0 && (
                      <span className="text-xs font-semibold text-red-700">
                        {cluster.highPriorityCount} High Priority
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {cluster.requests.map((r) => (
                      <div key={r.requestId} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900">{r.trackingCode}</span>
                            <PriorityLabel priority={r.priority} />
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 truncate">
                            {r.categoryName} · {r.wasteQuantity} kg · {r.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {r.status === 'Submitted' && (
                            <button
                              onClick={() => handleApprove(r)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 cursor-pointer whitespace-nowrap"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            onClick={() => openScheduleModal(r)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                          >
                            Allocate
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Active Assignment Board */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Worker Assignment Schedule</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 text-left border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Time Slot</th>
                    <th className="py-3 px-4 font-medium">Worker</th>
                    <th className="py-3 px-4 font-medium">Request</th>
                    <th className="py-3 px-4 font-medium">Locality</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.slice(0, 20).map((a) => (
                    <tr key={a.assignmentId}>
                      <td className="py-3 px-4 tabular-nums text-slate-700">{formatShortDate(a.assignedDate)}</td>
                      <td className="py-3 px-4 font-mono text-xs text-teal-800">{a.scheduledTime}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{a.workerName}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{a.trackingCode}</td>
                      <td className="py-3 px-4 text-slate-600">{a.locality}</td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700">{a.assignmentStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'workers' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Collection Workers</h2>
            <button
              onClick={() => {
                setEditingWorkerId(undefined);
                setWName('');
                setWEmail('');
                setWPhone('');
                setWUserId('');
                setWArea('Chennai South Zone');
                setWLocality('Adyar');
                setWAvailability('Available');
                setWorkerModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Worker
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {workers.map((w) => (
              <div key={w.workerId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{w.fullName}</h3>
                    <p className="text-xs text-slate-500">{w.assignedArea}</p>
                  </div>
                  <AvailabilityBadge availability={w.availability} />
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p>Base Locality: <span className="font-medium text-slate-800">{w.locality}</span></p>
                  {w.phone && <p className="tabular-nums">Phone: {w.phone}</p>}
                  {w.email && <p className="truncate">Email: {w.email}</p>}
                  <p className="tabular-nums">Completed Pickups: <span className="font-semibold text-emerald-800">{w.completedCount}</span></p>
                </div>
                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setEditingWorkerId(w.workerId);
                      setWName(w.fullName);
                      setWEmail(w.email);
                      setWPhone(w.phone);
                      setWUserId(w.userId);
                      setWArea(w.assignedArea);
                      setWLocality(w.locality || 'Adyar');
                      setWAvailability(w.availability);
                      setWorkerModalOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-md hover:bg-slate-200 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteWorker(w)}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-md hover:bg-red-100 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'citizens' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search citizens by name, email, locality..."
                value={citizenSearch}
                onChange={(e) => setCitizenSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <select
              value={citizenAreaFilter}
              onChange={(e) => setCitizenAreaFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">All Areas</option>
              <option value="Urban">Urban</option>
              <option value="Rural">Rural</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 text-left border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Phone</th>
                    <th className="py-3 px-4 font-medium">Locality</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.userId}>
                      <td className="py-3 px-4 font-medium text-slate-900">{u.fullName}</td>
                      <td className="py-3 px-4 text-slate-600">{u.email}</td>
                      <td className="py-3 px-4 tabular-nums text-slate-600">{u.phone || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{u.locality} · {u.areaType}</td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          onChange={(e) => handleChangeUserRole(u, e.target.value as UserRole)}
                          className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="citizen">Citizen</option>
                          <option value="worker">Worker</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'categories' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">Waste Categories</h2>
            <button
              onClick={() => {
                setEditingCatId(undefined);
                setCName('');
                setCDesc('');
                setCColor('#16a34a');
                setCNotes('');
                setCActive(true);
                setCatModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Category
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <div key={cat.categoryId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: cat.colorCode }} />
                      <h3 className="text-base font-semibold text-slate-900">{cat.categoryName}</h3>
                    </div>
                    <span className={`text-xs font-medium ${cat.isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {cat.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mb-2">{cat.description}</p>
                  {cat.handlingNotes && <p className="text-xs text-slate-500">Tip: {cat.handlingNotes}</p>}
                </div>
                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setEditingCatId(cat.categoryId);
                      setCName(cat.categoryName);
                      setCDesc(cat.description);
                      setCColor(cat.colorCode);
                      setCNotes(cat.handlingNotes);
                      setCActive(cat.isActive);
                      setCatModalOpen(true);
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-md hover:bg-slate-200 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteCategory(cat)}
                    className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-md hover:bg-red-100 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'areas' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-base font-semibold text-slate-900 mb-3">
              Tamil Nadu Urban & Rural Pickup Map
            </h3>
            <LeafletMap
              mode="markers"
              requests={requests}
              onSelectRequest={(r) => setDetailReq(r)}
              heightClass="h-[400px]"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">Area-Wise Monitoring Breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 text-left border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-medium">Locality</th>
                    <th className="py-3 px-4 font-medium">Area Type</th>
                    <th className="py-3 px-4 font-medium text-right">Requests</th>
                    <th className="py-3 px-4 font-medium text-right">Completed</th>
                    <th className="py-3 px-4 font-medium text-right">Total Waste (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {areaStats.map((a) => (
                    <tr key={a.locality}>
                      <td className="py-3 px-4 font-medium text-slate-900">{a.locality}</td>
                      <td className="py-3 px-4 text-slate-600">{a.areaType}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">{a.total}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700 font-medium">{a.completed}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-900 font-semibold">{a.totalKg.toFixed(1)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Report Export Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">From Date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">To Date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Area Type</label>
                <select
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="All">All Areas</option>
                  <option value="Urban">Urban</option>
                  <option value="Rural">Rural</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="All">All Statuses</option>
                  {REQUEST_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            <button
              onClick={() => exportRequestsToCSV(filteredRequests, `waste-report-${todayISO()}.csv`)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download Filtered CSV ({filteredRequests.length})
            </button>
          </div>

          <AdminCharts requests={filteredRequests} />
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsView notifications={notifications} />
      )}

      {/* --- Modals --- */}
      {/* Request Detail & Timeline Modal */}
      {detailReq && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-mono">{detailReq.trackingCode}</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {detailReq.citizenName} · {detailReq.categoryName} · {detailReq.wasteQuantity} kg · {detailReq.locality} ({detailReq.areaType})
                </p>
              </div>
              <StatusBadge status={detailReq.status} />
            </div>

            <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <p><span className="font-semibold text-slate-800">Address:</span> {detailReq.pickupAddress}</p>
              <p><span className="font-semibold text-slate-800">Priority Rule:</span> {detailReq.priorityReason || detailReq.priority}</p>
              {detailReq.instructions && <p><span className="font-semibold text-slate-800">Instructions:</span> {detailReq.instructions}</p>}
            </div>

            <TrackingTimeline request={detailReq} history={detailHistory} />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
              {detailReq.status === 'Submitted' && (
                <button
                  onClick={async () => {
                    const target = detailReq;
                    await handleApprove(target);
                    setDetailReq({ ...target, status: 'Approved' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-sky-700 text-white rounded-lg hover:bg-sky-800 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Request
                </button>
              )}
              {detailReq.status !== 'Completed' && detailReq.status !== 'Rejected' && (
                <>
                  <button
                    onClick={() => {
                      const target = detailReq;
                      setDetailReq(null);
                      openScheduleModal(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    Allocate Date &amp; Time
                  </button>
                  <button
                    onClick={() => {
                      const target = detailReq;
                      setDetailReq(null);
                      setRejectReq(target);
                      setRejectReason('');
                    }}
                    className="px-4 py-2 text-sm font-medium bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => setDetailReq(null)}
                className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule & Assign Worker Modal */}
      {scheduleReq && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveSchedule}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 my-4 max-h-[92vh] overflow-y-auto"
          >
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Analyze &amp; Allocate — {scheduleReq.trackingCode}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {scheduleReq.locality} ({scheduleReq.areaType}) · {scheduleReq.categoryName} · {scheduleReq.wasteQuantity} kg
              </p>
            </div>

            {(() => {
              const analysis = evaluatePriority({
                wasteQuantity: scheduleReq.wasteQuantity,
                categoryName: scheduleReq.categoryName,
                preferredDate: scheduleReq.preferredDate,
                createdAt: scheduleReq.createdAt,
              });
              return (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">Admin Request Analysis</span>
                    <PriorityLabel priority={analysis.priority} />
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{analysis.reason}</p>
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Allocated Pickup Date</label>
              <input
                type="date"
                value={schedDate}
                onChange={(e) => setSchedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Select Time Slot (Remaining Worker Capacity on {formatShortDate(schedDate)})
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TIME_SLOTS.map((s) => {
                  const cap = getSlotCapacity(workers, assignments, schedDate, s, scheduleReq.requestId);
                  const active = schedSlot === s;
                  const full = cap.totalWorkers > 0 && cap.remainingWorkers === 0;
                  return (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setSchedSlot(s)}
                      className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                          : full
                          ? 'bg-red-50/50 border-red-200 text-red-800'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-mono text-xs font-semibold">{s}</div>
                      <div className="text-[11px] tabular-nums opacity-80">
                        {cap.totalWorkers === 0
                          ? 'No workers registered yet'
                          : `${cap.remainingWorkers} of ${cap.totalWorkers} workers remaining`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority Override</label>
              <select
                value={schedPriority}
                onChange={(e) => setSchedPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assign Collection Worker (Overlap Check Active)
              </label>
              <select
                value={schedWorkerId}
                onChange={(e) => setSchedWorkerId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Schedule Only (Assign worker later)</option>
                {workerRankingForModal.map(({ worker, conflict, areaMatch, activeLoad }) => (
                  <option key={worker.workerId} value={worker.workerId} disabled={Boolean(conflict)}>
                    {worker.fullName} — {areaMatch ? 'Area Match · ' : ''}{activeLoad} active
                    {conflict ? ` [Conflict: ${conflict.trackingCode}]` : ''}
                  </option>
                ))}
              </select>
              {workerRankingForModal.some((w) => w.conflict) && (
                <p className="mt-1.5 text-[11px] text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Workers with overlapping assignments in this slot are disabled to prevent double-booking.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setScheduleReq(null)}
                className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                Save Schedule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {rejectReq && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Reject {rejectReq.trackingCode}</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this request is rejected..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectReq(null)}
                className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectConfirm}
                className="px-4 py-2 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Worker Modal */}
      {workerModalOpen && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveWorker} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {editingWorkerId ? 'Edit Worker' : 'Add Collection Worker'}
            </h3>
            <input type="text" placeholder="Full Name" value={wName} onChange={(e) => setWName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" required />
            <input type="email" placeholder="Email" value={wEmail} onChange={(e) => setWEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <input type="tel" placeholder="Phone Number" value={wPhone} onChange={(e) => setWPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <input type="text" placeholder="Assigned Zone" value={wArea} onChange={(e) => setWArea(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" required />
            <div className="grid grid-cols-2 gap-3">
              <select value={wLocality} onChange={(e) => setWLocality(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {TAMIL_NADU_LOCALITIES.map((l) => (
                  <option key={l.name} value={l.name}>{l.name}</option>
                ))}
              </select>
              <select value={wAvailability} onChange={(e) => setWAvailability(e.target.value as WorkerAvailability)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="Available">Available</option>
                <option value="Assigned">Assigned</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>
            <input type="text" placeholder="Linked Auth UID (optional)" value={wUserId} onChange={(e) => setWUserId(e.target.value)} className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setWorkerModalOpen(false)} className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer">Save Worker</button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveCategory} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {editingCatId ? 'Edit Waste Category' : 'Add Waste Category'}
            </h3>
            <input type="text" placeholder="Category Name" value={cName} onChange={(e) => setCName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" required />
            <textarea rows={2} placeholder="Description" value={cDesc} onChange={(e) => setCDesc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <input type="text" placeholder="Handling Notes / Tip" value={cNotes} onChange={(e) => setCNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-slate-700">
                Color
                <input type="color" value={cColor} onChange={(e) => setCColor(e.target.value)} className="w-8 h-7 border border-slate-200 rounded cursor-pointer" />
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={cActive} onChange={(e) => setCActive(e.target.checked)} />
                Active for requests
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCatModalOpen(false)} className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer">Save Category</button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
