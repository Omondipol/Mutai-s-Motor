import React from 'react';
import {
  CarFront,
  CheckCircle2,
  Inbox,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { AppLink } from '../../lib/router';
import { ButtonLink, Card } from '../ui';

const HELP_GUIDES = [
  {
    icon: CarFront,
    title: 'How to add a new car',
    steps: [
      'Tap "Cars" in the menu, then tap the red "Add a new car" button.',
      'Step 1 (Basics): Enter the make, model, year, and price in KSh. The website link fills in automatically.',
      'Step 2 (Photos): Tap "Add photos from camera roll" to select several photos at once. Tap "Set as cover" on the best front photo.',
      'Steps 3 to 5: Fill in the mileage, fuel, transmission, colour, tick the inspection items checked, and write a short honest description.',
      'Tap "Publish car". The car appears on the Mutai Motors website straight away.',
    ],
  },
  {
    icon: CheckCircle2,
    title: 'How to mark a car as reserved or sold',
    steps: [
      'Open "Cars" and find the vehicle using the search box at the top.',
      'Tap "Mark reserved" if a buyer has paid a deposit and you are holding the car.',
      'Tap "Mark sold" once the sale is complete. Today\'s sold date is saved automatically and the car moves out of available stock.',
      'If a buyer changes their mind, simply tap "Mark available" to put it back on sale.',
      'Only use "Delete" if a listing was created by mistake — sold cars are better kept as "Sold".',
    ],
  },
  {
    icon: Tag,
    title: 'How to lower a price (Price drop badge)',
    steps: [
      'Open "Cars" and tap "Edit" on the car whose price you want to reduce.',
      'Type the new lower price in KSh on Step 1 (Basics). You will see a notice confirming the Price drop badge will turn on automatically.',
      'Jump to Step 5 (Description) and tap "Save changes". The old price now appears crossed out next to the new price.',
      'To remove the Price drop badge later, tap "Remove price drop" on the car in the Cars list, or use the button inside Step 1.',
    ],
  },
  {
    icon: Inbox,
    title: 'How to reply to enquiries, test drives, and trade-ins',
    steps: [
      'Open "Inbox" and pick one of the three tabs: Enquiries, Test drives, or Trade-ins.',
      'Tap the red "Reply on WhatsApp" button to message the customer straight away with the car details already typed in, or tap "Call".',
      'Change the status dropdown from "New" to "Contacted" once you have spoken to them, and to "Closed" when finished.',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Staying safe on your phone',
    steps: [
      'Sign in using a 6-digit one-time passcode sent to your email (via Cloudflare Zero Trust Access or Resend email OTP) or your password.',
      'Only share staff logins with trusted Mutai Motors team members. The owner can add or remove up to two staff accounts under "Team".',
      'If someone enters the wrong password or passcode five times in a row, sign-in pauses automatically for 15 minutes to keep the site safe.',
      'Tap "Log out" in the top right if you ever sign in on a shared phone or computer.',
    ],
  },
];

export function AdminHelpView() {
  return (
    <div className="space-y-6 max-w-3xl" data-testid="admin-help-view">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-brass-dark">
            Quick guide
          </p>
          <h1 className="font-heading font-semibold text-2xl sm:text-3xl text-midnight tracking-[-0.02em] mt-1">
            Admin help
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Plain steps for the everyday jobs on Mutai Motors.
          </p>
        </div>

        <ButtonLink
          href="/admin/cars/new"
          variant="primary"
          size="lg"
          className="min-h-[46px] self-start sm:self-auto"
        >
          Add a new car
        </ButtonLink>
      </div>

      <div className="space-y-4">
        {HELP_GUIDES.map((guide) => {
          const Icon = guide.icon;
          return (
            <Card key={guide.title} className="p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-bone border border-line text-brass-dark shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  {guide.title}
                </h2>
              </div>

              <ol className="space-y-2 pl-5 list-decimal text-sm text-midnight leading-relaxed">
                {guide.steps.map((step, idx) => (
                  <li key={idx} className="pl-1">
                    {step}
                  </li>
                ))}
              </ol>
            </Card>
          );
        })}
      </div>

      <div className="pt-2">
        <AppLink
          href="/admin"
          className="text-sm font-semibold text-signal hover:underline"
        >
          Back to dashboard
        </AppLink>
      </div>
    </div>
  );
}
