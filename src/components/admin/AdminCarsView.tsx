import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { LiveCarRecord } from '../../server/admin-handlers';
import {
  deleteAdminCarApi,
  fetchAdminCars,
  runAdminCarQuickAction,
} from '../../lib/admin-api';
import { cn, formatMileage, formatPrice } from '../../lib/format';
import { getCarImageUrl } from '../../lib/images';
import { AppLink, useRouter } from '../../lib/router';
import { Badge, Button, ButtonLink, Card, Skeleton } from '../ui';

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'arriving', label: 'Arriving soon' },
  { value: 'sold', label: 'Sold' },
];

const STATUS_BADGE: Record<
  string,
  { variant: 'just-arrived' | 'reserved' | 'sold' | 'arriving-soon'; label: string }
> = {
  available: { variant: 'just-arrived', label: 'Available' },
  reserved: { variant: 'reserved', label: 'Reserved' },
  sold: { variant: 'sold', label: 'Sold' },
  arriving: { variant: 'arriving-soon', label: 'Arriving soon' },
};

interface AdminCarsViewProps {
  onStockChanged: () => void;
}

export function AdminCarsView({ onStockChanged }: AdminCarsViewProps) {
  const { search } = useRouter();
  const initialStatus = new URLSearchParams(search).get('status') || 'all';

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(
    STATUS_FILTERS.some((f) => f.value === initialStatus) ? initialStatus : 'all',
  );
  const [cars, setCars] = useState<LiveCarRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyCarId, setBusyCarId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LiveCarRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCars = useCallback(async (q: string, status: string) => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminCars({ q: q.trim() || undefined, status });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not load cars.');
      return;
    }
    setCars(res.data.cars);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCars(query, statusFilter);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [query, statusFilter, loadCars]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 4500);
  };

  const handleQuickAction = async (
    car: LiveCarRecord,
    action: 'mark_sold' | 'mark_reserved' | 'mark_available' | 'toggle_featured' | 'clear_price_drop',
    successMessage: string,
  ) => {
    setBusyCarId(car.id);
    setError(null);
    const res = await runAdminCarQuickAction(car.id, action);
    setBusyCarId(null);

    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not update that car.');
      return;
    }

    const updatedCar = res.data.car;
    setCars((prev) => {
      const next = prev.map((c) => (c.id === updatedCar.id ? updatedCar : c));
      if (statusFilter !== 'all') {
        return next.filter((c) => c.status === statusFilter);
      }
      return next;
    });
    onStockChanged();
    showToast(successMessage);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const targetName = `${deleteTarget.year} ${deleteTarget.make} ${deleteTarget.model}`;
    const res = await deleteAdminCarApi(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);

    if (!res.ok) {
      setError(res.error ?? 'Could not delete that car.');
      return;
    }

    setCars((prev) => prev.filter((c) => c.id !== deleteTarget.id));
    onStockChanged();
    showToast(`Deleted ${targetName}.`);
  };

  return (
    <div className="space-y-5" data-testid="admin-cars-view">
      {/* Page heading + Add button */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
            Showroom stock
          </p>
          <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
            Manage cars
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Add new stock, change prices, or mark a car reserved or sold.
          </p>
        </div>

        <ButtonLink
          href="/admin/cars/new"
          variant="primary"
          size="lg"
          leftIcon={<Plus className="w-5 h-5" />}
          data-testid="admin-add-car-btn"
          className="min-h-[48px] justify-center"
        >
          Add a new car
        </ButtonLink>
      </div>

      {/* Search & Status filter */}
      <Card className="p-4 space-y-3.5">
        <div className="relative">
          <Search
            className="w-5 h-5 text-ink-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by make, model, or year (e.g. Harrier, 2019)"
            aria-label="Search cars"
            data-testid="admin-cars-search"
            className="w-full min-h-[48px] pl-11 pr-10 rounded-[8px] bg-bone border border-line text-base text-midnight placeholder:text-ink-secondary focus:outline-none focus:border-midnight"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-ink-secondary hover:text-midnight cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter cars by status">
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                data-testid={`admin-status-filter-${filter.value}`}
                className={cn(
                  'min-h-[42px] px-3.5 rounded-[8px] text-sm font-medium border transition-colors cursor-pointer',
                  active
                    ? 'bg-midnight text-white border-midnight'
                    : 'bg-surface text-midnight border-line hover:bg-bone',
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </Card>

      {toast ? (
        <div
          role="status"
          data-testid="admin-cars-toast"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-sm text-emerald-900"
        >
          <span className="font-medium">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notice"
            className="p-1 text-emerald-800 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {error ? (
        <Card className="p-4 border-signal/40 bg-signal/5 text-sm text-signal">
          {error}
        </Card>
      ) : null}

      {/* Result count */}
      {!loading ? (
        <p className="text-sm text-ink-secondary">
          Showing <strong className="text-midnight tabular-nums">{cars.length}</strong>{' '}
          {cars.length === 1 ? 'car' : 'cars'}
        </p>
      ) : null}

      {/* Cars list */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="p-4 flex gap-4">
              <Skeleton className="w-28 h-[84px] shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-10 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : cars.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <p className="font-heading font-semibold text-lg text-midnight">
            No cars match this filter
          </p>
          <p className="text-sm text-ink-secondary">
            Try clearing your search or choosing &ldquo;All&rdquo; above.
          </p>
          {(query || statusFilter !== 'all') ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
              }}
            >
              Show all cars
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="space-y-3.5" data-testid="admin-cars-list">
          {cars.map((car) => {
            const title = `${car.year} ${car.make} ${car.model}`;
            const primary = car.images[0];
            const thumbUrl = primary
              ? getCarImageUrl(primary.r2Key, 400)
              : '/placeholders/car-front-400.webp';
            const badge = STATUS_BADGE[car.status] ?? {
              variant: 'just-arrived' as const,
              label: car.status,
            };
            const hasPriceDrop = car.previousPrice !== null && car.previousPrice > car.price;
            const isBusy = busyCarId === car.id;

            return (
              <Card
                key={car.id}
                data-testid={`admin-car-row-${car.id}`}
                className="p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="relative w-full sm:w-40 aspect-[4/3] rounded-[6px] overflow-hidden border border-line bg-bone shrink-0">
                    <img
                      src={thumbUrl}
                      alt={primary?.altText || title}
                      width={400}
                      height={300}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {car.featured ? (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-midnight/90 text-brass text-[11px] font-semibold">
                        <Star className="w-3 h-3 fill-brass" aria-hidden="true" />
                        Featured
                      </span>
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading font-semibold text-base sm:text-lg text-midnight">
                        {title}
                      </h2>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      {hasPriceDrop ? <Badge variant="price-drop">Price drop</Badge> : null}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-heading font-bold text-lg text-signal tabular-nums">
                        {formatPrice(car.price)}
                      </span>
                      {hasPriceDrop && car.previousPrice ? (
                        <span className="text-sm text-ink-secondary line-through tabular-nums">
                          {formatPrice(car.previousPrice)}
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs sm:text-sm text-ink-secondary">
                      {formatMileage(car.mileageKm)} · {car.fuel} · {car.transmission} · {car.colour}
                      {car.status === 'sold' && car.soldAt
                        ? ` · Sold on ${car.soldAt.slice(0, 10)}`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Big, plain-word quick actions */}
                <div className="pt-3 border-t border-line flex flex-wrap gap-2">
                  <AppLink
                    href={`/admin/cars/${car.id}/edit`}
                    data-testid={`car-edit-${car.id}`}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] bg-midnight text-white text-sm font-medium hover:bg-graphite transition-colors"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                    <span>Edit</span>
                  </AppLink>

                  {car.status !== 'sold' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`car-mark-sold-${car.id}`}
                      onClick={() =>
                        void handleQuickAction(
                          car,
                          'mark_sold',
                          `${title} marked as sold.`,
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                      <span>Mark sold</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`car-mark-available-${car.id}`}
                      onClick={() =>
                        void handleQuickAction(
                          car,
                          'mark_available',
                          `${title} is back to available.`,
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>Mark available</span>
                    </button>
                  )}

                  {car.status !== 'reserved' && car.status !== 'sold' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`car-mark-reserved-${car.id}`}
                      onClick={() =>
                        void handleQuickAction(
                          car,
                          'mark_reserved',
                          `${title} marked as reserved.`,
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone disabled:opacity-50 cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-brass-dark" aria-hidden="true" />
                      <span>Mark reserved</span>
                    </button>
                  ) : car.status === 'reserved' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`car-unreserve-${car.id}`}
                      onClick={() =>
                        void handleQuickAction(
                          car,
                          'mark_available',
                          `${title} marked as available.`,
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone disabled:opacity-50 cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>Mark available</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={isBusy}
                    data-testid={`car-toggle-featured-${car.id}`}
                    onClick={() =>
                      void handleQuickAction(
                        car,
                        'toggle_featured',
                        car.featured
                          ? `Removed ${title} from Featured cars.`
                          : `Added ${title} to Featured cars.`,
                      )
                    }
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border text-sm font-medium disabled:opacity-50 cursor-pointer',
                      car.featured
                        ? 'border-brass bg-brass/15 text-midnight hover:bg-brass/25'
                        : 'border-line bg-surface text-midnight hover:bg-bone',
                    )}
                  >
                    <Star
                      className={cn('w-4 h-4', car.featured ? 'fill-brass text-brass-dark' : 'text-ink-secondary')}
                      aria-hidden="true"
                    />
                    <span>{car.featured ? 'Featured: On' : 'Feature'}</span>
                  </button>

                  {hasPriceDrop ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`car-clear-price-drop-${car.id}`}
                      onClick={() =>
                        void handleQuickAction(
                          car,
                          'clear_price_drop',
                          `Removed the Price drop badge on ${title}.`,
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone disabled:opacity-50 cursor-pointer"
                    >
                      <Tag className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                      <span>Remove price drop</span>
                    </button>
                  ) : null}

                  <AppLink
                    href={`/cars/${car.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-line bg-surface text-sm font-medium text-ink-secondary hover:text-midnight hover:bg-bone"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>View</span>
                  </AppLink>

                  <button
                    type="button"
                    disabled={isBusy}
                    data-testid={`car-delete-${car.id}`}
                    onClick={() => setDeleteTarget(car)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[8px] border border-signal/30 bg-surface text-sm font-medium text-signal hover:bg-signal/10 disabled:opacity-50 cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Delete confirmation dialog — portaled to body */}
      {deleteTarget && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm delete car"
              data-testid="delete-car-modal"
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
                  Delete {deleteTarget.year} {deleteTarget.make} {deleteTarget.model}?
                </h2>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  This permanently removes the car and its photos from Mutai Motors. If the car was
                  sold to a customer, use <strong>Mark sold</strong> instead so you keep a record.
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
                    data-testid="confirm-delete-car-btn"
                    onClick={() => void handleConfirmDelete()}
                    className="min-h-[48px]"
                  >
                    {deleting ? 'Deleting...' : 'Yes, delete car'}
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
