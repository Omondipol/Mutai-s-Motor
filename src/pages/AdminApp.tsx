import React, { useCallback, useEffect, useState } from 'react';
import type { AdminDashboardData } from '../server/admin-handlers';
import {
  fetchAdminAuthStatus,
  fetchAdminDashboard,
  type AdminAuthStatus,
} from '../lib/admin-api';
import { useLiveCars } from '../lib/live-cars';
import { useSiteSettings } from '../lib/live-site-settings';
import { useRouter } from '../lib/router';
import { AdminCarEditorView } from '../components/admin/AdminCarEditorView';
import { AdminCarsView } from '../components/admin/AdminCarsView';
import { AdminDashboardView } from '../components/admin/AdminDashboardView';
import { AdminHelpView } from '../components/admin/AdminHelpView';
import { AdminInboxView } from '../components/admin/AdminInboxView';
import { AdminLayout, useAdminNoIndexMeta } from '../components/admin/AdminLayout';
import { AdminSettingsView } from '../components/admin/AdminSettingsView';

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
  const { pathname } = useRouter();
  const { refreshCars: refreshPublicCars } = useLiveCars();
  const { refreshSettings } = useSiteSettings();
  const normalized = pathname.replace(/\/+$/, '') || '/admin';

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true);
    const res = await fetchAdminAuthStatus();
    setCheckingAuth(false);
    if (res.ok && res.data?.authenticated && res.data.user) {
      setAuthStatus(res.data);
      return;
    }

    if (typeof window !== 'undefined') {
      window.location.replace('/admin/login');
    }
    setAuthStatus({ authenticated: false, user: null });
  }, []);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    const res = await fetchAdminDashboard();
    setDashboardLoading(false);

    if (res.status === 401) {
      if (typeof window !== 'undefined') {
        window.location.replace('/admin/login');
      }
      setAuthStatus({ authenticated: false, user: null });
      return;
    }

    if (!res.ok || !res.data) {
      setDashboardError(res.error ?? 'Could not load dashboard counts.');
      return;
    }

    setDashboardData(res.data.data);
  }, []);

  useEffect(() => {
    if (authStatus?.authenticated) {
      void loadDashboard();
    }
  }, [authStatus?.authenticated, loadDashboard]);

  const handleStockChanged = () => {
    void refreshPublicCars();
    void loadDashboard();
  };

  const handleSettingsChanged = () => {
    void refreshSettings();
  };

  if (checkingAuth || !authStatus?.authenticated || !authStatus.user) {
    return <AdminCheckingScreen />;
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
  } else if (normalized === '/admin/settings') {
    pageTitle = 'Website & showroom settings';
    content = <AdminSettingsView onSaved={handleSettingsChanged} />;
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
      pageTitle={pageTitle}
    >
      {content}
    </AdminLayout>
  );
}
