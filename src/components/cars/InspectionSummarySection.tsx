import React from 'react';
import { CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import type { CarInspection } from '../../db/schema';
import { getInspectionChecklist } from '../../lib/car-detail-helpers';
import { Card } from '../ui';

interface InspectionSummarySectionProps {
  inspection: CarInspection;
}

export function InspectionSummarySection({ inspection }: InspectionSummarySectionProps) {
  const summary = getInspectionChecklist(inspection);

  return (
    <Card padding="md" className="space-y-4" data-testid="inspection-summary">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-brass-dark shrink-0" aria-hidden="true" />
          <h2 className="font-heading font-semibold text-lg text-midnight">Inspection summary</h2>
        </div>

        <span className="text-xs font-medium text-midnight bg-bone border border-line px-2.5 py-1 rounded-[6px] tabular-nums">
          {summary.passedCount} of {summary.totalCount} checked
        </span>
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5">
        {summary.items.map((item) => (
          <li key={item.key} className="flex items-center gap-2 text-sm">
            {item.checked ? (
              <CheckCircle2
                className="w-4 h-4 text-[#1E7A4C] shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Clock className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
            )}
            <span className={item.checked ? 'text-midnight font-medium' : 'text-ink-secondary'}>
              {item.label}
              {!item.checked ? ' (pending on arrival)' : ''}
            </span>
          </li>
        ))}
      </ul>

      {summary.inspectedBy || summary.inspectedAtFormatted ? (
        <p className="pt-3 border-t border-line text-xs text-ink-secondary">
          {summary.inspectedBy ? `Inspected by ${summary.inspectedBy}` : 'Vehicle inspected'}
          {summary.inspectedAtFormatted ? ` on ${summary.inspectedAtFormatted}` : ''}. You are
          welcome to bring your own mechanic or book an AA Kenya check before paying.
        </p>
      ) : null}
    </Card>
  );
}
