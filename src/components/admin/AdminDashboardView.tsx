import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CarFront,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Globe,
  HardDriveDownload,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { AdminDashboardData } from '../../server/admin-handlers';
import {
  downloadLatestAdminBackup,
  fetchAdminBackupStatus,
  runAdminBackupNow,
  type AdminBackupStatusResponse,
  type AdminUserInfo,
} from '../../lib/admin-api';
import { formatPrice } from '../../lib/format';
import { AppLink } from '../../lib/router';
import { Badge, Button, ButtonLink, Card, Skeleton } from '../ui';

interface AdminDashboardViewProps {
  user: AdminUserInfo;
  data: AdminDashboardData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const STATUS_BADGE_MAP: Record<
  string,
  { variant: 'just-arrived' | 'reserved' | 'sold' | 'arriving-soon'; label: string }
> = {
  available: { variant: 'just-arrived', label: 'Available' },
  reserved: { variant: 'reserved', label: 'Reserved' },
  sold: { variant: 'sold', label: 'Sold' },
  arriving: { variant: 'arriving-soon', label: 'Arriving soon' },
};

function formatBackupTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function AdminDashboardView({
  user,
  data,
  loading,
  error,
  onRetry,
}: AdminDashboardViewProps) {
  const firstName = user.name.split(' ')[0] || user.name;
  const [backupStatus, setBackupStatus] = useState<AdminBackupStatusResponse | null>(null);
  const [backupLoading, setBackupLoading] = useState(true);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [runningBackup, setRunningBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const loadBackupStatus = useCallback(async () => {
    setBackupLoading(true);
    const res = await fetchAdminBackupStatus();
    if (res.ok && res.data) {
      setBackupStatus(res.data);
    }
    setBackupLoading(false);
  }, []);

  useEffect(() => {
    void loadBackupStatus();
  }, [loadBackupStatus]);

  const handleDownloadLatestBackup = async () => {
    setDownloadingBackup(true);
    setBackupNotice(null);
    const res = await downloadLatestAdminBackup();
    setDownloadingBackup(false);
    if (res.ok) {
      setBackupNotice({
        type: 'success',
        text: `Downloaded ${res.filename}. Keep it somewhere safe.`,
      });
      void loadBackupStatus();
    } else {
      setBackupNotice({ type: 'error', text: res.error });
    }
  };

  const handleRunBackupNow = async () => {
    setRunningBackup(true);
    setBackupNotice(null);
    const res = await runAdminBackupNow();
    setRunningBackup(false);
    if (res.ok && res.data) {
      const { backup } = res.data;
      setBackupNotice({
        type: 'success',
        text: `Saved fresh backup (${backup.counts.cars} cars, ${backup.counts.enquiries} enquiries, ${backup.counts.testDrives} test drives).`,
      });
      void loadBackupStatus();
    } else {
      setBackupNotice({
        type: 'error',
        text: res.error ?? 'Could not save a backup right now.',
      });
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-dashboard">
      {/* Header + primary thumb-friendly actions */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
            Showroom overview
          </p>
          <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
            Hello, {firstName}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Check today&apos;s stock, enquiries, and upcoming test drives.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          <ButtonLink
            href="/admin/cars/new"
            variant="primary"
            size="lg"
            leftIcon={<Plus className="w-5 h-5" />}
            data-testid="dashboard-add-car-btn"
            className="min-h-[48px] justify-center"
          >
            Add a new car
          </ButtonLink>
          <ButtonLink
            href="/admin/enquiries"
            variant="secondary"
            size="lg"
            leftIcon={<Inbox className="w-5 h-5" />}
            data-testid="dashboard-open-inbox-btn"
            className="min-h-[48px] justify-center"
          >
            Open inbox
          </ButtonLink>
          <ButtonLink
            href="/admin/settings"
            variant="secondary"
            size="lg"
            leftIcon={<Globe className="w-5 h-5" />}
            data-testid="dashboard-website-settings-btn"
            className="min-h-[48px] justify-center"
          >
            Website info
          </ButtonLink>
        </div>
      </div>

      {error ? (
        <Card className="p-5 border-signal/40 bg-signal/5">
          <p className="text-sm text-signal font-medium">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 text-sm font-semibold text-midnight underline cursor-pointer"
          >
            Try loading again
          </button>
        </Card>
      ) : null}

      {/* Summary metric tiles */}
      <section aria-label="Showroom summary counts">
        {loading && !data ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Card key={idx} className="p-4 space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-12" />
              </Card>
            ))}
          </div>
        ) : data ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
            <AppLink href="/admin/cars?status=available" className="group block">
              <Card className="p-4 sm:p-5 h-full group-hover:border-midnight transition-colors">
                <div className="flex items-center justify-between text-ink-secondary">
                  <span className="text-xs sm:text-sm font-medium">Available cars</span>
                  <CarFront className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
                </div>
                <p
                  className="font-heading font-bold text-3xl text-midnight tabular-nums mt-2"
                  data-testid="stat-available"
                >
                  {data.counts.available}
                </p>
              </Card>
            </AppLink>

            <AppLink href="/admin/cars?status=reserved" className="group block">
              <Card className="p-4 sm:p-5 h-full group-hover:border-midnight transition-colors">
                <div className="flex items-center justify-between text-ink-secondary">
                  <span className="text-xs sm:text-sm font-medium">Reserved</span>
                  <Clock className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
                </div>
                <p
                  className="font-heading font-bold text-3xl text-midnight tabular-nums mt-2"
                  data-testid="stat-reserved"
                >
                  {data.counts.reserved}
                </p>
              </Card>
            </AppLink>

            <AppLink href="/admin/cars?status=sold" className="group block">
              <Card className="p-4 sm:p-5 h-full group-hover:border-midnight transition-colors">
                <div className="flex items-center justify-between text-ink-secondary">
                  <span className="text-xs sm:text-sm font-medium">Sold</span>
                  <CheckCircle2 className="w-4 h-4 text-ink-secondary shrink-0" aria-hidden="true" />
                </div>
                <p
                  className="font-heading font-bold text-3xl text-midnight tabular-nums mt-2"
                  data-testid="stat-sold"
                >
                  {data.counts.sold}
                </p>
              </Card>
            </AppLink>

            <AppLink href="/admin/enquiries" className="group block">
              <Card className="p-4 sm:p-5 h-full group-hover:border-signal transition-colors">
                <div className="flex items-center justify-between text-ink-secondary">
                  <span className="text-xs sm:text-sm font-medium">New enquiries</span>
                  <Inbox className="w-4 h-4 text-signal shrink-0" aria-hidden="true" />
                </div>
                <p
                  className="font-heading font-bold text-3xl text-signal tabular-nums mt-2"
                  data-testid="stat-new-enquiries"
                >
                  {data.counts.newEnquiries}
                </p>
              </Card>
            </AppLink>

            <AppLink href="/admin/enquiries?tab=test-drives" className="group block col-span-2 md:col-span-1">
              <Card className="p-4 sm:p-5 h-full group-hover:border-midnight transition-colors">
                <div className="flex items-center justify-between text-ink-secondary">
                  <span className="text-xs sm:text-sm font-medium">Upcoming test drives</span>
                  <CalendarClock className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
                </div>
                <p
                  className="font-heading font-bold text-3xl text-midnight tabular-nums mt-2"
                  data-testid="stat-upcoming-drives"
                >
                  {data.counts.upcomingTestDrives}
                </p>
              </Card>
            </AppLink>
          </div>
        ) : null}
      </section>

