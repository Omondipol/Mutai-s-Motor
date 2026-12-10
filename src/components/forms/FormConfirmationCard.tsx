import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button, ButtonLink, WhatsAppIcon } from '../ui';

interface FormConfirmationCardProps {
  title: string;
  message: string;
  whatsAppHref?: string;
  whatsAppLabel?: string;
  onClose?: () => void;
  onReset?: () => void;
  testId?: string;
}

export function FormConfirmationCard({
  title,
  message,
  whatsAppHref,
  whatsAppLabel = 'Message Joseph on WhatsApp',
  onClose,
  onReset,
  testId = 'form-confirmation',
}: FormConfirmationCardProps) {
  return (
    <div
      className="py-5 px-2 text-center space-y-5"
      data-testid={testId}
      role="status"
      aria-live="polite"
    >
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#E8F5EE] text-[#1E7A4C]">
        <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
      </div>

      <div className="space-y-2 max-w-md mx-auto">
        <h3 className="font-heading font-semibold text-xl text-midnight">{title}</h3>
        <p className="text-[15px] text-ink-secondary leading-relaxed">{message}</p>
      </div>

      <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
        <ButtonLink
          href="/cars"
          variant="primary"
          size="lg"
          rightIcon={<ArrowRight className="w-4 h-4" />}
          onClick={onClose}
          data-testid="confirmation-browse-cars"
        >
          Keep browsing cars
        </ButtonLink>

        {whatsAppHref ? (
          <ButtonLink
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            variant="secondary"
            size="lg"
            leftIcon={<WhatsAppIcon className="w-4 h-4" />}
          >
            {whatsAppLabel}
          </ButtonLink>
        ) : null}

        {onClose ? (
          <Button type="button" variant="secondary" size="lg" onClick={onClose}>
            Close
          </Button>
        ) : onReset ? (
          <Button type="button" variant="secondary" size="lg" onClick={onReset}>
            Send another
          </Button>
        ) : null}
      </div>
    </div>
  );
}
