import React from 'react';
import { ArrowRight } from 'lucide-react';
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
      <div className="relative inline-flex items-center justify-center w-14 h-14">
        <span
          aria-hidden="true"
          className="mm-success-halo pointer-events-none absolute inset-0 rounded-full border-2 border-[#1E7A4C]/45"
        />
        <span
          aria-hidden="true"
          data-testid="success-tick-icon"
          className="mm-success-badge-pop inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#E8F5EE] text-[#1E7A4C] border border-[#1E7A4C]/15 shadow-rest"
        >
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className="w-8 h-8"
            aria-hidden="true"
          >
            <circle
              cx="16"
              cy="16"
              r="12"
              stroke="currentColor"
              strokeWidth="2"
              strokeOpacity="0.22"
            />
            <path
              d="M10.2 16.4L14.2 20.4L22 12.2"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="mm-success-tick-stroke"
            />
          </svg>
        </span>
      </div>

      <div className="mm-confirm-copy space-y-2 max-w-md mx-auto">
        <h3 className="font-heading font-semibold text-xl text-midnight">{title}</h3>
        <p className="text-[15px] text-ink-secondary leading-relaxed">{message}</p>
      </div>

      <div className="mm-confirm-actions pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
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
