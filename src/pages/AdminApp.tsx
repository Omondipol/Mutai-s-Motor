import React, { useCallback, useEffect, useState } from 'react';
import type { AdminDashboardData } from '../server/admin-handlers';
import {
  fetchAdminAuthStatus,
  fetchAdminDashboard,
  logoutAdmin,
  type AdminAuthStatus,
} from '../lib/admin-api';
import { useLiveCars } from '../lib/live-cars';
import { useRouter } from '../lib/router';
import { AdminAuthScreen } from '../components/admin/AdminAuthScreen';
import { AdminCarEditorView } from '../components/admin/AdminCarEditorView';
import { AdminCarsView } from '../components/admin/AdminCarsView';
import { AdminDashboardView } from '../components/admin/AdminDashboardView';
import { AdminHelpView } from '../components/admin/AdminHelpView';
import { AdminInboxView } from '../components/admin/AdminInboxView';
import { AdminLayout, useAdminNoIndexMeta } from '../components/admin/AdminLayout';
import { AdminStaffView } from '../components/admin/AdminStaffView';

function AdminCheckingScreen() {
  useAdminNoIndexMeta('Mutai Motors Admin');
  return (
    <div className="min-h-screen bg-midnight text-bone flex items-center justify-center p-6">
      <div className="text-center space-y-3">
        <div className="inline-flex flex-col items-center">
          <span className="font-heading font-semibold text-xl text-white">Mutai Motors</span>
          <span className="mt-1.5 block h-[2px] w-12 bg-brass" aria-hidden="true" />
        </div>
        <p className="text-sm text-steel">Checking your session...</p>
      </div>
    </div>
  );
}

export function AdminApp() {
  const { pathname, navigate } = useRouter();
  const { refreshCars: refreshPublicCars } = useLiveCars();
  const normalized = pathname.replace(/\/+$/, '') || '/admin';

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const triggerCloudflareAccessPopup = useCallback(() => {
    if (typeof window === 'undefined') return;
    const guardKey = 'mm_cf_redirect_once';
    if (window.sessionStorage.getItem(guardKey)) return;
    window.sessionStorage.setItem(guardKey, '1');
    const redirectTarget = `${window.location.pathname}${window.location.search}`;
    window.location.assign(
      `/cdn-cgi/access/login?redirect_url=${encodeURIComponent(redirectTarget)}`,
    );
  }, []);

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true);
    const res = await fetchAdminAuthStatus();
    if (res.cloudflareRedirectRequired) {
      triggerCloudflareAccessPopup();
      setCheckingAuth(false);
      setAuthStatus({ authenticated: false, user: null, needsInitialOwnerSetup: false });
      return;
    }
    setCheckingAuth(false);
    if (res.ok && res.data) {
      if (res.data.authenticated && typeof window !== 'undefined') {
        window.sessionStorage.removeItem('mm_cf_redirect_once');
      }
      setAuthStatus(res.data);
    } else {
      setAuthStatus({ authenticated: false, user: null, needsInitialOwnerSetup: false });
    }
  }, [triggerCloudflareAccessPopup]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    const res = await fetchAdminDashboard();
    setDashboardLoading(false);

    if (res.cloudflareRedirectRequired) {
      triggerCloudflareAccessPopup();
      return;
    }

    if (res.status === 401) {
      setAuthStatus({ authenticated: false, user: null, needsInitialOwnerSetup: false });
      return;
    }

    if (!res.ok || !res.data) {
      setDashboardError(res.error ?? 'Could not load dashboard counts.');
      return;
    }

    setDashboardData(res.data.data);
  }, [triggerCloudflareAccessPopup]);

  useEffect(() => {
    if (authStatus?.authenticated) {
      void loadDashboard();
    }
  }, [authStatus?.authenticated, loadDashboard]);

  const handleLogout = async () => {
    const cfLogoutUrl =
      authStatus?.authMethod === 'cloudflare_access' ? authStatus.cloudflareAccess?.logoutUrl : null;
    setLoggingOut(true);
    await logoutAdmin();
    setLoggingOut(false);
    setDashboardData(null);
    setAuthStatus((prev) => ({
      ...prev,
      authenticated: false,
      user: null,
      authMethod: null,
      needsInitialOwnerSetup: false,
    }));
    if (cfLogoutUrl && /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com\/cdn-cgi\/access\/logout$/.test(cfLogoutUrl)) {
      window.location.assign(cfLogoutUrl);
      return;
    }
    navigate('/admin');
  };

  const handleStockChanged = () => {
    void refreshPublicCars();
    void loadDashboard();
  };

  if (checkingAuth) {
    return <AdminCheckingScreen />;
  }

  // Gate every single /admin route behind Cloudflare Zero Trust Access
  if (!authStatus?.authenticated || !authStatus.user) {
    return (
      <AdminAuthScreen
        cloudflareAccess={authStatus?.cloudflareAccess}
        onRetryCheck={() => void checkAuth()}
      />
    );
  }

  const user = authStatus.user;
  const inboxBadgeCount =
    (dashboardData?.counts.newEnquiries ?? 0) +
    (dashboardData?.counts.upcomingTestDrives ?? 0) +
    (dashboardData?.counts.newTradeIns ?? 0);

  let pageTitle = 'Dashboard';
  let content: React.ReactNode = null;

  const editMatch = /^\/admin\/cars\/(\d+)\/edit$/.exec(normalized);

  if (normalized === '/admin') {
    pageTitle = 'Dashboard';
    content = (
      <AdminDashboardView
        user={user}
        data={dashboardData}
        loading={dashboardLoading}
        error={dashboardError}
        onRetry={() => void loadDashboard()}
      />
    );
  } else if (normalized === '/admin/cars') {
    pageTitle = 'Cars';
    content = <AdminCarsView onStockChanged={handleStockChanged} />;
  } else if (normalized === '/admin/cars/new') {
    pageTitle = 'Add a new car';
    content = <AdminCarEditorView carId={null} onSaved={handleStockChanged} />;
  } else if (editMatch) {
    const id = Number(editMatch[1]);
    pageTitle = 'Edit car';
    content = <AdminCarEditorView carId={id} onSaved={handleStockChanged} />;
  } else if (normalized === '/admin/enquiries') {
    pageTitle = 'Enquiries inbox';
    content = <AdminInboxView onInboxChanged={() => void loadDashboard()} />;
  } else if (normalized === '/admin/staff') {
    pageTitle = 'Team accounts';
    content = <AdminStaffView currentUser={user} />;
  } else if (normalized === '/admin/help') {
    pageTitle = 'Help';
    content = <AdminHelpView />;
  } else {
    pageTitle = 'Dashboard';
    content = (
      <AdminDashboardView
        user={user}
        data={dashboardData}
        loading={dashboardLoading}
        error={dashboardError}
        onRetry={() => void loadDashboard()}
      />
    );
  }

  return (
    <AdminLayout
      user={user}
      inboxBadgeCount={inboxBadgeCount}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      pageTitle={pageTitle}
    >
      {content}
    </AdminLayout>
  );
}
