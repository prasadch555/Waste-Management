import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  MapPin,
  Bell,
  UserCircle,
  Search,
  CheckCircle2,
  Clock,
  Truck,
  Edit3,
  Save,
} from 'lucide-react';
import { DashboardShell, NavItem } from './DashboardShell';
import { LeafletMap } from './LeafletMap';
import { StatusBadge, PriorityLabel } from './StatusBadge';
import { TrackingTimeline } from './TrackingTimeline';
import { NotificationsView } from './NotificationsView';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import {
  createPickupRequest,
  fetchCitizenPickupRequests,
  fetchRequestHistory,
  fetchWasteCategories,
  updateCitizenRequestDetails,
  updateUserProfile,
} from '../lib/dbService';
import { evaluatePriority, formatShortDate, formatTimeRemaining, todayISO } from '../lib/scheduling';
import {
  ADMIN_EMAIL,
  AreaType,
  FIELD_LIMITS,
  PickupRequest,
  StatusHistory,
  TAMIL_NADU_LOCALITIES,
  WasteCategory,
} from '../types/models';

const FALLBACK_CATS: WasteCategory[] = [
  { categoryId: 'cat-plastic', categoryName: 'Plastic Waste', description: 'Clean bottles, containers, packaging films.', colorCode: '#0284c7', handlingNotes: 'Keep dry and rinsed.', isActive: true, createdAt: new Date() },
  { categoryId: 'cat-paper', categoryName: 'Paper Waste', description: 'Newspapers, cartons, magazines.', colorCode: '#d97706', handlingNotes: 'Flatten boxes.', isActive: true, createdAt: new Date() },
  { categoryId: 'cat-organic', categoryName: 'Organic Waste', description: 'Kitchen scraps and garden trimmings.', colorCode: '#16a34a', handlingNotes: 'Separate from plastic.', isActive: true, createdAt: new Date() },
  { categoryId: 'cat-ewaste', categoryName: 'Electronic Waste', description: 'Old phones, chargers, batteries.', colorCode: '#7c3aed', handlingNotes: 'Keep intact and dry.', isActive: true, createdAt: new Date() },
  { categoryId: 'cat-glass', categoryName: 'Glass Waste', description: 'Bottles, jars, broken glass.', colorCode: '#0d9488', handlingNotes: 'Wrap sharp edges.', isActive: true, createdAt: new Date() },
  { categoryId: 'cat-metal', categoryName: 'Metal Waste', description: 'Cans, scrap iron, copper wire.', colorCode: '#475569', handlingNotes: 'Keep sharp edges safe.', isActive: true, createdAt: new Date() },
  { categoryId: 'cat-general', categoryName: 'General Waste', description: 'Non-recyclable mixed waste.', colorCode: '#64748b', handlingNotes: 'Tie bags securely.', isActive: true, createdAt: new Date() },
];

