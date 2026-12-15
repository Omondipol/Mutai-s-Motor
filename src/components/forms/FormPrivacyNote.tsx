import React from 'react';
import { AppLink } from '../../lib/router';

export function FormPrivacyNote() {
  return (
    <p
      className="text-xs text-ink-secondary leading-relaxed"
      data-testid="form-privacy-note"
    >
      By sending this you agree to our{' '}
      <AppLink
        href="/privacy"
        className="font-medium text-midnight underline decoration-line hover:text-signal hover:decoration-signal"
      >
        Privacy Policy
      </AppLink>
      .
    </p>
  );
}
