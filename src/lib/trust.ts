/**
 * Social proof shown across the site (hero, reviews section).
 * Defaults are the numbers already published on the site; set the env vars
 * to your current Google Business Profile values when they change.
 */
export const GOOGLE_RATING = process.env.NEXT_PUBLIC_GOOGLE_RATING || '4.9';
export const GOOGLE_REVIEW_COUNT = process.env.NEXT_PUBLIC_GOOGLE_REVIEW_COUNT || '88';
export const GOOGLE_REVIEWS_URL = process.env.NEXT_PUBLIC_GOOGLE_BUSINESS_URL || '';
