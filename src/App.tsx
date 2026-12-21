import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicPages, PublicPage } from './components/PublicPages';
import { CitizenPortal } from './components/CitizenPortal';
import { AdminPortal } from './components/AdminPortal';
import { WorkerPortal } from './components/WorkerPortal';
import { fetchPublicStats, fetchWasteCategories } from './lib/dbService';
import { ADMIN_EMAIL, PublicStats, UserRole, WasteCategory } from './types/models';
import { RotateCcw } from 'lucide-react';

function AppContent() {
  const {
    firebaseUser,
    profile,
    authReady,
    profileLoading,
    profileError,
    activePortal,
    setActivePortal,
    refreshProfile,
    logout,
  } = useAuth();
  const [view, setView] = useState<'public' | 'portal'>('public');
  const [publicPage, setPublicPage] = useState<PublicPage>('home');
  const [desiredPortal, setDesiredPortal] = useState<UserRole | null>(null);
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [categories, setCategories] = useState<WasteCategory[]>([]);

  useEffect(() => {
    fetchPublicStats().then(setPublicStats).catch(() => {});
    fetchWasteCategories().then(setCategories).catch(() => {});
  }, [view]);

  // Honor explicit portal selection after sign-in finishes
  useEffect(() => {
    if (desiredPortal && firebaseUser && profile && !profileLoading) {
      const isAdminUser =
        profile.role === 'admin' ||
        (firebaseUser.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

      if (desiredPortal === 'admin' && !isAdminUser) {
        // Stay on the Admin Sign-In screen so the user can switch to an admin account
        return;
      }

      if (isAdminUser) {
        setActivePortal(desiredPortal);
      } else if (desiredPortal === 'citizen') {
        setActivePortal('citizen');
      } else if (desiredPortal === 'worker' && profile.role === 'worker') {
        setActivePortal('worker');
      } else {
        setActivePortal(profile.role);
      }
      setDesiredPortal(null);
      setView('portal');
    }
  }, [desiredPortal, firebaseUser, profile, profileLoading, setActivePortal]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500">Loading Smart Waste Collection System...</p>
        </div>
      </div>
    );
  }

  if (view === 'portal' && firebaseUser) {
    if (profileLoading && !profile) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="w-8 h-8 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-600">Opening your portal...</p>
          </div>
        </div>
      );
    }

    const banner = profileError ? (
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900">
        <span>{profileError}</span>
        <button
          onClick={() => refreshProfile()}
          className="inline-flex items-center gap-1 px-2.5 py-1 font-medium bg-white border border-amber-300 rounded hover:bg-amber-100 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          Retry
        </button>
      </div>
    ) : null;

    const goHome = () => {
      setPublicPage('home');
      setView('public');
    };

    return (
      <>
        {banner}
        {activePortal === 'admin' ? (
          <AdminPortal onGoHome={goHome} />
        ) : activePortal === 'worker' ? (
          <WorkerPortal onGoHome={goHome} />
        ) : (
          <CitizenPortal
            onGoHome={goHome}
            onSwitchToAdmin={async () => {
              await logout();
              setDesiredPortal('admin');
              setPublicPage('auth');
              setView('public');
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
            }}
          />
        )}
      </>
    );
  }

  return (
    <PublicPages
      page={publicPage}
      desiredPortal={desiredPortal}
      onNavigate={(p) => {
        setPublicPage(p);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      onEnterPortal={(portal) => {
        if (portal) {
          if (firebaseUser) {
            const isAdminEmail =
              profile?.role === 'admin' ||
              (firebaseUser.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
            if (portal === 'admin' && !isAdminEmail) {
              setDesiredPortal('admin');
              setPublicPage('auth');
              setView('public');
              return;
            }
            if (isAdminEmail) {
              setActivePortal(portal);
            } else if (portal === profile?.role || portal === 'citizen') {
              setActivePortal(portal);
            } else {
              setActivePortal(profile?.role || 'citizen');
            }
            setView('portal');
          } else {
            setDesiredPortal(portal);
            setPublicPage('auth');
          }
        } else {
          if (firebaseUser) {
            setView('portal');
          } else {
            setPublicPage('auth');
          }
        }
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }}
      stats={publicStats}
      categories={categories}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
