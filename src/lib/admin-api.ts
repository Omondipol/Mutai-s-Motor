import type { AdminRole } from '../db/schema';
import type {
  AdminDashboardData,
  AdminInboxData,
  LiveCarRecord,
} from '../server/admin-handlers';
import type { AdminCarSavePayload, InboxKind, UnifiedInboxStatus } from './admin-schemas';
import { notifyPublicCarsChanged } from './live-cars';

export interface AdminUserInfo {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
}

export interface AdminAccountRow extends AdminUserInfo {
  createdAt: string;
}

export interface AdminAuthStatus {
  authenticated: boolean;
  user: AdminUserInfo | null;
  authMethod?: 'session' | 'cloudflare_access' | null;
  needsInitialOwnerSetup: boolean;
  emailOtpAvailable?: boolean;
  cloudflareAccess?: {
    configured: boolean;
    teamDomain: string | null;
    active: boolean;
    logoutUrl: string | null;
    unauthorizedEmail: string | null;
  };
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

let inMemorySessionToken: string | null = null;

async function adminRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'MutaiAdmin');
  if (inMemorySessionToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemorySessionToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const response = await fetch(path, {
      ...options,
      credentials: 'include',
      headers,
      cache: 'no-store',
    });

    if (response.status === 401) {
      inMemorySessionToken = null;
    }

    const json = (await response.json().catch(() => null)) as
      | (T & { ok?: boolean; error?: string; fieldErrors?: Record<string, string> })
      | null;

    if (!response.ok || !json || json.ok === false) {
      return {
        ok: false,
        status: response.status,
        error: json?.error ?? 'Something went wrong. Please try again.',
        fieldErrors: json?.fieldErrors,
      };
    }

    return { ok: true, status: response.status, data: json };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Could not reach the server. Please check your internet connection and try again.',
    };
  }
}

export async function fetchAdminAuthStatus(): Promise<ApiResult<AdminAuthStatus>> {
  return adminRequest<AdminAuthStatus>('/api/admin/auth/status');
}

