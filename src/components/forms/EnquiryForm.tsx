import React, { useCallback, useEffect, useState } from 'react';
import { CarFront, Loader2 } from 'lucide-react';
import type { EnquirySource } from '../../db/schema';
import { submitEnquiry } from '../../lib/form-api';
import { enquiryFormSchema, extractFriendlyZodErrors } from '../../lib/form-schemas';
import { buildWhatsAppUrl, formatPrice } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { Button, Input, Textarea } from '../ui';
import { FormConfirmationCard } from './FormConfirmationCard';
import { FormPrivacyNote } from './FormPrivacyNote';
import { HoneypotField, TurnstileField } from './TurnstileField';

export interface EnquiryFormProps {
  carSlug?: string;
  carTitle?: string;
  carPrice?: number;
  source?: EnquirySource;
  defaultMessage?: string;
  onCancel?: () => void;
  onSuccessClose?: () => void;
  submitLabel?: string;
}

export function EnquiryForm({
  carSlug = '',
  carTitle = '',
  carPrice,
  source = 'enquiry',
  defaultMessage,
  onCancel,
  onSuccessClose,
  submitLabel = 'Send enquiry',
}: EnquiryFormProps) {
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;

  const computedDefaultMessage =
    defaultMessage ??
    (carTitle
      ? `Hello ${ownerFirst}, I would like more details about the ${carTitle}${
          carPrice ? ` (${formatPrice(carPrice)})` : ''
        }. Is it still available for viewing in ${settings.city}?`
      : '');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(computedDefaultMessage);
  const [website, setWebsite] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [resetSignal, setResetSignal] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const prevDefaultRef = React.useRef(computedDefaultMessage);
  useEffect(() => {
    setMessage((current) => {
      if (current === prevDefaultRef.current || current === '') {
        prevDefaultRef.current = computedDefaultMessage;
        return computedDefaultMessage;
      }
      prevDefaultRef.current = computedDefaultMessage;
      return current;
    });
  }, [computedDefaultMessage]);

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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const payload = {
      carSlug,
      carTitle,
      name,
      phone,
      email,
      message,
      source,
      turnstileToken,
      website,
    };

    const parsed = enquiryFormSchema.safeParse(payload);
    if (!parsed.success) {
      const friendly = extractFriendlyZodErrors(parsed.error);
      setFieldErrors(friendly.fieldErrors);
      setFormError(friendly.summary);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const result = await submitEnquiry(parsed.data);
    setSubmitting(false);

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {});
      setFormError(
        result.error ??
          `We could not send your message just now. Please try again or reach ${ownerFirst} on WhatsApp.`,
      );
      setResetSignal((n) => n + 1);
      return;
    }

    setConfirmationMessage(
      result.confirmationMessage ??
        'We have received your enquiry. We will call you within a few hours during opening times.',
    );
  };

  const handleReset = () => {
    setName('');
    setPhone('');
    setEmail('');
    setMessage(computedDefaultMessage);
    setWebsite('');
    setFieldErrors({});
    setFormError(null);
    setConfirmationMessage(null);
    setResetSignal((n) => n + 1);
  };

  if (confirmationMessage) {
    const waText = carTitle
      ? `Hello ${ownerFirst}, I just sent an enquiry on ${settings.name} about the ${carTitle}. My name is ${name.trim()}.`
      : `Hello ${ownerFirst}, I just sent a message on the ${settings.name} website. My name is ${name.trim()}.`;

    return (
      <FormConfirmationCard
        title="Message received — asante"
        message={confirmationMessage}
        whatsAppHref={buildWhatsAppUrl(waText, settings.whatsapp)}
        whatsAppLabel="Follow up on WhatsApp"
        onClose={onSuccessClose}
        onReset={onSuccessClose ? undefined : handleReset}
        testId="modal-submission-success"
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 relative"
      noValidate
      data-testid="enquiry-form"
    >
      {formError ? (
        <div
          role="alert"
          data-testid="enquiry-form-error"
          className="rounded-[8px] border border-signal/30 bg-signal/5 px-4 py-3 text-sm text-signal"
        >
          {formError}
        </div>
      ) : null}

      {carTitle ? (
        <div
          className="rounded-[8px] bg-bone border border-line px-3.5 py-3 flex items-center gap-3"
          data-testid="enquiry-car-prefill"
        >
          <CarFront className="w-5 h-5 text-brass-dark shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-secondary">Enquiring about</p>
            <p className="text-sm font-heading font-semibold text-midnight truncate">
              {carTitle}
              {carPrice ? ` — ${formatPrice(carPrice)}` : ''}
            </p>
          </div>
        </div>
      ) : null}

      <Input
        label="Your name"
        name="name"
        autoComplete="name"
        placeholder="e.g. David Kamau"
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
        hint="Kenyan mobile or landline number (07XX, 01XX, or +254)"
        value={phone}
        onChange={(e) => {
          setPhone(e.target.value);
          clearFieldError('phone');
        }}
        error={fieldErrors.phone}
        required
        data-testid="modal-input-phone"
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
        data-testid="enquiry-input-email"
      />

      <Textarea
        label="Message"
        name="message"
        rows={4}
        placeholder="Ask about mileage, inspection, trade-in, or bank finance..."
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          clearFieldError('message');
        }}
        error={fieldErrors.message}
        required
        data-testid="enquiry-input-message"
      />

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
          {submitting ? 'Sending...' : submitLabel}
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
