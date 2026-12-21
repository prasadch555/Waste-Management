import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  CalendarDays,
  CheckCircle2,
  UserCircle,
  Bell,
  PlayCircle,
  AlertTriangle,
  MapPin,
  Phone,
} from 'lucide-react';
import { DashboardShell, NavItem } from './DashboardShell';
import { LeafletMap } from './LeafletMap';
import { StatusBadge, PriorityLabel, AvailabilityBadge } from './StatusBadge';
import { NotificationsView } from './NotificationsView';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import {
  fetchAllPickupRequests,
  fetchWorkerPickupRequests,
  updateWorkerAvailability,
  workerUpdateRequestStatus,
} from '../lib/dbService';
import { formatShortDate, formatTimeRemaining } from '../lib/scheduling';
import { PickupRequest, WorkerAvailability } from '../types/models';

export function WorkerPortal({ onGoHome }: { onGoHome: () => void }) {
  const { profile, workerRecord, notifications, unreadCount, refreshProfile } = useAuth();
  const { showToast, confirmAction } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [pickups, setPickups] = useState<PickupRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [failureModal, setFailureModal] = useState<PickupRequest | null>(null);
  const [failureReason, setFailureReason] = useState('');

  const isAdminPreview = profile?.role === 'admin';

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const list = isAdminPreview
        ? (await fetchAllPickupRequests()).filter((r) => Boolean(r.assignedWorkerId))
        : await fetchWorkerPickupRequests(profile.userId);
      setPickups(list);
    } catch {
      showToast('Failed to load assigned pickups.', 'error');
    } finally {
      setLoading(false);
    }
  }, [profile, isAdminPreview, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activePickups = useMemo(
    () => pickups.filter((p) => ['Assigned', 'In Progress', 'Unsuccessful'].includes(p.status)),
    [pickups]
  );

  const completedPickups = useMemo(
    () => pickups.filter((p) => p.status === 'Completed'),
    [pickups]
  );

  const inProgressCount = useMemo(
    () => pickups.filter((p) => p.status === 'In Progress').length,
    [pickups]
  );

  const handleStatusChange = async (
    request: PickupRequest,
    newStatus: 'In Progress' | 'Completed' | 'Unsuccessful',
    reason = ''
  ) => {
    if (!profile) return;
    if (newStatus === 'Completed') {
      const ok = await confirmAction({
        title: `Complete ${request.trackingCode}?`,
        description: `Confirm ${request.wasteQuantity} kg of ${request.categoryName} has been collected from ${request.pickupAddress}.`,
        confirmLabel: 'Mark Completed',
      });
      if (!ok) return;
    }

    try {
      await workerUpdateRequestStatus({
        request,
        newStatus,
        actorUid: profile.userId,
        actorName: profile.fullName,
        reason,
        isAdminOverride: isAdminPreview,
      });
      setPickups((prev) =>
        prev.map((p) =>
          p.requestId === request.requestId
            ? {
                ...p,
                status: newStatus,
                rejectionReason: newStatus === 'Unsuccessful' ? reason : '',
                statusRemarks: reason || p.statusRemarks,
              }
            : p
        )
      );
      showToast(`${request.trackingCode} marked as ${newStatus}.`);
      setFailureModal(null);
      setFailureReason('');
    } catch {
      showToast('Could not update pickup status.', 'error');
    }
  };

  const handleAvailability = async (next: WorkerAvailability) => {
    if (!workerRecord) {
      showToast('No linked worker profile found for this account.', 'info');
      return;
    }
    try {
      await updateWorkerAvailability(workerRecord.workerId, next);
      await refreshProfile();
      showToast(`Availability updated to ${next}.`);
    } catch {
      showToast('Could not update availability.', 'error');
    }
  };

  const dailyGroups = useMemo(() => {
    const map = new Map<string, PickupRequest[]>();
    for (const p of activePickups) {
      const dateKey = p.scheduledDate || p.preferredDate;
      const arr = map.get(dateKey) || [];
      arr.push(p);
      map.set(dateKey, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [activePickups]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'assigned', label: 'Assigned Pickups', icon: ClipboardCheck, badge: activePickups.length || undefined },
    { id: 'schedule', label: 'Daily Schedule', icon: CalendarDays },
    { id: 'completed', label: 'Completed History', icon: CheckCircle2 },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined },
    { id: 'profile', label: 'Profile', icon: UserCircle },
  ];

  return (
    <DashboardShell
      portalLabel="Worker Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onGoHome={onGoHome}
      onOpenNotifications={() => setActiveTab('notifications')}
    >
      {isAdminPreview && (
        <div className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          Administrator Preview: Showing all worker-assigned pickups across routes so you can test field status updates directly.
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Assigned Queue</p>
              <p className="text-2xl font-bold font-display tabular-nums text-slate-900 mt-1">
                {activePickups.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">In Progress</p>
              <p className="text-2xl font-bold font-display tabular-nums text-amber-700 mt-1">
                {inProgressCount}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Completed Stops</p>
              <p className="text-2xl font-bold font-display tabular-nums text-emerald-700 mt-1">
                {completedPickups.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Collected</p>
              <p className="text-2xl font-bold font-display tabular-nums text-teal-800 mt-1">
                {completedPickups.reduce((s, r) => s + r.wasteQuantity, 0).toFixed(1)} kg
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-slate-900">Assigned Pickup Locations</h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {activePickups.length} active stops
              </span>
            </div>
            {activePickups.length > 0 ? (
              <LeafletMap
                mode="markers"
                requests={activePickups}
                heightClass="h-[340px]"
              />
            ) : (
              <div className="h-[220px] flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
                No active pickup stops assigned right now.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'assigned' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Loading assigned pickups...
            </div>
          ) : activePickups.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              All assigned pickups are completed.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {activePickups.map((req) => (
                <div key={req.requestId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-bold text-slate-900">{req.trackingCode}</p>
                        <PriorityLabel priority={req.priority} />
                      </div>
                      <StatusBadge status={req.status} />
                    </div>
                    <div className="text-sm text-slate-800 font-medium tabular-nums">
                      {req.categoryName} · {req.wasteQuantity.toFixed(1)} kg · {req.areaType}
                    </div>
                    <div className="flex items-start gap-2 text-xs text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{req.pickupAddress} ({req.locality})</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span>{formatShortDate(req.scheduledDate || req.preferredDate)} · {req.timeSlot || 'Slot pending'}</span>
                      {req.scheduledDate && (() => {
                        const rem = formatTimeRemaining(req.scheduledDate, req.timeSlot, req.status);
                        return (
                          <span className={`font-semibold ${rem.isOverdue ? 'text-red-700' : rem.isUrgent ? 'text-amber-700' : 'text-teal-700'}`}>
                            {rem.label}
                          </span>
                        );
                      })()}
                      {req.citizenPhone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {req.citizenPhone}
                        </span>
                      )}
                    </div>
                    {req.instructions && (
                      <p className="text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-md p-2.5">
                        Note: {req.instructions}
                      </p>
                    )}
                    {req.status === 'Unsuccessful' && req.rejectionReason && (
                      <p className="text-xs text-orange-800 bg-orange-50 border border-orange-200 rounded-md p-2.5">
                        Previous issue: {req.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                    {req.status !== 'In Progress' && (
                      <button
                        onClick={() => handleStatusChange(req, 'In Progress')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        Start Collection
                      </button>
                    )}
                    <button
                      onClick={() => handleStatusChange(req, 'Completed')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Completed
                    </button>
                    <button
                      onClick={() => {
                        setFailureModal(req);
                        setFailureReason('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Report Unsuccessful
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {failureModal && (
            <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
                <h3 className="text-lg font-bold text-slate-900">
                  Report Unsuccessful Pickup
                </h3>
                <p className="text-xs text-slate-600">
                  Request {failureModal.trackingCode} · {failureModal.locality}
                </p>
                <textarea
                  rows={3}
                  value={failureReason}
                  onChange={(e) => setFailureReason(e.target.value)}
                  placeholder="Enter reason (e.g., Gate locked, citizen unavailable, incorrect address)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setFailureModal(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (!failureReason.trim()) {
                        showToast('Please enter a reason.', 'error');
                        return;
                      }
                      handleStatusChange(failureModal, 'Unsuccessful', failureReason);
                    }}
                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
                  >
                    Submit Report
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-6">
          {dailyGroups.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              No scheduled daily stops found.
            </div>
          ) : (
            dailyGroups.map(([dateKey, items]) => (
              <div key={dateKey} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 tabular-nums">
                    {formatShortDate(dateKey)}
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {items.length} pickups
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {items
                    .sort((a, b) => (a.timeSlot || '').localeCompare(b.timeSlot || ''))
                    .map((req) => (
                      <div key={req.requestId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <span className="font-mono text-xs text-teal-800">{req.timeSlot || 'Unassigned slot'}</span>
                            <span>·</span>
                            <span>{req.trackingCode}</span>
                            <span>·</span>
                            <span>{req.locality}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            {req.categoryName} ({req.wasteQuantity} kg) — {req.pickupAddress}
                          </p>
                        </div>
                        <StatusBadge status={req.status} />
                      </div>
                    ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'completed' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {completedPickups.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No completed collections yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 text-left border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-medium">Request ID</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium text-right">Weight</th>
                    <th className="py-3 px-4 font-medium">Locality</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completedPickups.map((r) => (
                    <tr key={r.requestId}>
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900">{r.trackingCode}</td>
                      <td className="py-3 px-4 text-slate-700">{r.categoryName}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-800 font-medium">{r.wasteQuantity.toFixed(1)} kg</td>
                      <td className="py-3 px-4 text-slate-600">{r.locality}</td>
                      <td className="py-3 px-4 tabular-nums text-slate-600">{formatShortDate(r.scheduledDate || r.updatedAt)}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{r.statusRemarks || 'Completed cleanly'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsView notifications={notifications} />
      )}

      {activeTab === 'profile' && (
        <div className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Worker Profile & Availability</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {profile?.fullName} · {profile?.email}
            </p>
          </div>
          {workerRecord ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Assigned Zone</span>
                <span className="font-semibold text-slate-900">{workerRecord.assignedArea}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Current Status</span>
                <AvailabilityBadge availability={workerRecord.availability} />
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                {(['Available', 'Assigned', 'On Leave'] as WorkerAvailability[]).map((state) => (
                  <button
                    key={state}
                    onClick={() => handleAvailability(state)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                      workerRecord.availability === state
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Set {state}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Your account is viewing the Worker Portal in preview mode. An administrator can link your email inside Worker Management to assign dedicated routes.
            </p>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
