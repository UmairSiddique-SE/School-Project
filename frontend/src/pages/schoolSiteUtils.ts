export interface PublicSchoolClass {
  id: string;
  name: string;
  numeric: number | null;
  subjects?: string[];
}

export interface PublicSchoolAnnouncement {
  id: string;
  title: string;
  content: string;
  publishedAt: string | Date;
}

export interface PublicSchoolData {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  heroImageUrl?: string | null;
  headerImageUrl?: string | null;
  themeColor?: string | null;
  accentColor?: string | null;
  websiteTagline?: string | null;
  newsText?: string | null;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  mapsUrl?: string | null;
  mission?: string | null;
  vision?: string | null;
  principalName?: string | null;
  principalMessage?: string | null;
  galleryUrls?: string[] | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  website?: string | null;
  isActive: boolean;
  classes?: PublicSchoolClass[] | null;
  facilities?: string[] | null;
  announcements?: PublicSchoolAnnouncement[] | null;
}

export interface PublicSchoolSections {
  about: boolean;
  principal: boolean;
  academics: boolean;
  facilities: boolean;
  gallery: boolean;
  news: boolean;
  contact: boolean;
}

export interface SchoolSeoContent {
  title: string;
  description: string;
  image?: string;
}

const textValue = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

export function safeImageUrl(value: unknown): string | null {
  const candidate = textValue(value);
  if (!candidate) return null;
  if (candidate.startsWith('//')) return `https:${candidate}`;
  if (candidate.startsWith('/') && !candidate.startsWith('//')) return candidate;

  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? candidate : null;
  } catch {
    return null;
  }
}

export function safeExternalUrl(value: unknown): string | null {
  const raw = textValue(value);
  if (!raw) return null;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export function getSchoolGallery(school?: PublicSchoolData | null): string[] {
  const rawUrls = Array.isArray(school?.galleryUrls) ? school.galleryUrls : [];
  return [...new Set(rawUrls.map(safeImageUrl).filter((url): url is string => Boolean(url)))].slice(0, 8);
}

export function getSchoolHeroSlides(school?: PublicSchoolData | null): string[] {
  if (!school) return [];
  return [...new Set([
    safeImageUrl(school.heroImageUrl),
    safeImageUrl(school.headerImageUrl),
    ...getSchoolGallery(school),
  ].filter((url): url is string => Boolean(url)))];
}

export function getPublicAnnouncements(school?: PublicSchoolData | null): PublicSchoolAnnouncement[] {
  const rawItems = Array.isArray(school?.announcements) ? school.announcements : [];
  return rawItems
    .filter((item) => textValue(item?.title) && textValue(item?.content))
    .slice(0, 6);
}

export function getSchoolLocation(school?: PublicSchoolData | null): string {
  if (!school) return '';
  const addressAndCity = [school.address, school.city].map(textValue).filter(Boolean);
  if (!addressAndCity.length) return '';
  const country = textValue(school.country);
  return [...addressAndCity, country].filter(Boolean).join(', ');
}

export function getSchoolSections(school?: PublicSchoolData | null): PublicSchoolSections {
  const classes = Array.isArray(school?.classes) ? school.classes : [];
  const facilities = Array.isArray(school?.facilities) ? school.facilities : [];
  const announcements = getPublicAnnouncements(school);
  const location = getSchoolLocation(school);
  const hasPhone = Boolean(getPhoneHref(school?.phone));
  const hasEmail = Boolean(getEmailAddress(school?.email));

  return {
    about: Boolean(textValue(school?.mission) || textValue(school?.vision)),
    principal: Boolean(textValue(school?.principalMessage)),
    academics: classes.some((item) => textValue(item?.name)),
    facilities: facilities.some((item) => textValue(item)),
    gallery: getSchoolGallery(school).length > 0,
    news: announcements.length > 0,
    contact: Boolean(location || hasPhone || hasEmail || safeExternalUrl(school?.mapsUrl)),
  };
}

export function getPhoneHref(value: unknown): string | null {
  const raw = textValue(value);
  const digitsAndPlus = raw.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return /\d/.test(digitsAndPlus) ? `tel:${digitsAndPlus}` : null;
}

export function getEmailAddress(value: unknown): string | null {
  const candidate = textValue(value);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate) ? candidate : null;
}

export function getSchoolInitials(name: string): string {
  const words = textValue(name).split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? '').join('') || 'S';
}

export function getSchoolPortalUrl(slug: string, role: 'school_admin' | 'teacher' | 'student'): string {
  return `/${encodeURIComponent(slug)}/login?role=${role}`;
}

export function getSchoolSeoContent(school: PublicSchoolData): SchoolSeoContent {
  const location = getSchoolLocation(school);
  const descriptionParts = [...new Set([
    textValue(school.websiteTagline),
    textValue(school.heroSubtitle),
    textValue(school.mission),
    location,
  ].filter(Boolean))];
  const description = (descriptionParts.join(' · ') || `Official website of ${school.name}.`).slice(0, 160);
  const image = getSchoolHeroSlides(school)[0] || safeImageUrl(school.logoUrl) || undefined;

  return {
    title: `${textValue(school.name) || 'School'} | Official School Website`,
    description,
    image,
  };
}

export function getContrastText(hex: string): string {
  const normalized = hex.trim().replace(/^#/, '');
  const full = normalized.length === 3
    ? normalized.split('').map((channel) => `${channel}${channel}`).join('')
    : normalized;
  if (!/^[\da-f]{6}$/i.test(full)) return '#ffffff';

  const channels = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16) / 255);
  const luminance = channels
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);

  return luminance > 0.43 ? '#17342e' : '#ffffff';
}

export function getReadableBrandColor(hex: string): string {
  const contrastText = getContrastText(hex);
  return contrastText === '#17342e' ? '#174d43' : hex;
}
