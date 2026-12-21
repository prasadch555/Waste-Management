import { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Recycle,
  ShieldCheck,
  Truck,
  Leaf,
  PackageCheck,
  Menu,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL, PublicStats, UserRole, WasteCategory } from '../types/models';
import { useAuth } from '../context/AuthContext';

export type PublicPage = 'home' | 'about' | 'auth';

const HERO_IMG = '/src/assets/images/hero_waste_collection_1797863019303.jpg';
const BINS_IMG = '/src/assets/images/category_recycling_bins_1797863021324.jpg';
const COMMUNITY_IMG = '/src/assets/images/rural_urban_community_1797863026042.jpg';
const WORKER_IMG = '/src/assets/images/worker_field_collection_1797863022388.jpg';
const COMPOST_IMG = '/src/assets/images/compost_organic_soil_1797863022092.jpg';

const DEFAULT_CATEGORIES: Array<{
  name: string;
  description: string;
  color: string;
  tip: string;
}> = [
  {
    name: 'Plastic Waste',
    description: 'Bottles, containers, packaging films, and rigid HDPE/PET plastics.',
    color: '#0284c7',
    tip: 'Rinse food residue and keep dry.',
  },
  {
    name: 'Paper Waste',
    description: 'Newspapers, cardboard cartons, office sheets, and kraft packaging.',
    color: '#d97706',
    tip: 'Flatten cartons and bundle neatly.',
  },
  {
    name: 'Organic Waste',
    description: 'Vegetable scraps, fruit peels, garden trimmings, and food waste.',
    color: '#16a34a',
    tip: 'Keep separate for composting.',
  },
  {
    name: 'Electronic Waste',
    description: 'Old phones, chargers, batteries, small appliances, and cables.',
    color: '#7c3aed',
    tip: 'Store intact inside a dry box.',
  },
  {
    name: 'Glass Waste',
    description: 'Beverage bottles, jars, window panes, and ceramic containers.',
    color: '#0d9488',
    tip: 'Wrap broken pieces securely.',
  },
  {
    name: 'Metal Waste',
    description: 'Aluminum cans, tin containers, scrap iron, copper wire, and brass.',
    color: '#475569',
    tip: 'Separate sharp scrap edges.',
  },
  {
    name: 'General Waste',
    description: 'Non-recyclable mixed household sweepings and residual wrappers.',
    color: '#64748b',
    tip: 'Tie bags firmly before pickup.',
  },
];

interface PublicPagesProps {
  page: PublicPage;
  desiredPortal?: UserRole | null;
  onNavigate: (page: PublicPage) => void;
  onEnterPortal: (portal?: UserRole) => void;
  stats: PublicStats | null;
  categories: WasteCategory[];
}

