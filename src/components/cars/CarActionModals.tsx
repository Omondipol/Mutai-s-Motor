import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { SeedCar } from '../../db/seed-data';
import { formatPrice } from '../../lib/format';
import { EnquiryForm } from '../forms/EnquiryForm';
import { TestDriveForm } from '../forms/TestDriveForm';

export type CarActionModalMode = 'enquiry' | 'test-drive' | null;

interface CarActionModalsProps {
  mode: CarActionModalMode;
  car: SeedCar;
  pageUrl: string;
  onClose: () => void;
}

export function CarActionModals({ mode, car, onClose }: CarActionModalsProps) {
  const title = `${car.year} ${car.make} ${car.model}`;

  useEffect(() => {
    if (!mode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, onClose]);

  if (!mode || typeof document === 'undefined') return null;

  const isTestDrive = mode === 'test-drive';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isTestDrive ? 'Book a test drive' : 'Enquire about this car'}
      data-testid={isTestDrive ? 'test-drive-modal' : 'enquiry-modal'}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-6"
    >
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="absolute inset-0 bg-midnight/70 cursor-pointer animate-scrim-in"
      />

      <div className="relative z-10 w-full sm:max-w-lg max-h-[92dvh] bg-surface rounded-t-[16px] sm:rounded-[8px] border border-line shadow-header flex flex-col overflow-hidden animate-sheet-up sm:animate-modal-pop">
        {/* Header */}
        <div className="px-5 py-4 bg-midnight text-bone border-b border-line-dark flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-heading font-semibold text-lg text-white">
              {isTestDrive ? 'Book a test drive' : 'Enquire about this car'}
            </h2>
            <p className="mt-0.5 text-xs text-steel truncate">
              {title} · {formatPrice(car.price)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="inline-flex items-center justify-center w-11 h-11 rounded-[8px] text-bone hover:bg-graphite active:scale-95 transition-transform duration-150 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {isTestDrive ? (
            <TestDriveForm
              initialCarSlug={car.slug}
              lockCarSelection
              onCancel={onClose}
              onSuccessClose={onClose}
            />
          ) : (
            <EnquiryForm
              carSlug={car.slug}
              carTitle={title}
              carPrice={car.price}
              source="enquiry"
              onCancel={onClose}
              onSuccessClose={onClose}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
