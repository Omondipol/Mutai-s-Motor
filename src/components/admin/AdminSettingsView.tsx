import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Image as ImageIcon,
  MapPin,
  MessageSquareQuote,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  fetchAdminSettings,
  updateAdminSettingsApi,
  uploadAdminPhotosApi,
} from '../../lib/admin-api';
import { cn } from '../../lib/format';
import { getCarImageUrl } from '../../lib/images';
import {
  DEFAULT_SITE_SETTINGS,
  buildGoogleDirectionsUrl,
  mergeSiteSettings,
  type SiteSettings,
} from '../../lib/site-settings-schema';
import { Button, Card, Input, Select, Skeleton, Textarea } from '../ui';

type SettingsTab = 'showroom' | 'hero' | 'handovers' | 'reviews';

const SETTINGS_TABS: Array<{
  id: SettingsTab;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'showroom', label: 'Showroom & Contact', icon: MapPin },
  { id: 'hero', label: 'Hero & Assurances', icon: ImageIcon },
  { id: 'handovers', label: 'Delivered Happily', icon: Globe },
  { id: 'reviews', label: 'Reviews & Rating', icon: MessageSquareQuote },
];

interface AdminSettingsViewProps {
  onSaved: () => void;
}

export function AdminSettingsView({ onSaved }: AdminSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('showroom');
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingHandoverId, setUploadingHandoverId] = useState<string | null>(null);
  const heroFileRef = useRef<HTMLInputElement>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await fetchAdminSettings();
    setLoading(false);
    if (!res.ok || !res.data?.settings) {
      setLoadError(res.error ?? 'Could not load website settings right now.');
      return;
    }
    setForm(mergeSiteSettings(res.data.settings));
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateField = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => {
    setSaveSuccess(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleHeroUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingHero(true);
    setSaveError(null);
    const res = await uploadAdminPhotosApi('site-hero', [file]);
    setUploadingHero(false);
    const uploaded = res.data?.images?.[0];
    if (!res.ok || !uploaded) {
      setSaveError(res.error ?? 'Could not upload hero photo. Please try a JPG, PNG, or WebP under 10 MB.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      home: {
        ...prev.home,
        heroImageKey: uploaded.r2Key,
      },
    }));
    setSaveSuccess('Hero photo uploaded — tap "Save changes" to publish it live.');
  };

  const handleHandoverPhotoUpload = async (handoverId: string, file: File | undefined) => {
    if (!file) return;
    setUploadingHandoverId(handoverId);
    setSaveError(null);
    const res = await uploadAdminPhotosApi('site-handover', [file]);
    setUploadingHandoverId(null);
    const uploaded = res.data?.images?.[0];
    if (!res.ok || !uploaded) {
      setSaveError(res.error ?? 'Could not upload handover photo.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      home: {
        ...prev.home,
        handovers: prev.home.handovers.map((h) =>
          h.id === handoverId ? { ...h, imageKey: uploaded.r2Key } : h,
        ),
      },
    }));
    setSaveSuccess('Handover photo uploaded — tap "Save changes" to publish it live.');
  };

  const handleSave = async (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    setSaving(true);
    setSaveSuccess(null);
    setSaveError(null);
    setFieldErrors({});

    const payload = {
      name: form.name,
      owner: form.owner,
      tagline: form.tagline,
      aboutBlurb: form.aboutBlurb,
      trustLine: form.trustLine,
      phone: form.phone,
      phoneDisplay: form.phoneDisplay,
      whatsapp: form.whatsapp,
      defaultWhatsAppMessage: form.defaultWhatsAppMessage,
      email: form.email,
      address: form.address,
      city: form.city,
      country: form.country,
      coordinates: form.coordinates,
      directionsUrl: form.directionsUrl,
      hours: form.hours,
      home: {
        heroHeadline: form.home.heroHeadline,
        heroSupport: form.home.heroSupport,
        heroImageKey: form.home.heroImageKey,
        heroImageAlt: form.home.heroImageAlt,
        trustFacts: form.home.trustFacts.map((t) => t.trim()).filter(Boolean),
        whyBuyPoints: form.home.whyBuyPoints,
        handovers: form.home.handovers,
        googleRating: form.home.googleRating,
        reviews: form.home.reviews,
      },
      socialLinks: form.socialLinks,
    };

    const res = await updateAdminSettingsApi(payload);
    setSaving(false);

    if (!res.ok || !res.data?.settings) {
      setSaveError(res.error ?? 'Could not save website changes. Please check the highlighted fields.');
      setFieldErrors(res.fieldErrors ?? {});
      return;
    }

    setForm(mergeSiteSettings(res.data.settings));
    setSaveSuccess('Saved — all changes are now live on the Mutai Motors website.');
    onSaved();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6" data-testid="admin-settings-view">
      {/* Header + top Save button */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
            Live Website Content
          </p>
          <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
            Website &amp; Showroom Settings
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Update contact details, opening hours, hero headline, handovers, and buyer reviews in one place.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void loadSettings()}
            disabled={saving}
            leftIcon={<RotateCcw className="w-4 h-4" />}
          >
            Reload saved
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={saving}
            leftIcon={<Save className="w-4 h-4" />}
            data-testid="save-settings-btn"
            className="min-h-[48px]"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </div>

      {loadError ? (
        <Card className="p-4 border-signal/40 bg-signal/5 text-sm text-signal flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadSettings()}
            className="font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </Card>
      ) : null}

      {saveSuccess ? (
        <Card
          className="p-4 border-emerald-600/30 bg-emerald-50 text-sm text-emerald-950 flex items-center gap-2.5"
          role="status"
          data-testid="settings-save-success"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
          <span className="font-medium">{saveSuccess}</span>
        </Card>
      ) : null}

      {saveError ? (
        <Card
          className="p-4 border-signal/40 bg-signal/5 text-sm text-signal space-y-1.5"
          role="alert"
          data-testid="settings-save-error"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{saveError}</span>
          </div>
          {Object.keys(fieldErrors).length > 0 ? (
            <ul className="list-disc pl-5 text-xs space-y-0.5">
              {Object.entries(fieldErrors).map(([k, msg]) => (
                <li key={k}>
                  <span className="font-medium">{k}:</span> {msg}
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      {/* Section tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3" role="tablist" aria-label="Website settings sections">
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`settings-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[8px] text-sm font-medium transition-colors cursor-pointer border',
                active
                  ? 'bg-midnight text-white border-midnight'
                  : 'bg-surface text-midnight border-line hover:bg-bone',
              )}
            >
              <Icon className={cn('w-4 h-4', active ? 'text-brass' : 'text-ink-secondary')} aria-hidden={true} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Showroom & Contact */}
      {activeTab === 'showroom' ? (
        <div className="space-y-6">
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-heading font-semibold text-lg text-midnight">
              Dealership Identity &amp; Story
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Dealership name"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                error={fieldErrors.name}
                required
                data-testid="settings-name-input"
              />
              <Input
                label="Owner / Dealer name"
                value={form.owner}
                onChange={(e) => updateField('owner', e.target.value)}
                error={fieldErrors.owner}
                required
                data-testid="settings-owner-input"
              />
            </div>
            <Input
              label="Short tagline"
              value={form.tagline}
              onChange={(e) => updateField('tagline', e.target.value)}
              error={fieldErrors.tagline}
              required
            />
            <Textarea
              label="About summary (shown in footer & search description)"
              rows={3}
              value={form.aboutBlurb}
              onChange={(e) => updateField('aboutBlurb', e.target.value)}
              error={fieldErrors.aboutBlurb}
              required
            />
            <Input
              label="Footer trust line"
              value={form.trustLine}
              onChange={(e) => updateField('trustLine', e.target.value)}
              error={fieldErrors.trustLine}
              required
            />
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-heading font-semibold text-lg text-midnight">
              Phone, WhatsApp &amp; Enquiry Email
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Phone number (for Call links)"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+254712345678"
                error={fieldErrors.phone}
                required
                data-testid="settings-phone-input"
              />
              <Input
                label="Phone display text (shown on buttons)"
                value={form.phoneDisplay}
                onChange={(e) => updateField('phoneDisplay', e.target.value)}
                placeholder="+254 712 345 678"
                error={fieldErrors.phoneDisplay}
                required
                data-testid="settings-phone-display-input"
              />
              <Input
                label="WhatsApp number (digits with 254)"
                value={form.whatsapp}
                onChange={(e) => updateField('whatsapp', e.target.value)}
                placeholder="254712345678"
                error={fieldErrors.whatsapp}
                required
                data-testid="settings-whatsapp-input"
              />
              <Input
                label="Showroom notification & contact email"
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                hint="Website enquiries, test drives & valuations also send alerts to this address."
                error={fieldErrors.email}
                required
                data-testid="settings-email-input"
              />
            </div>
            <Textarea
              label="Default WhatsApp greeting"
              rows={2}
              value={form.defaultWhatsAppMessage}
              onChange={(e) => updateField('defaultWhatsAppMessage', e.target.value)}
              error={fieldErrors.defaultWhatsAppMessage}
              required
            />
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-heading font-semibold text-lg text-midnight">
              Yard Location, Map Pin &amp; Opening Hours
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input
                  label="Showroom street address"
                  value={form.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  error={fieldErrors.address}
                  required
                  data-testid="settings-address-input"
                />
              </div>
              <Input
                label="Town / City"
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
                error={fieldErrors.city}
                required
                data-testid="settings-city-input"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Country"
                value={form.country}
                onChange={(e) => updateField('country', e.target.value)}
                error={fieldErrors.country}
                required
              />
              <Input
                label="Map Latitude"
                type="number"
                step="0.0001"
                value={String(form.coordinates.lat)}
                onChange={(e) =>
                  updateField('coordinates', {
                    ...form.coordinates,
                    lat: Number(e.target.value) || 0,
                  })
                }
                error={fieldErrors['coordinates.lat']}
                required
              />
              <Input
                label="Map Longitude"
                type="number"
                step="0.0001"
                value={String(form.coordinates.lng)}
                onChange={(e) =>
                  updateField('coordinates', {
                    ...form.coordinates,
                    lng: Number(e.target.value) || 0,
                  })
                }
                error={fieldErrors['coordinates.lng']}
                required
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <Input
                  label="Google Maps directions link"
                  value={form.directionsUrl}
                  onChange={(e) => updateField('directionsUrl', e.target.value)}
                  error={fieldErrors.directionsUrl}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  updateField(
                    'directionsUrl',
                    buildGoogleDirectionsUrl(form.coordinates.lat, form.coordinates.lng),
                  )
                }
                className="shrink-0 min-h-[44px]"
              >
                Use coordinates link
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-line">
              <Input
                label="Short hours badge"
                value={form.hours.summary}
                onChange={(e) =>
                  updateField('hours', { ...form.hours, summary: e.target.value })
                }
                error={fieldErrors['hours.summary']}
                required
              />
              <Input
                label="Monday – Saturday hours"
                value={form.hours.weekdays}
                onChange={(e) =>
                  updateField('hours', { ...form.hours, weekdays: e.target.value })
                }
                error={fieldErrors['hours.weekdays']}
                required
              />
              <Input
                label="Sunday / appointment hours"
                value={form.hours.sunday}
                onChange={(e) =>
                  updateField('hours', { ...form.hours, sunday: e.target.value })
                }
                error={fieldErrors['hours.sunday']}
                required
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-heading font-semibold text-lg text-midnight">
              Social Media Profiles
            </h2>
            <p className="text-xs text-ink-secondary">
              Leave the link blank for any platform you do not want shown in the website footer.
            </p>
            <div className="space-y-3">
              {form.socialLinks.map((item, idx) => (
                <div
                  key={item.name}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-[8px] border border-line bg-bone/50"
                >
                  <div className="flex items-center font-heading font-semibold text-sm text-midnight">
                    {item.name}
                  </div>
                  <Input
                    label="Profile URL"
                    value={item.href}
                    placeholder={`https://...`}
                    onChange={(e) => {
                      const next = [...form.socialLinks];
                      next[idx] = { ...next[idx], href: e.target.value };
                      updateField('socialLinks', next);
                    }}
                  />
                  <Input
                    label="Display handle"
                    value={item.handle}
                    placeholder="@mutaimotors"
                    onChange={(e) => {
                      const next = [...form.socialLinks];
                      next[idx] = { ...next[idx], handle: e.target.value };
                      updateField('socialLinks', next);
                    }}
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 2: Hero & Assurances */}
      {activeTab === 'hero' ? (
        <div className="space-y-6">
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-heading font-semibold text-lg text-midnight">
              Homepage Hero Banner
            </h2>
            <Input
              label="Hero headline"
              value={form.home.heroHeadline}
              onChange={(e) =>
                updateField('home', { ...form.home, heroHeadline: e.target.value })
              }
              error={fieldErrors['home.heroHeadline']}
              required
              data-testid="settings-hero-headline-input"
            />
            <Textarea
              label="Hero subtitle"
              rows={2}
              value={form.home.heroSupport}
              onChange={(e) =>
                updateField('home', { ...form.home, heroSupport: e.target.value })
              }
              error={fieldErrors['home.heroSupport']}
              required
            />
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 items-start pt-2">
              <div className="rounded-[8px] overflow-hidden border border-line bg-midnight aspect-[4/3]">
                <img
                  src={getCarImageUrl(form.home.heroImageKey, 900)}
                  alt={form.home.heroImageAlt}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-3">
                <Input
                  label="Hero photo description (alt text)"
                  value={form.home.heroImageAlt}
                  onChange={(e) =>
                    updateField('home', { ...form.home, heroImageAlt: e.target.value })
                  }
                  error={fieldErrors['home.heroImageAlt']}
                  required
                />
                <input
                  ref={heroFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => void handleHeroUpload(e.target.files?.[0])}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={uploadingHero}
                    leftIcon={<Upload className="w-4 h-4" />}
                    onClick={() => heroFileRef.current?.click()}
                  >
                    {uploadingHero ? 'Uploading photo...' : 'Upload new hero photo'}
                  </Button>
                  {form.home.heroImageKey !== DEFAULT_SITE_SETTINGS.home.heroImageKey ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        updateField('home', {
                          ...form.home,
                          heroImageKey: DEFAULT_SITE_SETTINGS.home.heroImageKey,
                        })
                      }
                    >
                      Use default photo
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  Trust Strip Facts
                </h2>
                <p className="text-xs text-ink-secondary">
                  Up to 6 short proof statements shown below the hero section.
                </p>
              </div>
              {form.home.trustFacts.length < 6 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() =>
                    updateField('home', {
                      ...form.home,
                      trustFacts: [...form.home.trustFacts, 'Verified logbook & chassis check'],
                    })
                  }
                >
                  Add fact
                </Button>
              ) : null}
            </div>
            <div className="space-y-2.5">
              {form.home.trustFacts.map((fact, idx) => (
                <div key={idx} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label={`Fact ${idx + 1}`}
                      value={fact}
                      onChange={(e) => {
                        const next = [...form.home.trustFacts];
                        next[idx] = e.target.value;
                        updateField('home', { ...form.home, trustFacts: next });
                      }}
                    />
                  </div>
                  {form.home.trustFacts.length > 1 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      aria-label={`Remove trust fact ${idx + 1}`}
                      onClick={() =>
                        updateField('home', {
                          ...form.home,
                          trustFacts: form.home.trustFacts.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="w-4 h-4 text-signal" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  Why Buy From Us Points
                </h2>
                <p className="text-xs text-ink-secondary">
                  Promises featured on the homepage and About page.
                </p>
              </div>
              {form.home.whyBuyPoints.length < 6 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() =>
                    updateField('home', {
                      ...form.home,
                      whyBuyPoints: [
                        ...form.home.whyBuyPoints,
                        {
                          icon: 'shield',
                          title: 'Clear Showroom History',
                          body: 'Every vehicle is checked and ready for viewing at our Nakuru yard.',
                        },
                      ],
                    })
                  }
                >
                  Add point
                </Button>
              ) : null}
            </div>
            <div className="space-y-4">
              {form.home.whyBuyPoints.map((pt, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-[8px] border border-line bg-bone/40 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-3 items-end">
                    <Select
                      label="Icon"
                      value={pt.icon}
                      options={[
                        { value: 'shield', label: 'Shield' },
                        { value: 'file', label: 'Document' },
                        { value: 'landmark', label: 'Bank / Finance' },
                        { value: 'wrench', label: 'Workshop' },
                      ]}
                      onChange={(e) => {
                        const next = [...form.home.whyBuyPoints];
                        next[idx] = {
                          ...next[idx],
                          icon: e.target.value as 'shield' | 'file' | 'landmark' | 'wrench',
                        };
                        updateField('home', { ...form.home, whyBuyPoints: next });
                      }}
                    />
                    <Input
                      label="Title"
                      value={pt.title}
                      onChange={(e) => {
                        const next = [...form.home.whyBuyPoints];
                        next[idx] = { ...next[idx], title: e.target.value };
                        updateField('home', { ...form.home, whyBuyPoints: next });
                      }}
                    />
                    {form.home.whyBuyPoints.length > 1 ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label={`Remove point ${idx + 1}`}
                        onClick={() =>
                          updateField('home', {
                            ...form.home,
                            whyBuyPoints: form.home.whyBuyPoints.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <Trash2 className="w-4 h-4 text-signal" />
                      </Button>
                    ) : null}
                  </div>
                  <Textarea
                    label="Description"
                    rows={2}
                    value={pt.body}
                    onChange={(e) => {
                      const next = [...form.home.whyBuyPoints];
                      next[idx] = { ...next[idx], body: e.target.value };
                      updateField('home', { ...form.home, whyBuyPoints: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 3: Delivered Happily */}
      {activeTab === 'handovers' ? (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-semibold text-lg text-midnight">
                Delivered Happily Showcase
              </h2>
              <p className="text-xs text-ink-secondary">
                Recent customer handovers displayed on the homepage.
              </p>
            </div>
            {form.home.handovers.length < 12 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() =>
                  updateField('home', {
                    ...form.home,
                    handovers: [
                      ...form.home.handovers,
                      {
                        id: `handover-${Date.now()}`,
                        firstName: 'David',
                        carName: 'Toyota Fielder',
                        town: form.city || 'Nakuru',
                        imageKey:
                          DEFAULT_SITE_SETTINGS.home.handovers[0]?.imageKey ??
                          DEFAULT_SITE_SETTINGS.home.heroImageKey,
                      },
                    ],
                  })
                }
              >
                Add handover
              </Button>
            ) : null}
          </div>

          {form.home.handovers.length === 0 ? (
            <p className="text-sm text-ink-secondary py-6 text-center">
              No handovers added yet. Tap &ldquo;Add handover&rdquo; to feature a recent buyer.
            </p>
          ) : (
            <div className="space-y-4">
              {form.home.handovers.map((handover, idx) => (
                <div
                  key={handover.id}
                  className="p-4 rounded-[8px] border border-line bg-bone/40 grid grid-cols-1 md:grid-cols-[160px_1fr] gap-4 items-start"
                >
                  <div className="space-y-2">
                    <div className="aspect-[4/3] rounded-[6px] overflow-hidden border border-line bg-midnight">
                      <img
                        src={getCarImageUrl(handover.imageKey, 400)}
                        alt={`${handover.firstName} — ${handover.carName}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <label className="inline-flex w-full items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-[6px] border border-line bg-surface text-xs font-medium text-midnight hover:bg-bone cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {uploadingHandoverId === handover.id ? 'Uploading...' : 'Change photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        disabled={uploadingHandoverId === handover.id}
                        onChange={(e) =>
                          void handleHandoverPhotoUpload(handover.id, e.target.files?.[0])
                        }
                      />
                    </label>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        label="Buyer first name"
                        value={handover.firstName}
                        onChange={(e) => {
                          const next = [...form.home.handovers];
                          next[idx] = { ...next[idx], firstName: e.target.value };
                          updateField('home', { ...form.home, handovers: next });
                        }}
                      />
                      <Input
                        label="Car handed over"
                        value={handover.carName}
                        onChange={(e) => {
                          const next = [...form.home.handovers];
                          next[idx] = { ...next[idx], carName: e.target.value };
                          updateField('home', { ...form.home, handovers: next });
                        }}
                      />
                      <Input
                        label="Town"
                        value={handover.town}
                        onChange={(e) => {
                          const next = [...form.home.handovers];
                          next[idx] = { ...next[idx], town: e.target.value };
                          updateField('home', { ...form.home, handovers: next });
                        }}
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        leftIcon={<Trash2 className="w-4 h-4 text-signal" />}
                        onClick={() =>
                          updateField('home', {
                            ...form.home,
                            handovers: form.home.handovers.filter((h) => h.id !== handover.id),
                          })
                        }
                      >
                        Remove card
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {/* TAB 4: Reviews & Google Rating */}
      {activeTab === 'reviews' ? (
        <div className="space-y-6">
          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="font-heading font-semibold text-lg text-midnight">
              Google Rating Badge
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Rating score"
                value={form.home.googleRating.score}
                onChange={(e) =>
                  updateField('home', {
                    ...form.home,
                    googleRating: { ...form.home.googleRating, score: e.target.value },
                  })
                }
              />
              <Input
                label="Out of"
                value={form.home.googleRating.outOf}
                onChange={(e) =>
                  updateField('home', {
                    ...form.home,
                    googleRating: { ...form.home.googleRating, outOf: e.target.value },
                  })
                }
              />
              <Input
                label="Count label"
                value={form.home.googleRating.countLabel}
                onChange={(e) =>
                  updateField('home', {
                    ...form.home,
                    googleRating: { ...form.home.googleRating, countLabel: e.target.value },
                  })
                }
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  Verified Buyer Reviews
                </h2>
                <p className="text-xs text-ink-secondary">
                  Shown on the homepage and About page.
                </p>
              </div>
              {form.home.reviews.length < 12 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  data-testid="add-review-btn"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() =>
                    updateField('home', {
                      ...form.home,
                      reviews: [
                        ...form.home.reviews,
                        {
                          id: `review-${Date.now()}`,
                          name: 'Customer Name',
                          town: form.city || 'Nakuru',
                          carBought: 'Toyota Fielder',
                          quote: 'Very transparent inspection and smooth logbook transfer.',
                        },
                      ],
                    })
                  }
                >
                  Add review
                </Button>
              ) : null}
            </div>

            <div className="space-y-4">
              {form.home.reviews.map((review, idx) => (
                <div
                  key={review.id}
                  className="p-4 rounded-[8px] border border-line bg-bone/40 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input
                      label="Reviewer name"
                      value={review.name}
                      onChange={(e) => {
                        const next = [...form.home.reviews];
                        next[idx] = { ...next[idx], name: e.target.value };
                        updateField('home', { ...form.home, reviews: next });
                      }}
                    />
                    <Input
                      label="Town"
                      value={review.town}
                      onChange={(e) => {
                        const next = [...form.home.reviews];
                        next[idx] = { ...next[idx], town: e.target.value };
                        updateField('home', { ...form.home, reviews: next });
                      }}
                    />
                    <Input
                      label="Vehicle bought"
                      value={review.carBought}
                      onChange={(e) => {
                        const next = [...form.home.reviews];
                        next[idx] = { ...next[idx], carBought: e.target.value };
                        updateField('home', { ...form.home, reviews: next });
                      }}
                    />
                  </div>
                  <Textarea
                    label="Review quote"
                    rows={2}
                    value={review.quote}
                    onChange={(e) => {
                      const next = [...form.home.reviews];
                      next[idx] = { ...next[idx], quote: e.target.value };
                      updateField('home', { ...form.home, reviews: next });
                    }}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Trash2 className="w-4 h-4 text-signal" />}
                      onClick={() =>
                        updateField('home', {
                          ...form.home,
                          reviews: form.home.reviews.filter((r) => r.id !== review.id),
                        })
                      }
                    >
                      Remove review
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* Bottom Save Bar */}
      <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={saving}
          leftIcon={<Save className="w-4 h-4" />}
          className="min-h-[48px]"
        >
          {saving ? 'Saving...' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}
