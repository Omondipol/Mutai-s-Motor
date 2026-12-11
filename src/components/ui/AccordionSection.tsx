import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/format';
import { Card } from './Card';

interface AccordionSectionProps {
  title: string;
  headerLeading?: React.ReactNode;
  headerBadge?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  testId?: string;
  toggleTestId?: string;
}

export function AccordionSection({
  title,
  headerLeading,
  headerBadge,
  defaultOpen = true,
  children,
  className,
  testId,
  toggleTestId,
}: AccordionSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const panelId = useId();
  const headingId = useId();

  return (
    <Card
      padding="md"
      className={cn(className)}
      data-testid={testId}
      data-open={isOpen ? 'true' : 'false'}
    >
      <div className={cn(isOpen && 'pb-3 border-b border-line transition-colors duration-200')}>
        <button
          id={headingId}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-controls={panelId}
          data-testid={toggleTestId}
          className="group w-full flex items-center justify-between gap-3 text-left min-h-[44px] rounded-[6px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        >
          <span className="flex items-center gap-2 min-w-0">
            {headerLeading}
            <h2 className="font-heading font-semibold text-lg text-midnight group-hover:text-signal transition-colors duration-150">
              {title}
            </h2>
          </span>

          <span className="flex items-center gap-2.5 shrink-0">
            {headerBadge}
            <span className="inline-flex items-center justify-center w-8 h-8 lg:w-7 lg:h-7 rounded-[6px] border border-line bg-bone/70 text-ink-secondary group-hover:border-midnight/40 group-hover:text-midnight transition-colors duration-150">
              <ChevronDown
                className="mm-accordion-chevron w-4 h-4 shrink-0"
                aria-hidden="true"
              />
            </span>
          </span>
        </button>
      </div>

      <div
        id={panelId}
        role="region"
        aria-labelledby={headingId}
        aria-hidden={!isOpen}
        className="mm-accordion-panel"
      >
        <div className="mm-accordion-inner">
          <div className={cn('mm-accordion-body', isOpen ? 'pt-4' : 'pt-4 pointer-events-none')}>
            {children}
          </div>
        </div>
      </div>
    </Card>
  );
}
