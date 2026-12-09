export interface AboutFact {
  labelKey: string;
  valueKey: string;
}

export interface AboutLink {
  labelKey: string;
  href: string;
  external: boolean;
}

export interface AboutProfile {
  /** File path relative to public/, e.g. 'images/avatar.jpg'; empty uses initials. */
  avatarPath: string;
  initials: string;
  nameKey: string;
  roleKey: string;
  bioKey: string;
  facts: readonly AboutFact[];
  links: readonly AboutLink[];
}

/** Replace these placeholders when the profile is ready to publish. */
export const aboutProfile: AboutProfile = Object.freeze({
  avatarPath: 'avatar.png',
  initials: 'YN',
  nameKey: 'about.name',
  roleKey: 'about.role',
  bioKey: 'about.bio',
  facts: [
    { labelKey: 'about.fact.location', valueKey: 'about.fact.location.value' },
    { labelKey: 'about.fact.focus', valueKey: 'about.fact.focus.value' },
    { labelKey: 'about.fact.timezone', valueKey: 'about.fact.timezone.value' },
  ],
  links: [
    {
      labelKey: 'about.link.github',
      href: 'https://github.com/ExplodingKonjac',
      external: true,
    },
    {
      labelKey: 'about.link.email',
      href: 'mailto:you@example.com',
      external: false,
    },
    {
      labelKey: 'about.link.website',
      href: 'https://example.com',
      external: true,
    },
  ],
});
