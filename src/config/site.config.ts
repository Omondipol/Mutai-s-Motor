export interface NavLinkItem {
  label: string;
  href: string;
}

export interface SocialLinkItem {
  name: 'Facebook' | 'Instagram' | 'X';
  href: string;
  handle: string;
}

export const siteConfig = {
  name: 'Mutai Motors',
  owner: 'Joseph Mutai',
  tagline: 'Quality inspected vehicles in Nakuru, Kenya.',
  aboutBlurb:
    'Run by Joseph Mutai in Nakuru, Mutai Motors supplies clean, thoroughly inspected pre-owned cars with verified logbooks and straightforward pricing across Kenya.',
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
  hours: {
    summary: 'Mon to Sat 8:00 to 18:00',
    weekdays: 'Monday – Saturday: 8:00 – 18:00',
    sunday: 'Sunday: Closed (viewings by appointment)',
  },
  navLinks: [
    { label: 'Cars', href: '/cars' },
    { label: 'Sell or trade in', href: '/sell-or-trade-in' },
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
