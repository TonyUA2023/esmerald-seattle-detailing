/**
 * Search keywords for each service, derived from the package name. Used in page
 * titles, headings and metadata so every package page targets the terms people
 * actually type ("interior car detailing seattle", "hand car wash seattle"…).
 */
export interface ServiceKeywordSet {
  /** e.g. "interior car detailing" — used in H2s and copy */
  primary: string;
  /** related search phrases */
  related: string[];
}

const RULES: { test: RegExp; set: ServiceKeywordSet }[] = [
  {
    test: /ceramic/i,
    set: { primary: 'ceramic coating', related: ['ceramic coating', 'car ceramic coating', 'paint protection coating', 'ceramic car coating cost'] },
  },
  {
    test: /polish|correction|swirl/i,
    set: { primary: 'paint correction', related: ['paint correction', 'car polishing', 'swirl mark removal', 'scratch removal'] },
  },
  {
    test: /interior/i,
    set: { primary: 'interior car detailing', related: ['interior car detailing', 'car interior cleaning', 'car upholstery cleaning', 'car seat shampoo', 'car odor removal'] },
  },
  {
    test: /exterior/i,
    set: { primary: 'exterior car detailing', related: ['exterior car detailing', 'hand car wash', 'car wash and wax', 'clay bar treatment'] },
  },
  {
    test: /full|complete|premium|signature/i,
    set: { primary: 'full car detailing', related: ['full car detail', 'complete car detailing', 'interior and exterior car detailing', 'car detailing packages'] },
  },
];

export function serviceKeywords(packageName: string): ServiceKeywordSet {
  return RULES.find((r) => r.test.test(packageName))?.set ?? { primary: 'mobile car detailing', related: ['mobile car detailing', 'car detailing near me'] };
}

/** Keyword list for metadata: "<term> seattle", "<term> near me", "mobile <term> bellevue"… */
export function serviceKeywordList(packageName: string): string[] {
  const k = serviceKeywords(packageName);
  return [
    `${packageName.toLowerCase()} seattle`,
    ...k.related.map((r) => `${r} seattle`),
    `mobile ${k.primary} seattle`,
    `${k.primary} near me`,
    `${k.primary} bellevue`,
    `${k.primary} redmond`,
    `${k.primary} kirkland`,
  ];
}