      {/* Top 5 most viewed cars this month */}
      <section aria-labelledby="top-viewed-heading">
        <Card className="overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-line flex items-center justify-between gap-3">
            <div>
              <h2
                id="top-viewed-heading"
                className="font-heading font-semibold text-lg text-midnight"
              >
                Five most viewed cars this month
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary mt-0.5">
                Cars getting the most interest from buyers
              </p>
            </div>
            <AppLink
              href="/admin/cars"
              className="text-sm font-medium text-signal hover:underline shrink-0"
            >
              View all cars
            </AppLink>
          </div>

          {loading && !data ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : data && data.topViewedCars.length > 0 ? (
            <ul className="divide-y divide-line" data-testid="top-viewed-list">
              {data.topViewedCars.map((car, index) => {
                const badgeInfo = STATUS_BADGE_MAP[car.status] ?? {
                  variant: 'just-arrived' as const,
                  label: car.status,
                };
                return (
                  <li
                    key={car.id}
                    className="px-4 sm:px-6 py-3.5 flex items-start sm:items-center gap-3 sm:gap-4"
                  >
                    <span className="w-5 sm:w-6 pt-1 sm:pt-0 text-center font-heading font-semibold text-sm text-ink-secondary tabular-nums shrink-0">
                      {index + 1}
                    </span>

                    <img
                      src={car.thumbnailUrl}
                      alt={car.title}
                      width={160}
                      height={120}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-12 sm:w-20 sm:h-[60px] object-cover rounded-[6px] border border-line bg-bone shrink-0"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <p className="font-heading font-semibold text-sm sm:text-base text-midnight leading-snug line-clamp-2">
                          {car.title}
                        </p>
                        <Badge variant={badgeInfo.variant}>{badgeInfo.label}</Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs sm:text-sm">
                        <span className="font-semibold text-signal tabular-nums">
                          {formatPrice(car.price)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-ink-secondary tabular-nums">
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          {car.views.toLocaleString('en-KE')} views
                        </span>
                      </div>
                    </div>

                    <AppLink
                      href={`/admin/cars/${car.id}/edit`}
                      aria-label={`Edit ${car.title}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 sm:px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone shrink-0"
                    >
                      <Pencil className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                      <span className="hidden sm:inline">Edit</span>
                    </AppLink>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-8 text-center text-sm text-ink-secondary">
              No cars added yet. Tap &ldquo;Add a new car&rdquo; to list your first vehicle.
            </div>
          )}
        </Card>
      </section>

      {/* Weekly automatic backups + protected one-tap download */}
      <section aria-labelledby="backups-heading">
        <Card className="p-5 sm:p-6" data-testid="admin-backups-card">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
                <HardDriveDownload className="w-4 h-4" aria-hidden="true" />
                <span>Data backups</span>
              </div>
              <h2
                id="backups-heading"
                className="font-heading font-semibold text-lg text-midnight"
              >
                Weekly showroom backup
              </h2>
              <p className="text-sm text-ink-secondary max-w-2xl">
                Every Sunday at 5:00 AM EAT, a copy of your cars, enquiries, test drives,
                trade-in leads, and website settings is saved automatically. The last 8 weekly
                copies are kept safely in cloud storage.
              </p>

              {backupLoading ? (
                <Skeleton className="h-4 w-56 mt-2" />
              ) : backupStatus?.latest ? (
                <p
                  className="text-xs sm:text-sm text-midnight font-medium pt-1"
                  data-testid="backup-latest-summary"
                >
                  Latest copy: {formatBackupTimestamp(backupStatus.latest.uploadedAt)} (
                  {formatFileSizeKb(backupStatus.latest.size)}) &middot; {backupStatus.totalStored}{' '}
                  of {backupStatus.maxRetained} saved
                </p>
              ) : (
                <p
                  className="text-xs sm:text-sm text-ink-secondary pt-1"
                  data-testid="backup-latest-summary"
                >
                  No weekly backup saved yet. Tap &ldquo;Download latest backup&rdquo; to create and
                  download one now.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={handleDownloadLatestBackup}
                disabled={downloadingBackup || runningBackup}
                leftIcon={<Download className="w-4 h-4" />}
                data-testid="download-latest-backup-btn"
                className="min-h-[48px] justify-center"
              >
                {downloadingBackup ? 'Preparing download...' : 'Download latest backup'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={handleRunBackupNow}
                disabled={runningBackup || downloadingBackup}
                leftIcon={<RefreshCw className={`w-4 h-4 ${runningBackup ? 'animate-spin' : ''}`} />}
                data-testid="run-backup-now-btn"
                className="min-h-[48px] justify-center"
              >
                {runningBackup ? 'Saving backup...' : 'Back up now'}
              </Button>
            </div>
          </div>

          {backupNotice ? (
            <p
              role="status"
              data-testid="backup-status-notice"
              className={`mt-4 text-sm font-medium rounded-[8px] px-3.5 py-2.5 border ${
                backupNotice.type === 'success'
                  ? 'bg-bone border-line text-midnight'
                  : 'bg-signal/5 border-signal/30 text-signal'
              }`}
            >
              {backupNotice.text}
            </p>
          ) : null}
        </Card>
      </section>
    </div>
  );
}
