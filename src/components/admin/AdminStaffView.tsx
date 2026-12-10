import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Trash2, UserPlus, Users } from 'lucide-react';
import {
  createAdminStaffApi,
  deleteAdminStaffApi,
  fetchAdminStaff,
  type AdminAccountRow,
  type AdminUserInfo,
} from '../../lib/admin-api';
import { Button, Card, Input, Skeleton } from '../ui';

interface AdminStaffViewProps {
  currentUser: AdminUserInfo;
}

export function AdminStaffView({ currentUser }: AdminStaffViewProps) {
  const [accounts, setAccounts] = useState<AdminAccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<AdminAccountRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAccounts = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminStaff();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not load team accounts.');
      return;
    }
    setAccounts(res.data.accounts);
  };

  useEffect(() => {
    void loadAccounts();
  }, []);

  if (currentUser.role !== 'owner') {
    return (
      <Card className="p-6">
        <h1 className="font-heading font-semibold text-xl text-midnight">Owner only</h1>
        <p className="text-sm text-ink-secondary mt-2">
          Only the dealership owner can add or remove staff logins.
        </p>
      </Card>
    );
  }

  const staffCount = accounts.filter((a) => a.role === 'staff').length;
  const canAddStaff = staffCount < 2;

  const handleCreateStaff = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setFieldErrors({});

    setSaving(true);
    const res = await createAdminStaffApi({
      name: name.trim(),
      email: email.trim(),
      password,
    });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Could not add staff account.');
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      return;
    }

    setName('');
    setEmail('');
    setPassword('');
    setFormSuccess('Staff login created. They can sign in straight away.');
    await loadAccounts();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteAdminStaffApi(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);
    if (!res.ok) {
      setError(res.error ?? 'Could not remove that staff account.');
      return;
    }
    await loadAccounts();
  };

  return (
    <div className="space-y-6 max-w-3xl" data-testid="admin-staff-view">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
          Team access
        </p>
        <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
          Owner and staff accounts
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Mutai Motors supports one owner account and up to two staff accounts.
        </p>
      </div>

      {error ? (
        <Card className="p-4 border-signal/40 bg-signal/5 text-sm text-signal">
          {error}
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-brass-dark" aria-hidden="true" />
            <h2 className="font-heading font-semibold text-base text-midnight">
              Current accounts
            </h2>
          </div>
          <span className="text-xs font-medium text-ink-secondary tabular-nums">
            {staffCount} of 2 staff accounts used
          </span>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="px-5 py-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-midnight truncate">{account.name}</p>
                    <span className="text-xs font-medium capitalize px-2 py-0.5 rounded-[6px] bg-bone border border-line text-ink-secondary">
                      {account.role}
                    </span>
                  </div>
                  <p className="text-sm text-ink-secondary truncate mt-0.5">{account.email}</p>
                </div>

                {account.role === 'staff' ? (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(account)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-signal/30 text-sm font-medium text-signal hover:bg-signal/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                ) : (
                  <span className="text-xs text-ink-secondary shrink-0">Main owner</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <UserPlus className="w-5 h-5 text-brass-dark" aria-hidden="true" />
          <h2 className="font-heading font-semibold text-lg text-midnight">
            Add a staff member
          </h2>
        </div>

        {!canAddStaff ? (
          <p className="text-sm text-ink-secondary">
            Both staff slots are already in use. Remove an existing staff account above if you want
            to add someone new.
          </p>
        ) : (
          <form onSubmit={(e) => void handleCreateStaff(e)} className="space-y-4" noValidate>
            {formError ? (
              <div className="flex items-start gap-2 p-3.5 rounded-[8px] bg-signal/10 border border-signal/30 text-sm text-signal">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            {formSuccess ? (
              <div className="flex items-start gap-2 p-3.5 rounded-[8px] bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                <span>{formSuccess}</span>
              </div>
            ) : null}

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="staff-name"
                label="Staff member's name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={fieldErrors.name}
                placeholder="e.g. Brian Kiptoo"
                className="min-h-[48px] text-base"
                required
              />
              <Input
                id="staff-email"
                label="Email address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                placeholder="staff@mutaimotors.co.ke"
                className="min-h-[48px] text-base"
                required
              />
            </div>

            <Input
              id="staff-password"
              label="Temporary password (at least 8 characters)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              placeholder="Choose a strong password"
              className="min-h-[48px] text-base"
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={saving}
              className="min-h-[48px]"
            >
              {saving ? 'Adding staff member...' : 'Add staff account'}
            </Button>
          </form>
        )}
      </Card>

      {deleteTarget && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm remove staff member"
              className="fixed inset-0 z-[70] flex items-center justify-center p-4"
            >
              <button
                type="button"
                aria-label="Close confirmation"
                onClick={() => setDeleteTarget(null)}
                className="absolute inset-0 bg-midnight/70 cursor-pointer"
              />
              <Card className="relative z-10 w-full max-w-md p-6 space-y-4">
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  Remove {deleteTarget.name}?
                </h2>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  They will be logged out straight away and will no longer be able to edit cars or
                  read enquiries.
                </p>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => setDeleteTarget(null)}
                    className="min-h-[48px]"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={deleting}
                    onClick={() => void handleConfirmDelete()}
                    className="min-h-[48px]"
                  >
                    {deleting ? 'Removing...' : 'Yes, remove account'}
                  </Button>
                </div>
              </Card>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
