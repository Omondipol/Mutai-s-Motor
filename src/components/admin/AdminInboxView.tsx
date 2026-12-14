import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, Mail, Phone, RefreshCw } from 'lucide-react';
import type { AdminInboxData } from '../../server/admin-handlers';
import {
  fetchAdminInbox,
  updateAdminInboxStatusApi,
} from '../../lib/admin-api';
import type { InboxKind, UnifiedInboxStatus } from '../../lib/admin-schemas';
import { cn, formatMileage, formatPrice } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { AppLink, useRouter } from '../../lib/router';
import { ButtonLink, Card, Skeleton, WhatsAppIcon } from '../ui';

const STATUS_OPTIONS: Array<{ value: UnifiedInboxStatus; label: string }> = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'closed', label: 'Closed' },
];

function toKenyanWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return `254${digits.slice(1)}`;
  return digits;
}

function buildCustomerWhatsAppHref(phone: string, message: string): string {
  const digits = toKenyanWhatsAppDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function formatInboxTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface AdminInboxViewProps {
  onInboxChanged: () => void;
}

export function AdminInboxView({ onInboxChanged }: AdminInboxViewProps) {
  const { search } = useRouter();
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const initialTab = new URLSearchParams(search).get('tab');
  const [activeTab, setActiveTab] = useState<InboxKind>(
    initialTab === 'test-drives' || initialTab === 'trade-ins' ? initialTab : 'enquiries',
  );

  const [data, setData] = useState<AdminInboxData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAdminInbox();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not load inbox.');
      return;
    }
    setData(res.data.data);
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const handleStatusChange = async (
    kind: InboxKind,
    id: number,
    nextStatus: UnifiedInboxStatus,
  ) => {
    const key = `${kind}-${id}`;
    setUpdatingKey(key);
    setError(null);
    const res = await updateAdminInboxStatusApi(kind, id, nextStatus);
    setUpdatingKey(null);

    if (!res.ok) {
      setError(res.error ?? 'Could not update status.');
      return;
    }

    setData((prev) => {
      if (!prev) return prev;
      if (kind === 'enquiries') {
        return {
          ...prev,
          enquiries: prev.enquiries.map((item) =>
            item.id === id ? { ...item, status: nextStatus } : item,
          ),
        };
      }
      if (kind === 'test-drives') {
        return {
          ...prev,
          testDrives: prev.testDrives.map((item) =>
            item.id === id ? { ...item, status: nextStatus } : item,
          ),
        };
      }
      return {
        ...prev,
        tradeIns: prev.tradeIns.map((item) =>
          item.id === id ? { ...item, status: nextStatus } : item,
        ),
      };
    });
    onInboxChanged();
  };

  const newEnquiriesCount = data?.enquiries.filter((e) => e.status === 'new').length ?? 0;
  const newTestDrivesCount = data?.testDrives.filter((t) => t.status === 'new').length ?? 0;
  const newTradeInsCount = data?.tradeIns.filter((t) => t.status === 'new').length ?? 0;

  const tabs: Array<{ id: InboxKind; label: string; newCount: number; total: number }> = [
    {
      id: 'enquiries',
      label: 'Enquiries',
      newCount: newEnquiriesCount,
      total: data?.enquiries.length ?? 0,
    },
    {
      id: 'test-drives',
      label: 'Test drives',
      newCount: newTestDrivesCount,
      total: data?.testDrives.length ?? 0,
    },
    {
      id: 'trade-ins',
      label: 'Trade-ins',
      newCount: newTradeInsCount,
      total: data?.tradeIns.length ?? 0,
    },
  ];

  return (
    <div className="space-y-5" data-testid="admin-inbox-view">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
            Customer messages
          </p>
          <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
            Enquiries inbox
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Reply on WhatsApp or call straight from your phone, then update the status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadInbox()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-[8px] border border-line bg-surface text-sm font-medium text-midnight hover:bg-bone cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Three big tabs */}
      <div
        role="tablist"
        aria-label="Inbox sections"
        className="grid grid-cols-3 gap-2"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`inbox-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'min-h-[52px] px-2.5 sm:px-4 rounded-[8px] border text-xs sm:text-sm font-medium flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 transition-colors cursor-pointer',
                active
                  ? 'bg-midnight text-white border-midnight'
                  : 'bg-surface text-midnight border-line hover:bg-bone',
              )}
            >
              <span>{tab.label}</span>
              {tab.newCount > 0 ? (
                <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-[5px] bg-signal text-white text-[11px] font-bold tabular-nums">
                  {tab.newCount} new
                </span>
              ) : (
                <span
                  className={cn(
                    'text-xs tabular-nums',
                    active ? 'text-steel' : 'text-ink-secondary',
                  )}
                >
                  ({tab.total})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error ? (
        <Card className="p-4 border-signal/40 bg-signal/5 text-sm text-signal">
          {error}
        </Card>
      ) : null}

      {loading && !data ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-11 w-full" />
            </Card>
          ))}
        </div>
      ) : data ? (
        <div className="space-y-3.5" data-testid={`inbox-panel-${activeTab}`}>
          {/* TAB 1: ENQUIRIES */}
          {activeTab === 'enquiries' ? (
            data.enquiries.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-secondary">
                No customer enquiries yet.
              </Card>
            ) : (
              data.enquiries.map((item) => {
                const replyMsg = item.carTitle
                  ? `Hello ${item.name}, this is ${ownerFirst} from ${settings.name} ${settings.city} regarding your enquiry on the ${item.carTitle}. How can I help?`
                  : `Hello ${item.name}, this is ${ownerFirst} from ${settings.name} ${settings.city} replying to your message on our website.`;
                const isUpdating = updatingKey === `enquiries-${item.id}`;

                return (
                  <Card
                    key={item.id}
                    data-testid={`inbox-enquiry-${item.id}`}
                    className="p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-heading font-semibold text-base sm:text-lg text-midnight">
                            {item.name}
                          </h2>
                          <span className="text-xs px-2 py-0.5 rounded-[5px] bg-bone border border-line text-ink-secondary capitalize">
                            {item.source}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-ink-secondary">
                          <span className="tabular-nums font-medium text-midnight">
                            {item.phone}
                          </span>
                          {item.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                              {item.email}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatInboxTimestamp(item.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <label
                          htmlFor={`status-enquiry-${item.id}`}
                          className="sr-only"
                        >
                          Enquiry status
                        </label>
                        <select
                          id={`status-enquiry-${item.id}`}
                          value={item.status}
                          disabled={isUpdating}
                          data-testid={`status-select-enquiries-${item.id}`}
                          onChange={(e) =>
                            void handleStatusChange(
                              'enquiries',
                              item.id,
                              e.target.value as UnifiedInboxStatus,
                            )
                          }
                          className={cn(
                            'min-h-[44px] px-3 pr-8 rounded-[8px] border text-sm font-medium cursor-pointer',
                            item.status === 'new'
                              ? 'border-signal bg-signal/10 text-signal'
                              : item.status === 'contacted'
                                ? 'border-brass bg-brass/15 text-midnight'
                                : 'border-line bg-bone text-ink-secondary',
                          )}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Status: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {item.carTitle ? (
                      <p className="text-sm font-medium text-midnight">
                        Car:{' '}
                        {item.carSlug ? (
                          <AppLink
                            href={`/cars/${item.carSlug}`}
                            className="text-signal hover:underline"
                          >
                            {item.carTitle}
                          </AppLink>
                        ) : (
                          item.carTitle
                        )}
                      </p>
                    ) : null}

                    <p className="text-sm text-midnight bg-bone border border-line rounded-[8px] p-3.5 leading-relaxed whitespace-pre-line">
                      {item.message}
                    </p>

                    <div className="grid grid-cols-[1fr_auto] sm:flex sm:flex-wrap gap-2.5 pt-1">
                      <ButtonLink
                        href={buildCustomerWhatsAppHref(item.phone, replyMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="primary"
                        size="sm"
                        leftIcon={<WhatsAppIcon className="w-4 h-4 shrink-0" />}
                        className="min-h-[46px] px-3 sm:px-5 text-sm justify-center whitespace-nowrap"
                      >
                        Reply on WhatsApp
                      </ButtonLink>
                      <ButtonLink
                        href={`tel:${item.phone.replace(/\s+/g, '')}`}
                        variant="secondary"
                        size="sm"
                        leftIcon={<Phone className="w-4 h-4 shrink-0" />}
                        className="min-h-[46px] px-3.5 sm:px-5 text-sm justify-center whitespace-nowrap"
                      >
                        Call
                      </ButtonLink>
                    </div>
                  </Card>
                );
              })
            )
          ) : null}

          {/* TAB 2: TEST DRIVES */}
          {activeTab === 'test-drives' ? (
            data.testDrives.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-secondary">
                No test drive bookings yet.
              </Card>
            ) : (
              data.testDrives.map((item) => {
                const replyMsg = `Hello ${item.name}, this is ${ownerFirst} from ${settings.name} ${settings.city} confirming your test drive for the ${item.carTitle} on ${item.preferredDate} (${item.preferredTime}).`;
                const isUpdating = updatingKey === `test-drives-${item.id}`;

                return (
                  <Card
                    key={item.id}
                    data-testid={`inbox-test-drive-${item.id}`}
                    className="p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <h2 className="font-heading font-semibold text-base sm:text-lg text-midnight">
                          {item.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-ink-secondary">
                          <span className="tabular-nums font-medium text-midnight">
                            {item.phone}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            Booked {formatInboxTimestamp(item.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <label
                          htmlFor={`status-td-${item.id}`}
                          className="sr-only"
                        >
                          Test drive status
                        </label>
                        <select
                          id={`status-td-${item.id}`}
                          value={item.status}
                          disabled={isUpdating}
                          data-testid={`status-select-test-drives-${item.id}`}
                          onChange={(e) =>
                            void handleStatusChange(
                              'test-drives',
                              item.id,
                              e.target.value as UnifiedInboxStatus,
                            )
                          }
                          className={cn(
                            'min-h-[44px] px-3 pr-8 rounded-[8px] border text-sm font-medium cursor-pointer',
                            item.status === 'new'
                              ? 'border-signal bg-signal/10 text-signal'
                              : item.status === 'contacted'
                                ? 'border-brass bg-brass/15 text-midnight'
                                : 'border-line bg-bone text-ink-secondary',
                          )}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Status: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-[8px] bg-bone border border-line space-y-1.5 text-sm">
                      <p className="font-semibold text-midnight">
                        Car:{' '}
                        {item.carSlug ? (
                          <AppLink
                            href={`/cars/${item.carSlug}`}
                            className="text-signal hover:underline"
                          >
                            {item.carTitle}
                          </AppLink>
                        ) : (
                          item.carTitle
                        )}
                      </p>
                      <p className="inline-flex items-center gap-2 text-midnight">
                        <Calendar className="w-4 h-4 text-brass-dark" aria-hidden="true" />
                        <span>
                          <strong>{item.preferredDate}</strong> · {item.preferredTime}
                        </span>
                      </p>
                    </div>

                    <div className="grid grid-cols-[1fr_auto] sm:flex sm:flex-wrap gap-2.5 pt-1">
                      <ButtonLink
                        href={buildCustomerWhatsAppHref(item.phone, replyMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="primary"
                        size="sm"
                        leftIcon={<WhatsAppIcon className="w-4 h-4 shrink-0" />}
                        className="min-h-[46px] px-3 sm:px-5 text-sm justify-center whitespace-nowrap"
                      >
                        Reply on WhatsApp
                      </ButtonLink>
                      <ButtonLink
                        href={`tel:${item.phone.replace(/\s+/g, '')}`}
                        variant="secondary"
                        size="sm"
                        leftIcon={<Phone className="w-4 h-4 shrink-0" />}
                        className="min-h-[46px] px-3.5 sm:px-5 text-sm justify-center whitespace-nowrap"
                      >
                        Call
                      </ButtonLink>
                    </div>
                  </Card>
                );
              })
            )
          ) : null}

          {/* TAB 3: TRADE-INS */}
          {activeTab === 'trade-ins' ? (
            data.tradeIns.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-secondary">
                No sell or trade-in submissions yet.
              </Card>
            ) : (
              data.tradeIns.map((item) => {
                const replyMsg = `Hello ${item.name}, this is ${ownerFirst} from ${settings.name} ${settings.city} regarding the ${item.carSummary} you submitted on our website.`;
                const isUpdating = updatingKey === `trade-ins-${item.id}`;

                return (
                  <Card
                    key={item.id}
                    data-testid={`inbox-trade-in-${item.id}`}
                    className="p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <h2 className="font-heading font-semibold text-base sm:text-lg text-midnight">
                          {item.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-ink-secondary">
                          <span className="tabular-nums font-medium text-midnight">
                            {item.phone}
                          </span>
                          {item.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                              {item.email}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatInboxTimestamp(item.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <label
                          htmlFor={`status-ti-${item.id}`}
                          className="sr-only"
                        >
                          Trade-in status
                        </label>
                        <select
                          id={`status-ti-${item.id}`}
                          value={item.status}
                          disabled={isUpdating}
                          data-testid={`status-select-trade-ins-${item.id}`}
                          onChange={(e) =>
                            void handleStatusChange(
                              'trade-ins',
                              item.id,
                              e.target.value as UnifiedInboxStatus,
                            )
                          }
                          className={cn(
                            'min-h-[44px] px-3 pr-8 rounded-[8px] border text-sm font-medium cursor-pointer',
                            item.status === 'new'
                              ? 'border-signal bg-signal/10 text-signal'
                              : item.status === 'contacted'
                                ? 'border-brass bg-brass/15 text-midnight'
                                : 'border-line bg-bone text-ink-secondary',
                          )}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Status: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-[8px] bg-bone border border-line space-y-2 text-sm">
                      <p className="font-semibold text-midnight">{item.carSummary}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-ink-secondary">
                        <span className="tabular-nums">
                          Mileage: <strong className="text-midnight">{formatMileage(item.mileageKm)}</strong>
                        </span>
                        {item.askingPrice ? (
                          <span className="tabular-nums">
                            Asking:{' '}
                            <strong className="text-signal">{formatPrice(item.askingPrice)}</strong>
                          </span>
                        ) : null}
                      </div>
                      {item.notes ? (
                        <p className="text-midnight leading-relaxed pt-1 whitespace-pre-line">
                          {item.notes}
                        </p>
                      ) : null}
                    </div>

                    {item.photoUrls.length > 0 ? (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {item.photoUrls.map((url, idx) => (
                          <a
                            key={`${url}-${idx}`}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block aspect-[4/3] rounded-[6px] overflow-hidden border border-line bg-bone"
                          >
                            <img
                              src={url}
                              alt={`${item.carSummary} photo ${idx + 1}`}
                              width={400}
                              height={300}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-[1fr_auto] sm:flex sm:flex-wrap gap-2.5 pt-1">
                      <ButtonLink
                        href={buildCustomerWhatsAppHref(item.phone, replyMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="primary"
                        size="sm"
                        leftIcon={<WhatsAppIcon className="w-4 h-4 shrink-0" />}
                        className="min-h-[46px] px-3 sm:px-5 text-sm justify-center whitespace-nowrap"
                      >
                        Reply on WhatsApp
                      </ButtonLink>
                      <ButtonLink
                        href={`tel:${item.phone.replace(/\s+/g, '')}`}
                        variant="secondary"
                        size="sm"
                        leftIcon={<Phone className="w-4 h-4 shrink-0" />}
                        className="min-h-[46px] px-3.5 sm:px-5 text-sm justify-center whitespace-nowrap"
                      >
                        Call
                      </ButtonLink>
                    </div>
                  </Card>
                );
              })
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
