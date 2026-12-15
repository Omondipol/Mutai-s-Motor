import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { submitTradeIn } from '../../lib/form-api';
import {
  MAX_TRADE_IN_PHOTOS,
  extractFriendlyZodErrors,
  tradeInFormSchema,
} from '../../lib/form-schemas';
import { buildWhatsAppUrl, formatMileage, formatPrice } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { Button, Input, Textarea } from '../ui';
import { FormConfirmationCard } from './FormConfirmationCard';
import { FormPrivacyNote } from './FormPrivacyNote';
import { HoneypotField, TurnstileField } from './TurnstileField';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

interface PreviewPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

export function SellTradeInForm() {
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileageKm, setMileageKm] = useState('');
  const [askingPrice, setAskingPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<PreviewPhoto[]>([]);
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [resetSignal, setResetSignal] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<PreviewPhoto[]>(photos);
  photosRef.current = photos;

  // Revoke object URLs on unmount to prevent memory leaks on mobile phones
  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handlePhotoSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;

    const remainingSlots = MAX_TRADE_IN_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setFieldErrors((prev) => ({
        ...prev,
        photos: `You can upload up to ${MAX_TRADE_IN_PHOTOS} photos. Remove one to add another.`,
      }));
      event.target.value = '';
      return;
    }

    const accepted: PreviewPhoto[] = [];
    let photoError: string | null = null;

    for (const file of selected) {
      if (accepted.length >= remainingSlots) {
        photoError = `Only the first ${MAX_TRADE_IN_PHOTOS} photos were kept (maximum ${MAX_TRADE_IN_PHOTOS}).`;
        break;
      }
      if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
        photoError = 'Please choose JPG, PNG, WebP, or AVIF photos only.';
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        photoError = 'One of your photos is larger than 10 MB. Please choose a smaller image.';
        continue;
      }

      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (accepted.length > 0) {
      setPhotos((prev) => [...prev, ...accepted]);
    }

    if (photoError) {
      setFieldErrors((prev) => ({ ...prev, photos: photoError }));
    } else {
      clearFieldError('photos');
    }

    event.target.value = '';
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
    clearFieldError('photos');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const parsed = tradeInFormSchema.safeParse({
      name,
      phone,
      email,
      make,
      model,
      year,
      mileageKm,
      askingPrice: askingPrice.trim() === '' ? '' : askingPrice,
      notes,
      turnstileToken,
      website,
    });

    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      setFieldErrors(friendly.fieldErrors);
      setFormError(friendly.summary);
      return;
    }

    if (photos.length > MAX_TRADE_IN_PHOTOS) {
      setFieldErrors({ photos: `Please upload at most ${MAX_TRADE_IN_PHOTOS} photos.` });
      setFormError(`Please upload up to ${MAX_TRADE_IN_PHOTOS} photos.`);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const result = await submitTradeIn(
      parsed.data,
      photos.map((p) => p.file),
    );
    setSubmitting(false);

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {});
      setFormError(
        result.error ??
          `We could not submit your car details right now. Please try again or message ${ownerFirst} on WhatsApp.`,
      );
      setResetSignal((n) => n + 1);
      return;
    }

    setConfirmationMessage(
      result.confirmationMessage ??
        'Thank you for sharing your car details. We will call you within a few hours during opening times.',
    );
  };

  const handleReset = () => {
    for (const item of photos) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setName('');
    setPhone('');
    setEmail('');
    setMake('');
    setModel('');
    setYear('');
    setMileageKm('');
    setAskingPrice('');
    setNotes('');
    setPhotos([]);
    setWebsite('');
    setFieldErrors({});
    setFormError(null);
    setConfirmationMessage(null);
    setResetSignal((n) => n + 1);
  };

  if (confirmationMessage) {
    const parsedPrice = Number(askingPrice);
    const parsedMileage = Number(mileageKm);
    const waText = [
      `Hello ${ownerFirst}, I just submitted my ${year} ${make} ${model} for valuation on ${settings.name}.`,
      Number.isFinite(parsedMileage) && parsedMileage > 0
        ? `Mileage: ${formatMileage(parsedMileage)}`
        : null,
      Number.isFinite(parsedPrice) && parsedPrice > 0
        ? `Asking price: ${formatPrice(parsedPrice)}`
        : null,
      `Name: ${name.trim()}`,
    ]
      .filter(Boolean)
      .join('\n');

    return (
      <FormConfirmationCard
        title="Details received — asante"
        message={confirmationMessage}
        whatsAppHref={buildWhatsAppUrl(waText, settings.whatsapp)}
        whatsAppLabel="Share more on WhatsApp"
        onReset={handleReset}
        testId="trade-in-confirmation"
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 relative"
      noValidate
      data-testid="trade-in-form"
    >
      {formError ? (
        <div
          role="alert"
          data-testid="trade-in-form-error"
          className="rounded-[8px] border border-signal/30 bg-signal/5 px-4 py-3 text-sm text-signal"
        >
          {formError}
        </div>
      ) : null}

      {/* Section 1: Owner details */}
      <div className="space-y-4">
        <h3 className="font-heading font-semibold text-base text-midnight pb-2 border-b border-line">
          1. Your contact details
        </h3>

        <Input
          label="Your name"
          name="name"
          autoComplete="name"
          placeholder="e.g. Samuel Njoroge"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            clearFieldError('name');
          }}
          error={fieldErrors.name}
          required
          data-testid="trade-in-name"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Phone number"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="e.g. 0712 345 678"
            hint="Kenyan mobile number (07XX, 01XX, or +254)"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearFieldError('phone');
            }}
            error={fieldErrors.phone}
            required
            data-testid="trade-in-phone"
          />

          <Input
            label="Email address (optional)"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError('email');
            }}
            error={fieldErrors.email}
            data-testid="trade-in-email"
          />
        </div>
      </div>

      {/* Section 2: Car details */}
      <div className="space-y-4">
        <h3 className="font-heading font-semibold text-base text-midnight pb-2 border-b border-line">
          2. Your car&apos;s details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Make"
            name="make"
            placeholder="e.g. Toyota"
            value={make}
            onChange={(e) => {
              setMake(e.target.value);
              clearFieldError('make');
            }}
            error={fieldErrors.make}
            required
            data-testid="trade-in-make"
          />

          <Input
            label="Model"
            name="model"
            placeholder="e.g. Fielder Hybrid"
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              clearFieldError('model');
            }}
            error={fieldErrors.model}
            required
            data-testid="trade-in-model"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Year"
            name="year"
            type="number"
            inputMode="numeric"
            min={1990}
            max={new Date().getFullYear() + 1}
            placeholder="e.g. 2017"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              clearFieldError('year');
            }}
            error={fieldErrors.year}
            required
            data-testid="trade-in-year"
          />

          <Input
            label="Mileage (km)"
            name="mileageKm"
            type="number"
            inputMode="numeric"
            min={0}
            step={500}
            placeholder="e.g. 112000"
            value={mileageKm}
            onChange={(e) => {
              setMileageKm(e.target.value);
              clearFieldError('mileageKm');
            }}
            error={fieldErrors.mileageKm}
            required
            data-testid="trade-in-mileage"
          />

          <Input
            label="Asking price (KSh)"
            name="askingPrice"
            type="number"
            inputMode="numeric"
            min={50000}
            step={10000}
            placeholder="e.g. 1450000"
            hint="Optional"
            value={askingPrice}
            onChange={(e) => {
              setAskingPrice(e.target.value);
              clearFieldError('askingPrice');
            }}
            error={fieldErrors.askingPrice}
            data-testid="trade-in-price"
          />
        </div>

        <Textarea
          label="Notes about your car (optional)"
          name="notes"
          rows={4}
          placeholder="Mention logbook status, service history, any scratches or mechanical work needed, and if you want to trade in towards a car on our yard..."
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            clearFieldError('notes');
          }}
          error={fieldErrors.notes}
          data-testid="trade-in-notes"
        />
      </div>

      {/* Section 3: Up to 6 photo uploads */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
          <h3 className="font-heading font-semibold text-base text-midnight">
            3. Photos of your car (up to {MAX_TRADE_IN_PHOTOS})
          </h3>
          <span className="text-sm font-medium text-ink-secondary tabular-nums" data-testid="trade-in-photo-count">
            {photos.length} / {MAX_TRADE_IN_PHOTOS}
          </span>
        </div>

        <input
          ref={fileInputRef}
          id="trade-in-photo-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          aria-label="Upload up to 6 photos of your car"
          onChange={handlePhotoSelection}
          className="sr-only"
          data-testid="trade-in-photo-input"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={photos.length >= MAX_TRADE_IN_PHOTOS}
          className="tactile-btn w-full min-h-[112px] rounded-[8px] border-2 border-dashed border-[#CFC9BD] bg-bone/70 shadow-rest hover:bg-bone hover:border-midnight/40 hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-[0.99] active:shadow-pressed p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          data-testid="trade-in-upload-trigger"
        >
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-surface border border-line text-brass-dark">
            <UploadCloud className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-base font-medium text-midnight">
            {photos.length >= MAX_TRADE_IN_PHOTOS
              ? 'Maximum 6 photos added'
              : 'Tap to add photos from your phone or computer'}
          </span>
          <span className="text-[13px] text-ink-secondary">
            JPG, PNG, or WebP (up to 10 MB each). Photos are automatically resized for fast upload.
          </span>
        </button>

        {fieldErrors.photos ? (
          <p role="alert" className="text-[13px] font-medium text-signal-hover">
            {fieldErrors.photos}
          </p>
        ) : null}

        {photos.length > 0 ? (
          <div
            className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1"
            data-testid="trade-in-photo-previews"
          >
            {photos.map((item, idx) => (
              <div
                key={item.id}
                className="relative aspect-[4/3] rounded-[8px] overflow-hidden border border-line bg-graphite"
              >
                <img
                  src={item.previewUrl}
                  alt={`Uploaded car photo ${idx + 1}`}
                  width={400}
                  height={300}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(item.id)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="tactile-btn tactile-btn-dark absolute top-2 right-2 inline-flex items-center justify-center w-8 h-8 rounded-[6px] bg-midnight/85 text-white hover:bg-signal active:scale-95 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-[13px] text-ink-secondary">
            <Camera className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
            <span>
              Tip: Front, rear, side profile, dashboard/mileage, and engine bay give us the fastest
              valuation.
            </span>
          </p>
        )}
      </div>

      <HoneypotField value={website} onChange={setWebsite} />
      <TurnstileField onToken={handleTurnstileToken} resetSignal={resetSignal} />

      <div className="pt-1">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          disabled={submitting}
          leftIcon={submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : undefined}
          data-testid="trade-in-submit-btn"
        >
          {submitting ? 'Uploading and sending...' : 'Submit my car for valuation'}
        </Button>
      </div>

      <FormPrivacyNote />
    </form>
  );
}