export async function setupInitialOwner(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<ApiResult<{ user: AdminUserInfo; sessionToken?: string }>> {
  const res = await adminRequest<{ user: AdminUserInfo; sessionToken?: string }>(
    '/api/admin/auth/setup',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  if (res.ok && res.data?.sessionToken) {
    inMemorySessionToken = res.data.sessionToken;
  }
  return res;
}

export async function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<ApiResult<{ user: AdminUserInfo; sessionToken?: string }>> {
  const res = await adminRequest<{ user: AdminUserInfo; sessionToken?: string }>(
    '/api/admin/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  if (res.ok && res.data?.sessionToken) {
    inMemorySessionToken = res.data.sessionToken;
  }
  return res;
}

export async function requestAdminEmailOtp(payload: {
  email: string;
}): Promise<ApiResult<{ message: string }>> {
  return adminRequest<{ message: string }>('/api/admin/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function verifyAdminEmailOtp(payload: {
  email: string;
  code: string;
  name?: string;
}): Promise<ApiResult<{ user: AdminUserInfo; sessionToken?: string }>> {
  const res = await adminRequest<{ user: AdminUserInfo; sessionToken?: string }>(
    '/api/admin/auth/otp/verify',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  if (res.ok && res.data?.sessionToken) {
    inMemorySessionToken = res.data.sessionToken;
  }
  return res;
}

export async function logoutAdmin(): Promise<ApiResult<{ ok: true }>> {
  const res = await adminRequest<{ ok: true }>('/api/admin/auth/logout', {
    method: 'POST',
  });
  inMemorySessionToken = null;
  return res;
}

export async function fetchAdminDashboard(): Promise<ApiResult<{ data: AdminDashboardData }>> {
  return adminRequest<{ data: AdminDashboardData }>('/api/admin/dashboard');
}

export async function fetchAdminCars(params?: {
  q?: string;
  status?: string;
}): Promise<ApiResult<{ cars: LiveCarRecord[] }>> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return adminRequest<{ cars: LiveCarRecord[] }>(`/api/admin/cars${suffix}`);
}

export async function fetchAdminCar(id: number): Promise<ApiResult<{ car: LiveCarRecord }>> {
  return adminRequest<{ car: LiveCarRecord }>(`/api/admin/cars/${id}`);
}

export async function createAdminCarApi(
  payload: AdminCarSavePayload,
): Promise<ApiResult<{ car: LiveCarRecord }>> {
  const res = await adminRequest<{ car: LiveCarRecord }>('/api/admin/cars', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res.ok) notifyPublicCarsChanged();
  return res;
}

export async function updateAdminCarApi(
  id: number,
  payload: AdminCarSavePayload,
): Promise<ApiResult<{ car: LiveCarRecord }>> {
  const res = await adminRequest<{ car: LiveCarRecord }>(`/api/admin/cars/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (res.ok) notifyPublicCarsChanged();
  return res;
}

export async function runAdminCarQuickAction(
  id: number,
  action: 'mark_sold' | 'mark_reserved' | 'mark_available' | 'toggle_featured' | 'clear_price_drop',
): Promise<ApiResult<{ car: LiveCarRecord }>> {
  const res = await adminRequest<{ car: LiveCarRecord }>(`/api/admin/cars/${id}/quick-action`, {
    method: 'PATCH',
    body: JSON.stringify({ action }),
  });
  if (res.ok) notifyPublicCarsChanged();
  return res;
}

export async function deleteAdminCarApi(id: number): Promise<ApiResult<{ deletedId: number }>> {
  const res = await adminRequest<{ deletedId: number }>(`/api/admin/cars/${id}`, {
    method: 'DELETE',
  });
  if (res.ok) notifyPublicCarsChanged();
  return res;
}

export async function uploadAdminPhotosApi(
  carSlug: string,
  files: File[],
): Promise<ApiResult<{ images: Array<{ r2Key: string; previewUrl: string; altText: string }> }>> {
  const formData = new FormData();
  formData.set('carSlug', carSlug || 'vehicle');
  for (const file of files) {
    formData.append('photos', file);
  }
  return adminRequest<{ images: Array<{ r2Key: string; previewUrl: string; altText: string }> }>(
    '/api/admin/photos/upload',
    {
      method: 'POST',
      body: formData,
    },
  );
}

export async function fetchAdminInbox(): Promise<ApiResult<{ data: AdminInboxData }>> {
  return adminRequest<{ data: AdminInboxData }>('/api/admin/inbox');
}

export async function updateAdminInboxStatusApi(
  kind: InboxKind,
  id: number,
  status: UnifiedInboxStatus,
): Promise<ApiResult<{ status: UnifiedInboxStatus }>> {
  return adminRequest<{ status: UnifiedInboxStatus }>(`/api/admin/inbox/${kind}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function fetchAdminStaff(): Promise<ApiResult<{ accounts: AdminAccountRow[] }>> {
  return adminRequest<{ accounts: AdminAccountRow[] }>('/api/admin/staff');
}

export async function createAdminStaffApi(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<ApiResult<{ account: AdminUserInfo }>> {
  return adminRequest<{ account: AdminUserInfo }>('/api/admin/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminStaffApi(id: number): Promise<ApiResult<{ ok: true }>> {
  return adminRequest<{ ok: true }>(`/api/admin/staff/${id}`, {
    method: 'DELETE',
  });
}

export interface AdminBackupInfo {
  key: string;
  filename: string;
  size: number;
  uploadedAt: string;
}

export interface AdminBackupStatusResponse {
  latest: AdminBackupInfo | null;
  totalStored: number;
  maxRetained: number;
}

export interface AdminRunBackupResponse {
  backup: {
    key: string;
    filename: string;
    exportedAt: string;
    size: number;
    counts: {
      cars: number;
      carImages: number;
      enquiries: number;
      testDrives: number;
      tradeIns: number;
    };
    retainedCount: number;
  };
}

export async function fetchAdminBackupStatus(): Promise<ApiResult<AdminBackupStatusResponse>> {
  return adminRequest<AdminBackupStatusResponse>('/api/admin/backups');
}

export async function runAdminBackupNow(): Promise<ApiResult<AdminRunBackupResponse>> {
  return adminRequest<AdminRunBackupResponse>('/api/admin/backups/run', {
    method: 'POST',
  });
}

export async function downloadLatestAdminBackup(): Promise<
  { ok: true; filename: string } | { ok: false; error: string }
> {
  try {
    const downloadHeaders: Record<string, string> = { 'X-Requested-With': 'MutaiAdmin' };
    if (inMemorySessionToken) {
      downloadHeaders.Authorization = `Bearer ${inMemorySessionToken}`;
    }
    const response = await fetch('/api/admin/backups/latest', {
      method: 'GET',
      credentials: 'include',
      headers: downloadHeaders,
      cache: 'no-store',
    });

    if (!response.ok) {
      const errJson = (await response.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        error: errJson?.error ?? 'Could not download the latest backup right now.',
      };
    }

    const headerFilename = response.headers.get('X-Backup-Filename');
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = headerFilename || match?.[1] || 'mutai-motors-backup.json';

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    return { ok: true, filename };
  } catch {
    return {
      ok: false,
      error: 'Could not reach the server to download the backup. Please check your connection.',
    };
  }
}

