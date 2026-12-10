import React from 'react';
import {
  CalendarClock,
  CarFront,
  CheckCircle2,
  Clock,
  Eye,
  Inbox,
  Pencil,
  Plus,
} from 'lucide-react';
import type { AdminDashboardData } from '../../server/admin-handlers';
import type { AdminUserInfo } from '../../lib/admin-api';
import { formatPrice } from '../../lib/format';
import { AppLink } from '../../lib/router';
import { Badge, ButtonLink, Card, Skeleton } from '../ui';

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

export function AdminDashboardView({
  user,
  data,
  loading,
  error,
  onRetry,
}: AdminDashboardViewProps) {
  const firstName = user.name.split(' ')[0] || user.name;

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

        <div className="flex flex-col sm:flex-row gap-2.5">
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
    </div>
  );
}
