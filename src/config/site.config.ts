export interface NavLinkItem {
  label: string;
  href: string;
}

export interface SocialLinkItem {
  name: 'Facebook' | 'Instagram' | 'X';
  href: string;
  handle: string;
}

export interface WhyBuyPoint {
  icon: 'shield' | 'file' | 'landmark' | 'wrench';
  title: string;
  body: string;
}

export interface HandoverItem {
  id: string;
  firstName: string;
  carName: string;
  town: string;
  imageKey: string;
}

export interface CustomerReview {
  id: string;
  name: string;
  town: string;
  carBought: string;
  quote: string;
}

export const siteConfig = {
  name: 'Mutai Motors',
  owner: 'Joseph Mutai',
  tagline: 'Quality inspected vehicles in Nakuru, Kenya.',
  aboutBlurb:
    'Mutai Motors is an independent car dealer in Nakuru run by Joseph Mutai, supplying inspected used cars in Nakuru with verified logbooks and straightforward KSh pricing.',
  trustLine:
    'Every car is mechanically checked before listing, with genuine logbook verification and NTSA transfer support.',
  phone: '+254700000000',
  phoneDisplay: '+254 700 000 000',
  whatsapp: '254700000000',
  defaultWhatsAppMessage:
    'Hello Joseph, I saw Mutai Motors online and would like to enquire about your available cars in Nakuru.',
  email: 'info@mutaimotors.co.ke',
  address: '[Street], Nakuru',
  city: 'Nakuru',
  country: 'Kenya',
  coordinates: {
    lat: -0.303099,
    lng: 36.080026,
  },
  directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=-0.303099,36.080026',
  hours: {
    summary: 'Mon to Sat 8:00 to 18:00',
    weekdays: 'Monday – Saturday: 8:00 – 18:00',
    sunday: 'Sunday: Closed (viewings by appointment)',
  },
  home: {
    heroHeadline: 'Quality cars you can trust, right here in Nakuru',
    heroSupport:
      'Clean foreign and locally used cars in Nakuru, checked mechanically, priced plainly in KSh, and backed by verified logbooks.',
    heroImageKey: 'placeholders/car-front',
    heroImageAlt: 'Inspected pre-owned car on display at Mutai Motors yard in Nakuru, Kenya',
    trustFacts: [
      'Every car inspected',
      'Ownership papers checked',
      'Finance help available',
      'After-sales support',
    ],
    whyBuyPoints: [
      {
        icon: 'shield',
        title: 'Checked on real Nakuru roads',
        body: 'Before a car goes onto our yard, a mechanic checks the engine, gearbox, suspension, and tyres. You are also welcome to bring your own mechanic or book an AA Kenya inspection before paying.',
      },
      {
        icon: 'file',
        title: 'Clear paperwork, no surprises',
        body: 'We verify the original logbook, chassis number, and customs entry documents before listing any vehicle. Once you decide, we guide the NTSA TIMS transfer with you until the logbook is in your name.',
      },
      {
        icon: 'landmark',
        title: 'Straightforward finance and trade-ins',
        body: 'If you are buying through bank asset finance or a Sacco loan, we prepare the pro-forma invoice and inspection papers promptly. We also take clean trade-ins at honest market value.',
      },
      {
        icon: 'wrench',
        title: 'Support after you drive away',
        body: 'Buying a car is the start of the relationship, not the end. We stay reachable on phone and WhatsApp for routine service referrals, genuine parts contacts, and insurance renewals in Nakuru.',
      },
    ] as WhyBuyPoint[],
    handovers: [
      {
        id: 'handover-1',
        firstName: 'Peter',
        carName: '2019 Toyota Harrier',
        town: 'Nakuru',
        imageKey: 'placeholders/car-front',
      },
      {
        id: 'handover-2',
        firstName: 'Grace',
        carName: '2017 Mazda CX-5',
        town: 'Naivasha',
        imageKey: 'placeholders/car-rear',
      },
      {
        id: 'handover-3',
        firstName: 'Samuel',
        carName: '2019 Toyota Hilux',
        town: 'Eldoret',
        imageKey: 'placeholders/car-front',
      },
      {
        id: 'handover-4',
        firstName: 'Wanjiku',
        carName: '2016 Honda Fit Hybrid',
        town: 'Nakuru',
        imageKey: 'placeholders/car-interior',
      },
    ] as HandoverItem[],
    googleRating: {
      score: '4.9',
      outOf: '5',
      countLabel: 'Based on 48 customer reviews (placeholder)',
    },
    reviews: [
      {
        id: 'review-1',
        name: 'Daniel Kiprotich',
        town: 'Nakuru',
        carBought: '2018 Toyota Fielder Hybrid',
        quote:
          'Joseph let my mechanic check the car for over an hour without rushing us. The mileage matched the auction sheet and TIMS transfer took two days.',
      },
      {
        id: 'review-2',
        name: 'Mercy Wambui',
        town: 'Naivasha',
        carBought: '2017 Nissan X-Trail',
        quote:
          'I traded in my old Demio for an X-Trail. The valuation was fair, everything was explained in plain language, and there were no hidden fees at handover.',
      },
      {
        id: 'review-3',
        name: 'Brian Ochieng',
        town: 'Kericho',
        carBought: '2019 Toyota Hilux Double Cab',
        quote:
          'Drove from Kericho after confirming photos on WhatsApp. The pickup looked exactly like the videos sent, tyres were solid, and bank finance papers were ready on arrival.',
      },
    ] as CustomerReview[],
  },
  navLinks: [
    { label: 'Cars', href: '/cars' },
    { label: 'Sell or trade in', href: '/sell' },
    { label: 'Finance', href: '/finance' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ] as NavLinkItem[],
  socialLinks: [
    {
      name: 'Facebook',
      href: 'https://facebook.com/mutaimotors',
      handle: '@mutaimotors',
    },
    {
      name: 'Instagram',
      href: 'https://instagram.com/mutaimotors',
      handle: '@mutaimotors',
    },
    {
      name: 'X',
      href: 'https://x.com/mutaimotors',
      handle: '@mutaimotors',
    },
  ] as SocialLinkItem[],
} as const;