export function PublicPages({
  page,
  desiredPortal,
  onNavigate,
  onEnterPortal,
  stats,
  categories,
}: PublicPagesProps) {
  const { firebaseUser, profile, signInWithGoogle, logout, loading, authError, clearAuthError } = useAuth();
  const [mobileMenu, setMobileMenu] = useState(false);

  const handleBookPickup = () => {
    clearAuthError();
    onEnterPortal('citizen');
  };

  const displayCategories =
    categories.length > 0
      ? categories
          .filter((c) => c.isActive)
          .map((c) => ({
            name: c.categoryName,
            description: c.description,
            color: c.colorCode,
            tip: c.handlingNotes || 'Keep segregated for collection.',
          }))
      : DEFAULT_CATEGORIES;

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => onNavigate('home')}
            className="text-xl font-bold font-display tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            EcoTrack
          </button>

          {/* Zone 2: 4 clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              onClick={() => onNavigate('home')}
              className={`hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                page === 'home' ? 'text-emerald-800' : ''
              }`}
            >
              Home
            </button>
            <a
              href="#how-it-works"
              onClick={() => page !== 'home' && onNavigate('home')}
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#categories"
              onClick={() => page !== 'home' && onNavigate('home')}
              className="hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              Categories
            </a>
            <button
              onClick={() => onNavigate('about')}
              className={`hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                page === 'about' ? 'text-emerald-800' : ''
              }`}
            >
              About
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleBookPickup}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {firebaseUser ? 'Open Dashboard' : 'Sign In'}
            </button>
            <button
              onClick={() => setMobileMenu((v) => !v)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="md:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-2">
            <button
              onClick={() => {
                onNavigate('home');
                setMobileMenu(false);
              }}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Home
            </button>
            <a
              href="#how-it-works"
              onClick={() => {
                onNavigate('home');
                setMobileMenu(false);
              }}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              How It Works
            </a>
            <a
              href="#categories"
              onClick={() => {
                onNavigate('home');
                setMobileMenu(false);
              }}
              className="block py-2 text-sm font-medium text-slate-700"
            >
              Categories
            </a>
            <button
              onClick={() => {
                onNavigate('about');
                setMobileMenu(false);
              }}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              About
            </button>
          </div>
        )}
      </header>

      {/* Main content */}
      {page === 'home' && (
        <main className="flex-1">
          {/* Hero Section — Balanced 2-Column Split */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-teal-700 mb-3">
                  Urban and rural municipal waste scheduling · Tamil Nadu
                </p>
                <h1 className="text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.1] [text-wrap:balance] mb-5">
                  Smart Waste Collection Scheduling and Monitoring System
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                  Request segregated doorstep pickups online, pin exact collection coordinates on OpenStreetMap, schedule crews with conflict-free time slots, and track every kilogram through completion.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    onClick={handleBookPickup}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Book a Pickup
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onNavigate('about')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-slate-700 bg-slate-100 text-sm font-medium rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    How Scheduling Works
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-emerald-50 to-teal-50 h-full min-h-[280px]">
                  <img
                    src={HERO_IMG}
                    alt="Electric municipal waste collection vehicle on a clean green residential street"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Collection Metrics Strip */}
            <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-slate-50 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
              <div className="p-5 sm:p-6">
                <p className="text-xs font-medium text-slate-500">Registered Citizens</p>
                <p className="text-2xl sm:text-3xl font-bold font-display text-slate-900 tabular-nums mt-1">
                  {stats ? stats.totalCitizens : 0}
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-xs font-medium text-slate-500">Collection Requests</p>
                <p className="text-2xl sm:text-3xl font-bold font-display text-slate-900 tabular-nums mt-1">
                  {stats ? stats.totalRequests : 0}
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-xs font-medium text-slate-500">Total Collected Waste</p>
                <p className="text-2xl sm:text-3xl font-bold font-display text-emerald-800 tabular-nums mt-1">
                  {stats ? `${stats.totalCollectedKg.toFixed(1)} kg` : '0 kg'}
                </p>
              </div>
              <div className="p-5 sm:p-6">
                <p className="text-xs font-medium text-slate-500">Active Collection Workers</p>
                <p className="text-2xl sm:text-3xl font-bold font-display text-teal-800 tabular-nums mt-1">
                  {stats ? stats.activeWorkers : 0}
                </p>
              </div>
            </div>
          </section>

          {/* How It Works Section */}
          <section id="how-it-works" className="bg-slate-50 border-y border-slate-200 py-16 lg:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl mb-12">
                <p className="text-sm font-medium text-teal-700 mb-2">End-to-End Workflow</p>
                <h2 className="text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
                  Four steps from pickup request to verified completion
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  {
                    num: '01',
                    title: 'Submit Pickup Request',
                    desc: 'Citizens select waste category, enter weight in kg, choose urban or rural area, and pin their location on OpenStreetMap.',
                    icon: MapPin,
                  },
                  {
                    num: '02',
                    title: 'Rule-Based Scheduling',
                    desc: 'Administrators review requests, apply transparent priority scores (High, Medium, Low), and group nearby pickups by locality.',
                    icon: CalendarClock,
                  },
                  {
                    num: '03',
                    title: 'Conflict-Free Dispatch',
                    desc: 'Workers are assigned to non-overlapping time slots with instant availability checks and full street navigation details.',
                    icon: Truck,
                  },
                  {
                    num: '04',
                    title: 'Live Tracking & Reports',
                    desc: 'Citizens track all six status stages with real-time notifications while admins export CSV reports and review area charts.',
                    icon: CheckCircle2,
                  },
                ].map((step) => {
                  const Icon = step.icon;
                  return (
                    <div
                      key={step.num}
                      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-sm font-mono tabular-nums text-slate-400">
                          {step.num}
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900">{step.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Waste Categories Section */}
          <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
              <div className="lg:col-span-6">
                <p className="text-sm font-medium text-teal-700 mb-2">Source Segregation</p>
                <h2 className="text-3xl font-bold text-slate-900 tracking-tight [text-wrap:balance] mb-4">
                  Seven supported waste streams for cleaner neighborhoods
                </h2>
                <p className="text-slate-600 leading-relaxed max-w-lg">
                  Proper segregation at home helps collection crews route organic matter to composting, keep dry recyclables clean, and isolate hazardous electronic waste safely.
                </p>
              </div>
              <div className="lg:col-span-6 grid grid-cols-2 gap-4">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={BINS_IMG}
                    alt="Color-coded residential recycling sorting bins"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={COMPOST_IMG}
                    alt="Rich dark organic compost soil supporting green seedlings"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {displayCategories.map((cat) => (
                <div
                  key={cat.name}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-base font-semibold text-slate-900">{cat.name}</h3>
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{cat.description}</p>
                  </div>
                  <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                    {cat.tip}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Urban & Rural Environmental Awareness Section */}
          <section className="bg-emerald-950 text-white py-16 lg:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-center">
                  <p className="text-sm font-medium text-emerald-300 mb-3">
                    Serving Urban Wards & Rural Panchayats
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight [text-wrap:balance] mb-5">
                    Transparent accountability across every locality
                  </h2>
                  <p className="text-emerald-100/90 leading-relaxed max-w-xl mb-8">
                    By grouping nearby pickup addresses in Chennai, Tambaram, Chengalpattu, Kanchipuram, and surrounding rural blocks, collection teams reduce unnecessary trips while giving citizens dependable time slots.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-xl">
                    <div className="border-t border-emerald-800 pt-4">
                      <div className="flex items-center gap-2 text-emerald-200 font-semibold text-sm mb-1">
                        <Leaf className="w-4 h-4" />
                        Organic Composting
                      </div>
                      <p className="text-xs text-emerald-100/75 leading-relaxed">
                        Segregated wet waste is prioritized so perishable loads are lifted within 24 hours.
                      </p>
                    </div>
                    <div className="border-t border-emerald-800 pt-4">
                      <div className="flex items-center gap-2 text-emerald-200 font-semibold text-sm mb-1">
                        <PackageCheck className="w-4 h-4" />
                        Safe E-Waste Handling
                      </div>
                      <p className="text-xs text-emerald-100/75 leading-relaxed">
                        Batteries and electronics receive elevated scheduling priority for compliant recovery.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-5 grid grid-rows-2 gap-4">
                  <div className="rounded-xl overflow-hidden border border-emerald-800 bg-emerald-900 min-h-[160px]">
                    <img
                      src={COMMUNITY_IMG}
                      alt="Clean sunlit South Indian town street with community recycling drop-off shelter"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="rounded-xl overflow-hidden border border-emerald-800 bg-emerald-900 min-h-[160px]">
                    <img
                      src={WORKER_IMG}
                      alt="Municipal collection worker sorting clean recyclable crates by electric van"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {page === 'about' && (
        <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-18 w-full">
          <p className="text-sm font-medium text-teal-700 mb-2">About the Project</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-6">
            Designed for transparent civic waste coordination
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-3xl mb-10">
            The Smart Waste Collection Scheduling and Monitoring System connects citizens, municipal administrators, and field collection workers in a single cloud-backed platform. It replaces ad-hoc phone calls and paper registers with structured pickup tracking, deterministic rule-based priority scheduling, conflict-free worker slot assignment, and downloadable CSV reporting.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <button
              type="button"
              onClick={() => onEnterPortal('citizen')}
              className="text-left border border-slate-200 rounded-xl p-6 bg-slate-50 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <Recycle className="w-6 h-6 text-emerald-700 mb-3" />
                <h2 className="text-lg font-semibold text-slate-900 mb-2">Citizen Portal</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Submit segregated waste requests with interactive OpenStreetMap pin selection, preview rule-based priority, edit instructions while pending, and follow a six-stage tracking timeline.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                Open Citizen Portal
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onEnterPortal('admin')}
              className="text-left border border-slate-200 rounded-xl p-6 bg-slate-50 hover:border-teal-400 hover:bg-teal-50/40 transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <ShieldCheck className="w-6 h-6 text-teal-700 mb-3" />
                <h2 className="text-lg font-semibold text-slate-900 mb-2">Admin Operations</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Analyze citizen requests, allocate date and time slots with remaining capacity tracking, prevent double-booked workers, review live Chart.js analytics, and export CSV reports.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
                Open Admin Portal
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => onEnterPortal('worker')}
              className="text-left border border-slate-200 rounded-xl p-6 bg-slate-50 hover:border-sky-400 hover:bg-sky-50/40 transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <Truck className="w-6 h-6 text-sky-700 mb-3" />
                <h2 className="text-lg font-semibold text-slate-900 mb-2">Worker Field App</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Review assigned pickups by time slot, inspect exact map locations and instructions, start routes, mark collections completed, or report unsuccessful attempts with reasons.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700">
                Open Worker Portal
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white">
            <h2 className="text-xl font-bold text-slate-900 mb-4">
              Rule-Based Scheduling Logic
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Instead of opaque black-box scoring, every pickup receives an explainable priority score out of 12 points based on four clear operational rules:
            </p>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="font-medium text-slate-900">1. Waste Quantity</span>
                <span className="text-slate-600 tabular-nums">≥ 35 kg: +4 pts · 15–34.9 kg: +2 pts · &lt; 15 kg: +1 pt</span>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="font-medium text-slate-900">2. Category Urgency</span>
                <span className="text-slate-600 tabular-nums">E-waste / Organic: +3 pts · Glass / Metal: +2 pts · Other: +1 pt</span>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="font-medium text-slate-900">3. Preferred Date Proximity</span>
                <span className="text-slate-600 tabular-nums">≤ 1 day: +3 pts · 2–3 days: +2 pts · &gt; 3 days: +1 pt</span>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                <span className="font-medium text-slate-900">4. Queue Waiting Age</span>
                <span className="text-slate-600 tabular-nums">≥ 3 days waiting: +2 pts · 1–2 days: +1 pt</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-4">
              Priority thresholds: High (9–12 points), Medium (6–8 points), Low (≤ 5 points). Administrators may override any suggested priority or schedule.
            </p>
          </div>
        </main>
      )}

      {page === 'auth' && (
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-slate-50">
          <div className="max-w-4xl w-full bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
              <p className="text-sm font-medium text-teal-700 mb-2">
                {desiredPortal === 'admin'
                  ? 'Administrator Sign-In'
                  : desiredPortal === 'worker'
                  ? 'Collection Worker Sign-In'
                  : 'Citizen Pickup Portal'}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3">
                Sign in to open {desiredPortal ? `the ${desiredPortal.charAt(0).toUpperCase() + desiredPortal.slice(1)} Portal` : 'your account'}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mb-7">
                Continue with your Google account to submit pickup requests, track admin time &amp; date allocations, or manage collection schedules.
              </p>

              {authError && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {authError}
                </div>
              )}

              {desiredPortal === 'admin' &&
                firebaseUser &&
                profile?.role !== 'admin' &&
                (firebaseUser.email || '').toLowerCase() !== ADMIN_EMAIL.toLowerCase() && (
                  <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-2">
                    <p>
                      You are currently signed in as{' '}
                      <span className="font-mono font-semibold">{firebaseUser.email}</span> (Citizen).
                      Please continue with the administrator Google account ({ADMIN_EMAIL}) to approve
                      requests and allocate pickup times.
                    </p>
                    <button
                      type="button"
                      onClick={() => logout()}
                      className="text-xs font-semibold text-amber-950 underline hover:text-amber-800 cursor-pointer"
                    >
                      Sign out of current account
                    </button>
                  </div>
                )}

              <button
                onClick={async () => {
                  try {
                    const user = await signInWithGoogle();
                    if (user && !desiredPortal) {
                      onEnterPortal();
                    }
                  } catch {
                    // error is displayed in authError banner above
                  }
                }}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#fff" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
                </svg>
                {loading ? 'Signing in...' : 'Continue with Google'}
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-xs text-slate-500">
                <p>New accounts are registered automatically as Citizens and can submit pickup requests right away.</p>
                <p>Administrators can link registered emails to Collection Worker roles and load sample Tamil Nadu demonstration records from the Admin dashboard.</p>
              </div>
            </div>

            <div className="hidden md:block md:col-span-6 bg-emerald-950 relative overflow-hidden">
              <img
                src={COMMUNITY_IMG}
                alt="Clean green community street in Tamil Nadu"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/30 to-transparent flex flex-col justify-end p-8 text-white">
                <p className="text-lg font-semibold leading-snug mb-2">
                  Cleaner urban wards and rural panchayats through scheduled pickups.
                </p>
                <p className="text-xs text-emerald-100/80">
                  Real-time request tracking · OpenStreetMap pin selection · CSV analytics
                </p>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Recycle className="w-4 h-4 text-emerald-700" />
            <span>EcoTrack · Smart Waste Collection Scheduling and Monitoring System</span>
          </div>
          <div className="flex items-center gap-6">
            <button onClick={() => onNavigate('home')} className="hover:text-slate-900 cursor-pointer">
              Home
            </button>
            <button onClick={() => onNavigate('about')} className="hover:text-slate-900 cursor-pointer">
              About
            </button>
            <button onClick={handleBookPickup} className="hover:text-slate-900 cursor-pointer">
              Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
