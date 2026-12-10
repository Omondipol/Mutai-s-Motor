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
  needsInitialOwnerSetup: boolean;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

async function adminRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResult<T>> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'MutaiAdmin');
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
}): Promise<ApiResult<{ user: AdminUserInfo }>> {
  return adminRequest<{ user: AdminUserInfo }>('/api/admin/auth/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<ApiResult<{ user: AdminUserInfo }>> {
  return adminRequest<{ user: AdminUserInfo }>('/api/admin/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logoutAdmin(): Promise<ApiResult<{ ok: true }>> {
  return adminRequest<{ ok: true }>('/api/admin/auth/logout', {
    method: 'POST',
  });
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
