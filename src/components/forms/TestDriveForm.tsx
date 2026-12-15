import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Loader2 } from 'lucide-react';
import { useLiveCars } from '../../lib/live-cars';
import { useSiteSettings } from '../../lib/live-site-settings';
import { submitTestDrive } from '../../lib/form-api';
import {
  TEST_DRIVE_TIME_OPTIONS,
  createTestDriveSchema,
  extractFriendlyZodErrors,
  getNairobiTodayIso,
  getNextAvailableTestDriveDate,
  validateTestDriveDate,
  type TestDriveTimeSlot,
} from '../../lib/form-schemas';
import { buildWhatsAppUrl, formatPrice } from '../../lib/format';
import { Button, Input, Select } from '../ui';
import { FormConfirmationCard } from './FormConfirmationCard';
import { FormPrivacyNote } from './FormPrivacyNote';
import { HoneypotField, TurnstileField } from './TurnstileField';

export interface TestDriveFormProps {
  initialCarSlug?: string;
  lockCarSelection?: boolean;
  onCancel?: () => void;
  onSuccessClose?: () => void;
}

export function TestDriveForm({
  initialCarSlug = '',
  lockCarSelection = false,
  onCancel,
  onSuccessClose,
}: TestDriveFormProps) {
  const { cars } = useLiveCars();
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const selectableCars = useMemo(
    () => cars.filter((c) => c.status !== 'sold'),
    [cars],
  );

  const carOptions = useMemo(
    () =>
      selectableCars.map((c) => ({
        value: c.slug,
        label: `${c.year} ${c.make} ${c.model} — ${formatPrice(c.price)}`,
      })),
    [selectableCars],
  );

  const manualSelectionRef = useRef(false);
  const [carSlug, setCarSlug] = useState<string>(() => {
    if (initialCarSlug && selectableCars.some((c) => c.slug === initialCarSlug)) {
      return initialCarSlug;
    }
    return selectableCars[0]?.slug ?? '';
  });

  useEffect(() => {
    manualSelectionRef.current = false;
  }, [initialCarSlug]);

  useEffect(() => {
    if (
      initialCarSlug &&
      !manualSelectionRef.current &&
      selectableCars.some((c) => c.slug === initialCarSlug) &&
      carSlug !== initialCarSlug
    ) {
      setCarSlug(initialCarSlug);
      return;
    }
    if (!carSlug && selectableCars.length > 0) {
      setCarSlug(selectableCars[0].slug);
    }
  }, [initialCarSlug, selectableCars, carSlug]);
  const [preferredDate, setPreferredDate] = useState<string>(() => getNextAvailableTestDriveDate());
  const [preferredTime, setPreferredTime] = useState<TestDriveTimeSlot>(
    TEST_DRIVE_TIME_OPTIONS[0].value as TestDriveTimeSlot,
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [resetSignal, setResetSignal] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const selectedCar = useMemo(
    () => selectableCars.find((c) => c.slug === carSlug) ?? null,
    [selectableCars, carSlug],
  );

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

  const handleDateChange = (nextDate: string) => {
    setPreferredDate(nextDate);
    if (!nextDate) {
      setFieldErrors((prev) => ({ ...prev, preferredDate: 'Please choose a preferred date.' }));
      return;
    }
    const check = validateTestDriveDate(nextDate);
    if (!check.valid) {
      setFieldErrors((prev) => ({
        ...prev,
        preferredDate: check.message ?? 'Please pick a day from Monday to Saturday.',
      }));
    } else {
      clearFieldError('preferredDate');
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const schema = createTestDriveSchema();
    const parsed = schema.safeParse({
      carSlug,
      preferredDate,
      preferredTime,
      name,
      phone,
      turnstileToken,
      website,
    });

    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      setFieldErrors(friendly.fieldErrors);
      setFormError(friendly.summary);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const result = await submitTestDrive(parsed.data);
    setSubmitting(false);

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {});
      setFormError(
        result.error ??
          `We could not submit your test drive booking right now. Please try again or call ${ownerFirst}.`,
      );
      setResetSignal((n) => n + 1);
      return;
    }

    setConfirmationMessage(
      result.confirmationMessage ??
        'Your test drive request is in. We will call you within a few hours during opening times to confirm your slot.',
    );
  };

  const handleReset = () => {
    setPreferredDate(getNextAvailableTestDriveDate());
    setPreferredTime(TEST_DRIVE_TIME_OPTIONS[0].value as TestDriveTimeSlot);
    setName('');
    setPhone('');
    setWebsite('');
    setFieldErrors({});
    setFormError(null);
    setConfirmationMessage(null);
    setResetSignal((n) => n + 1);
  };

  if (confirmationMessage) {
    const carName = selectedCar
      ? `${selectedCar.year} ${selectedCar.make} ${selectedCar.model}`
      : 'a car in stock';
    const waText = `Hello ${ownerFirst}, I just booked a test drive for the ${carName} on ${preferredDate} (${preferredTime}). My name is ${name.trim()}.`;

    return (
      <FormConfirmationCard
        title="Test drive slot noted"
        message={confirmationMessage}
        whatsAppHref={buildWhatsAppUrl(waText, settings.whatsapp)}
        whatsAppLabel="Confirm on WhatsApp"
        onClose={onSuccessClose}
        onReset={onSuccessClose ? undefined : handleReset}
        testId="test-drive-confirmation"
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 relative"
      noValidate
      data-testid="test-drive-form"
    >
      {formError ? (
        <div
          role="alert"
          data-testid="test-drive-form-error"
          className="rounded-[8px] border border-signal/30 bg-signal/5 px-4 py-3 text-sm text-signal"
        >
          {formError}
        </div>
      ) : null}

      {lockCarSelection && selectedCar ? (
        <div className="rounded-[8px] bg-bone border border-line px-3.5 py-3">
          <p className="text-xs font-medium text-ink-secondary">Selected vehicle</p>
          <p className="text-sm font-heading font-semibold text-midnight">
            {selectedCar.year} {selectedCar.make} {selectedCar.model} —{' '}
            {formatPrice(selectedCar.price)}
          </p>
        </div>
      ) : (
        <Select
          label="Choose a car"
          name="carSlug"
          value={carSlug}
          onChange={(e) => {
            manualSelectionRef.current = true;
            setCarSlug(e.target.value);
            clearFieldError('carSlug');
          }}
          options={carOptions}
          error={fieldErrors.carSlug}
          required
          data-testid="test-drive-car-select"
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Preferred date"
          name="preferredDate"
          type="date"
          min={getNairobiTodayIso()}
          value={preferredDate}
          onChange={(e) => handleDateChange(e.target.value)}
          hint="Monday to Saturday (closed Sundays)"
          error={fieldErrors.preferredDate}
          required
          data-testid="modal-input-date"
        />

        <Select
          label="Preferred time slot"
          name="preferredTime"
          value={preferredTime}
          onChange={(e) => {
            setPreferredTime(e.target.value as TestDriveTimeSlot);
            clearFieldError('preferredTime');
          }}
          options={TEST_DRIVE_TIME_OPTIONS}
          error={fieldErrors.preferredTime}
          required
          data-testid="modal-input-time"
        />
      </div>

      <Input
        label="Your name"
        name="name"
        autoComplete="name"
        placeholder="e.g. Grace Njeri"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          clearFieldError('name');
        }}
        error={fieldErrors.name}
        required
        data-testid="modal-input-name"
      />

      <Input
        label="Phone number"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="e.g. 0712 345 678"
        hint="Kenyan mobile number so we can confirm your slot"
        value={phone}
        onChange={(e) => {
          setPhone(e.target.value);
          clearFieldError('phone');
        }}
        error={fieldErrors.phone}
        required
        data-testid="modal-input-phone"
      />

      <div className="rounded-[8px] bg-bone border border-line px-3.5 py-3 flex items-start gap-2.5 text-[13px] text-ink-secondary">
        <Calendar className="w-4 h-4 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Yard hours: {settings.hours.summary} at {settings.address}, {settings.country}.
          Please bring a valid Kenyan driving licence for the road test.
        </span>
      </div>

      <HoneypotField value={website} onChange={setWebsite} />
      <TurnstileField onToken={handleTurnstileToken} resetSignal={resetSignal} />

      <div className="pt-2 flex flex-col sm:flex-row gap-3">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          disabled={submitting}
          leftIcon={submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : undefined}
          data-testid="modal-submit-btn"
        >
          {submitting ? 'Booking...' : 'Book test drive'}
        </Button>

        {onCancel ? (
          <Button type="button" variant="secondary" size="lg" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>

      <FormPrivacyNote />
    </form>
  );
}