export function CitizenPortal({
  onGoHome,
  onSwitchToAdmin,
}: {
  onGoHome: () => void;
  onSwitchToAdmin?: () => void;
}) {
  const { profile, notifications, unreadCount, refreshProfile, setActivePortal, logout } = useAuth();
  const { showToast } = useToast();
  const isAdminUser =
    profile?.role === 'admin' ||
    (profile?.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const [activeTab, setActiveTab] = useState('overview');
  const [requests, setRequests] = useState<PickupRequest[]>([]);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Tracking view
  const [selectedRequest, setSelectedRequest] = useState<PickupRequest | null>(null);
  const [history, setHistory] = useState<StatusHistory[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Edit pending request
  const [editingRequest, setEditingRequest] = useState<PickupRequest | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editInstructions, setEditInstructions] = useState('');

  // New Request Form
  const defaultLoc =
    TAMIL_NADU_LOCALITIES.find((l) => l.name === profile?.locality) || TAMIL_NADU_LOCALITIES[0];
  const [categoryId, setCategoryId] = useState('');
  const [quantity, setQuantity] = useState('12');
  const [areaType, setAreaType] = useState<AreaType>(profile?.areaType || defaultLoc.areaType);
  const [locality, setLocality] = useState(profile?.locality || defaultLoc.name);
  const [pickupAddress, setPickupAddress] = useState(profile?.address || '');
  const [lat, setLat] = useState(defaultLoc.lat);
  const [lng, setLng] = useState(defaultLoc.lng);
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Profile form
  const [profName, setProfName] = useState(profile?.fullName || '');
  const [profPhone, setProfPhone] = useState(profile?.phone || '');
  const [profAddress, setProfAddress] = useState(profile?.address || '');
  const [profLocality, setProfLocality] = useState(profile?.locality || 'Adyar');
  const [profAreaType, setProfAreaType] = useState<AreaType>(profile?.areaType || 'Urban');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [reqs, cats] = await Promise.all([
        fetchCitizenPickupRequests(profile.userId),
        fetchWasteCategories(),
      ]);
      setRequests(reqs);
      const activeCats = cats.filter((c) => c.isActive);
      const finalCats = activeCats.length > 0 ? activeCats : FALLBACK_CATS;
      setCategories(finalCats);
      if (!categoryId && finalCats[0]) {
        setCategoryId(finalCats[0].categoryId);
      }
      if (!selectedRequest && reqs[0]) {
        setSelectedRequest(reqs[0]);
      }
    } catch {
      showToast('Failed to load your pickup requests.', 'error');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.userId]);

  useEffect(() => {
    if (!profile) return;
    setProfName(profile.fullName || '');
    setProfPhone(profile.phone || '');
    setProfAddress(profile.address || '');
    setProfLocality(profile.locality || 'Adyar');
    setProfAreaType(profile.areaType || 'Urban');
    if (!pickupAddress && profile.address) setPickupAddress(profile.address);
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.userId, profile?.fullName, profile?.phone, profile?.address, loadData]);

  useEffect(() => {
    if (!selectedRequest || !profile) return;
    setLoadingHistory(true);
    fetchRequestHistory(selectedRequest.requestId, profile.userId, profile.role === 'admin')
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [selectedRequest, profile]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.categoryId === categoryId) || categories[0],
    [categories, categoryId]
  );

  const livePriorityPreview = useMemo(() => {
    const qtyNum = Number(quantity) || 0;
    if (!selectedCategory || qtyNum <= 0) return null;
    return evaluatePriority({
      wasteQuantity: qtyNum,
      categoryName: selectedCategory.categoryName,
      preferredDate,
    });
  }, [quantity, selectedCategory, preferredDate]);

  const handleLocalityChange = (name: string) => {
    setLocality(name);
    const preset = TAMIL_NADU_LOCALITIES.find((l) => l.name === name);
    if (preset) {
      setAreaType(preset.areaType);
      setLat(preset.lat);
      setLng(preset.lng);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !selectedCategory) return;

    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty < FIELD_LIMITS.minQuantityKg || qty > FIELD_LIMITS.maxQuantityKg) {
      showToast(`Quantity must be between ${FIELD_LIMITS.minQuantityKg} and ${FIELD_LIMITS.maxQuantityKg} kg.`, 'error');
      return;
    }
    if (pickupAddress.trim().length < 5) {
      showToast('Please enter a complete pickup address.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPickupRequest({
        user: profile,
        category: selectedCategory,
        wasteQuantity: qty,
        pickupAddress,
        locality,
        areaType,
        latitude: lat,
        longitude: lng,
        preferredDate,
        instructions,
      });
      setRequests((prev) => [created, ...prev]);
      setSelectedRequest(created);
      setInstructions('');
      setQuantity('12');
      showToast(`Request ${created.trackingCode} submitted with ${created.priority} priority.`);
      setActiveTab('track');
    } catch {
      showToast('Could not submit pickup request. Please verify your inputs.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingRequest) return;
    try {
      await updateCitizenRequestDetails(editingRequest.requestId, editInstructions, editDate);
      setRequests((prev) =>
        prev.map((r) =>
          r.requestId === editingRequest.requestId
            ? { ...r, instructions: editInstructions, preferredDate: editDate }
            : r
        )
      );
      setEditingRequest(null);
      showToast('Pickup request updated.');
    } catch {
      showToast('Only submitted requests can be updated.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!profName.trim()) {
      showToast('Full name is required.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile(profile.userId, {
        fullName: profName,
        phone: profPhone,
        address: profAddress,
        locality: profLocality,
        areaType: profAreaType,
      });
      await refreshProfile();
      showToast('Profile saved successfully.');
    } catch {
      showToast('Could not save profile changes.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const matchStatus = statusFilter === 'All' || r.status === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        r.trackingCode.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.locality.toLowerCase().includes(q) ||
        r.pickupAddress.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [requests, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const active = requests.filter((r) =>
      ['Submitted', 'Approved', 'Scheduled', 'Assigned', 'In Progress'].includes(r.status)
    ).length;
    const completed = requests.filter((r) => r.status === 'Completed');
    const totalKg = completed.reduce((s, r) => s + r.wasteQuantity, 0);
    return { total: requests.length, active, completed: completed.length, totalKg };
  }, [requests]);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'request', label: 'Request Pickup', icon: PlusCircle },
    { id: 'history', label: 'My Requests', icon: ClipboardList, badge: requests.length || undefined },
    { id: 'track', label: 'Track Status', icon: MapPin },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined },
    { id: 'profile', label: 'My Profile', icon: UserCircle },
  ];

  return (
    <DashboardShell
      portalLabel="Citizen Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onGoHome={onGoHome}
      onOpenNotifications={() => setActiveTab('notifications')}
      headerActions={
        <button
          onClick={() => setActiveTab('request')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          New Pickup
        </button>
      }
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Welcome, {profile?.fullName}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Schedule segregated waste pickups in {profile?.locality || 'your area'} and monitor real-time collection progress.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('request')}
              className="px-5 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Book Waste Pickup
            </button>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Requests', value: stats.total, icon: ClipboardList, color: 'text-slate-800' },
              { label: 'Active Pickups', value: stats.active, icon: Clock, color: 'text-teal-700' },
              { label: 'Completed Pickups', value: stats.completed, icon: CheckCircle2, color: 'text-emerald-700' },
              { label: 'Waste Collected', value: `${stats.totalKg.toFixed(1)} kg`, icon: Truck, color: 'text-sky-700' },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-500">{k.label}</span>
                    <Icon className={`w-4 h-4 ${k.color}`} />
                  </div>
                  <p className="text-2xl font-bold font-display tabular-nums text-slate-900">
                    {k.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Recent Requests */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Recent Pickup Requests</h3>
              <button
                onClick={() => setActiveTab('history')}
                className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading your requests...</div>
            ) : requests.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-slate-600 mb-4">You have not submitted any waste pickup requests yet.</p>
                <button
                  onClick={() => setActiveTab('request')}
                  className="px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  Submit First Pickup Request
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 text-left border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-medium">Request ID</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Quantity</th>
                      <th className="py-3 px-4 font-medium">Preferred Date</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {requests.slice(0, 5).map((r) => (
                      <tr key={r.requestId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900">{r.trackingCode}</td>
                        <td className="py-3 px-4 text-slate-700">{r.categoryName}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">{r.wasteQuantity.toFixed(1)} kg</td>
                        <td className="py-3 px-4 tabular-nums text-slate-600">{formatShortDate(r.preferredDate)}</td>
                        <td className="py-3 px-4"><StatusBadge status={r.status} /></td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => {
                              setSelectedRequest(r);
                              setActiveTab('track');
                            }}
                            className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                          >
                            Track
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'request' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitRequest}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div>
              <h2 className="text-xl font-bold text-slate-900">Request Waste Pickup</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Provide waste details and confirm your pickup location on the map.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Waste Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.categoryName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Estimated Quantity (kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={FIELD_LIMITS.minQuantityKg}
                  max={FIELD_LIMITS.maxQuantityKg}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Locality
                </label>
                <select
                  value={locality}
                  onChange={(e) => handleLocalityChange(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {TAMIL_NADU_LOCALITIES.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name} ({loc.areaType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Area Type
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['Urban', 'Rural'] as AreaType[]).map((type) => (
                    <button
                      type="button"
                      key={type}
                      onClick={() => setAreaType(type)}
                      className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        areaType === type
                          ? 'bg-white text-emerald-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Full Pickup Address
              </label>
              <textarea
                rows={2}
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                maxLength={FIELD_LIMITS.addressMax}
                placeholder="House/Flat No., Street Name, Landmark, Locality"
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Preferred Pickup Date
                </label>
                <input
                  type="date"
                  min={todayISO()}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Latitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Longitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={lng}
                  onChange={(e) => setLng(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Additional Instructions (optional)
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                maxLength={FIELD_LIMITS.instructionsMax}
                placeholder="E.g., Bags kept near front gate, ring bell on arrival."
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {livePriorityPreview && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-slate-600">
                    Rule-Based Priority Preview
                  </span>
                  <PriorityLabel priority={livePriorityPreview.priority} />
                </div>
                <p className="text-xs text-slate-500">{livePriorityPreview.reason}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting Request...' : 'Submit Pickup Request'}
            </button>
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                Pin Exact Pickup Location
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Click anywhere on the OpenStreetMap view or drag the marker to update coordinates.
              </p>
              <LeafletMap
                mode="picker"
                latitude={lat}
                longitude={lng}
                onChangeLocation={(nextLat, nextLng) => {
                  setLat(nextLat);
                  setLng(nextLng);
                }}
                heightClass="h-[360px]"
              />
            </div>
            {selectedCategory && (
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: selectedCategory.colorCode }}
                  />
                  <h4 className="text-sm font-semibold text-slate-900">
                    {selectedCategory.categoryName} Handling Note
                  </h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {selectedCategory.handlingNotes || selectedCategory.description}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by tracking ID, category, locality..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All Statuses</option>
              {['Submitted', 'Approved', 'Scheduled', 'Assigned', 'In Progress', 'Completed', 'Rejected', 'Unsuccessful'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredRequests.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No pickup requests match your filter.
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
                      <th className="py-3 px-4 font-medium">Schedule</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRequests.map((r) => (
                      <tr key={r.requestId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs font-semibold text-slate-900">{r.trackingCode}</div>
                          <PriorityLabel priority={r.priority} />
                        </td>
                        <td className="py-3 px-4 text-slate-700">{r.categoryName}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">{r.wasteQuantity.toFixed(1)} kg</td>
                        <td className="py-3 px-4 text-slate-600">
                          <div>{r.locality}</div>
                          <div className="text-xs text-slate-400">{r.areaType}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                          {r.scheduledDate ? (
                            <>
                              <div className="font-medium text-slate-800">{formatShortDate(r.scheduledDate)}</div>
                              <div className="text-slate-500">{r.timeSlot}</div>
                              {(() => {
                                const rem = formatTimeRemaining(r.scheduledDate, r.timeSlot, r.status);
                                return (
                                  <div className={`mt-0.5 font-medium ${rem.isOverdue ? 'text-red-700' : rem.isUrgent ? 'text-amber-700' : 'text-teal-700'}`}>
                                    {rem.label}
                                  </div>
                                );
                              })()}
                            </>
                          ) : (
                            <>
                              <div>Pref: {formatShortDate(r.preferredDate)}</div>
                              <div className="text-slate-400 mt-0.5">Awaiting admin allocation</div>
                            </>
                          )}
                        </td>
                        <td className="py-3 px-4"><StatusBadge status={r.status} /></td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          {r.status === 'Submitted' && (
                            <button
                              onClick={() => {
                                setEditingRequest(r);
                                setEditDate(r.preferredDate);
                                setEditInstructions(r.instructions);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-emerald-800 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedRequest(r);
                              setActiveTab('track');
                            }}
                            className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                          >
                            Track
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {editingRequest && (
            <div className="fixed inset-0 z-[1000] bg-slate-900/50 flex items-center justify-center p-4">
              <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
                <h3 className="text-lg font-bold text-slate-900">
                  Edit Request {editingRequest.trackingCode}
                </h3>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Date</label>
                  <input
                    type="date"
                    min={todayISO()}
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Instructions</label>
                  <textarea
                    rows={3}
                    value={editInstructions}
                    onChange={(e) => setEditInstructions(e.target.value)}
                    maxLength={FIELD_LIMITS.instructionsMax}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setEditingRequest(null)}
                    className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'track' && (
        <div className="space-y-6">
          {requests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-sm text-slate-600 mb-4">No requests available to track yet.</p>
              <button
                onClick={() => setActiveTab('request')}
                className="px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                Request a Pickup
              </button>
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Select Pickup Request to Track
                  </label>
                  <select
                    value={selectedRequest?.requestId || ''}
                    onChange={(e) => {
                      const found = requests.find((r) => r.requestId === e.target.value);
                      if (found) setSelectedRequest(found);
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white min-w-[260px]"
                  >
                    {requests.map((r) => (
                      <option key={r.requestId} value={r.requestId}>
                        {r.trackingCode} — {r.categoryName} ({r.status})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedRequest && (
                  <div className="flex items-center gap-3">
                    <PriorityLabel priority={selectedRequest.priority} />
                    <StatusBadge status={selectedRequest.status} />
                  </div>
                )}
              </div>

              {selectedRequest && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm border-b border-slate-100 pb-5">
                    <div>
                      <p className="text-xs text-slate-500">Waste & Quantity</p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedRequest.categoryName} · {selectedRequest.wasteQuantity} kg
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Schedule, Worker &amp; Time Remaining</p>
                      <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedRequest.scheduledDate
                          ? `${formatShortDate(selectedRequest.scheduledDate)} (${selectedRequest.timeSlot})`
                          : `Preferred: ${formatShortDate(selectedRequest.preferredDate)}`}
                      </p>
                      {(() => {
                        const rem = formatTimeRemaining(
                          selectedRequest.scheduledDate,
                          selectedRequest.timeSlot,
                          selectedRequest.status
                        );
                        return (
                          <p className={`text-xs font-medium mt-0.5 ${rem.isOverdue ? 'text-red-700' : rem.isUrgent ? 'text-amber-700' : 'text-teal-700'}`}>
                            {selectedRequest.scheduledDate ? `Remaining: ${rem.label}` : 'Awaiting admin analysis & slot allocation'}
                          </p>
                        );
                      })()}
                      {selectedRequest.assignedWorkerName && (
                        <p className="text-xs text-emerald-700 mt-0.5">
                          Worker: {selectedRequest.assignedWorkerName}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Pickup Address</p>
                      <p className="font-medium text-slate-900 mt-0.5">
                        {selectedRequest.pickupAddress}
                      </p>
                    </div>
                  </div>

                  {selectedRequest.status === 'Submitted' && (
                    <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-sky-950">
                          Next Step: Administrator Review &amp; Time Allocation
                        </p>
                        <p className="text-xs text-sky-900/80">
                          This request is awaiting approval from the administrator. Once approved, your allocated date, time slot, assigned worker, and remaining time countdown will appear here.
                        </p>
                        {!isAdminUser && (
                          <p className="text-xs text-sky-900 font-medium pt-0.5">
                            Currently signed in as <span className="font-mono">{profile?.email}</span> (Citizen). Only an administrator account ({ADMIN_EMAIL}) can approve requests and allocate time slots.
                          </p>
                        )}
                      </div>
                      {isAdminUser ? (
                        <button
                          onClick={() => setActivePortal('admin')}
                          className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                        >
                          Open Admin Portal to Approve
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            if (onSwitchToAdmin) {
                              onSwitchToAdmin();
                            } else {
                              logout();
                            }
                          }}
                          className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                        >
                          Switch to Admin Account
                        </button>
                      )}
                    </div>
                  )}

                  {loadingHistory ? (
                    <p className="text-sm text-slate-500 py-4">Loading timeline...</p>
                  ) : (
                    <TrackingTimeline request={selectedRequest} history={history} />
                  )}

                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">Pickup Location Map</h4>
                    <LeafletMap
                      mode="markers"
                      requests={[selectedRequest]}
                      heightClass="h-[260px]"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <NotificationsView notifications={notifications} />
      )}

      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-xl font-bold text-slate-900">My Profile</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Keep your default pickup address and contact number up to date.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                maxLength={FIELD_LIMITS.fullNameMax}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="w-full px-3 py-2.5 text-sm border border-slate-200 bg-slate-50 text-slate-500 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone Number</label>
              <input
                type="tel"
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                maxLength={FIELD_LIMITS.phoneMax}
                placeholder="98400 00000"
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Default Locality</label>
              <select
                value={profLocality}
                onChange={(e) => {
                  setProfLocality(e.target.value);
                  const found = TAMIL_NADU_LOCALITIES.find((l) => l.name === e.target.value);
                  if (found) setProfAreaType(found.areaType);
                }}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TAMIL_NADU_LOCALITIES.map((l) => (
                  <option key={l.name} value={l.name}>{l.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Area Type</label>
              <select
                value={profAreaType}
                onChange={(e) => setProfAreaType(e.target.value as AreaType)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Urban">Urban</option>
                <option value="Rural">Rural</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Account Role</label>
              <input
                type="text"
                value={profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : 'Citizen'}
                disabled
                className="w-full px-3 py-2.5 text-sm border border-slate-200 bg-slate-50 text-slate-500 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Default Address</label>
            <textarea
              rows={2}
              value={profAddress}
              onChange={(e) => setProfAddress(e.target.value)}
              maxLength={FIELD_LIMITS.addressMax}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}
    </DashboardShell>
  );
}
