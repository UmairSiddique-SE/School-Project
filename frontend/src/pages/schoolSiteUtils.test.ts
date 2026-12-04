import { describe, expect, it } from 'vitest';
import {
  getPublicAnnouncements,
  getReadableBrandColor,
  getSchoolGallery,
  getSchoolHeroSlides,
  getSchoolLocation,
  getSchoolPortalUrl,
  getSchoolSections,
  getSchoolSeoContent,
  safeExternalUrl,
  safeImageUrl,
  type PublicSchoolData,
} from './schoolSiteUtils';

const baseSchool = (overrides: Partial<PublicSchoolData> = {}): PublicSchoolData => ({
  id: 'school-one',
  name: 'Northfield School',
  slug: 'northfield',
  isActive: true,
  ...overrides,
});

describe('public school website data helpers', () => {
  it('accepts only safe image and external link protocols', () => {
    expect(safeImageUrl('https://cdn.example.test/campus.jpg')).toBe('https://cdn.example.test/campus.jpg');
    expect(safeImageUrl('/uploads/campus.jpg')).toBe('/uploads/campus.jpg');
    expect(safeImageUrl('//cdn.example.test/campus.jpg')).toBe('https://cdn.example.test/campus.jpg');
    expect(safeImageUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('https://maps.example.test/place')).toBe('https://maps.example.test/place');
    expect(safeExternalUrl('maps.example.test/place')).toBe('https://maps.example.test/place');
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
  });

  it('uses only actual available images in a unique hero slideshow and gallery', () => {
    const school = baseSchool({
      heroImageUrl: 'https://cdn.example.test/hero.jpg',
      headerImageUrl: 'https://cdn.example.test/hero.jpg',
      galleryUrls: [
        'https://cdn.example.test/gallery-one.jpg',
        'https://cdn.example.test/gallery-one.jpg',
        'javascript:alert(1)',
        '/uploads/gallery-two.jpg',
      ],
    });

    expect(getSchoolHeroSlides(school)).toEqual([
      'https://cdn.example.test/hero.jpg',
      'https://cdn.example.test/gallery-one.jpg',
      '/uploads/gallery-two.jpg',
    ]);
    expect(getSchoolGallery(school)).toEqual([
      'https://cdn.example.test/gallery-one.jpg',
      '/uploads/gallery-two.jpg',
    ]);
    expect(getSchoolHeroSlides(baseSchool())).toEqual([]);
  });

  it('builds a website only from sections with real school information', () => {
    const emptySchool = baseSchool({ country: 'Pakistan' });
    expect(getSchoolSections(emptySchool)).toEqual({
      about: false,
      principal: false,
      academics: false,
      facilities: false,
      gallery: false,
      news: false,
      contact: false,
    });
    expect(getPublicAnnouncements(emptySchool)).toEqual([]);

    const populated = baseSchool({
      mission: 'Real mission',
      principalName: 'Principal Name',
      principalMessage: 'Real principal message',
      classes: [{ id: 'class-1', name: 'Grade 1', numeric: 1, subjects: ['English'] }],
      facilities: ['Library'],
      galleryUrls: ['/uploads/campus.jpg'],
      announcements: [{ id: 'news-1', title: 'Published', content: 'Published school update', publishedAt: '2026-12-01T00:00:00Z' }],
      phone: '+92 300 1234567',
    });
    expect(getSchoolSections(populated)).toEqual({
      about: true,
      principal: true,
      academics: true,
      facilities: true,
      gallery: true,
      news: true,
      contact: true,
    });
    expect(getPublicAnnouncements(populated)).toHaveLength(1);
  });

  it('keeps dynamic branding, URLs and metadata scoped to each school slug', () => {
    const north = baseSchool({
      name: 'Northfield School',
      slug: 'northfield',
      heroImageUrl: 'https://cdn.example.test/northfield.jpg',
      websiteTagline: 'A school-specific tagline',
      city: 'Lahore',
    });
    const south = baseSchool({
      id: 'school-two',
      name: 'Southfield Academy',
      slug: 'southfield',
      heroImageUrl: 'https://cdn.example.test/southfield.jpg',
      websiteTagline: 'Another school-specific tagline',
      city: 'Kasur',
    });

    expect(getSchoolPortalUrl(north.slug, 'teacher')).toBe('/northfield/login?role=teacher');
    expect(getSchoolPortalUrl(south.slug, 'student')).toBe('/southfield/login?role=student');
    expect(getSchoolSeoContent(north)).toMatchObject({
      title: 'Northfield School | Official School Website',
      description: 'A school-specific tagline · Lahore',
      image: 'https://cdn.example.test/northfield.jpg',
    });
    expect(getSchoolSeoContent(south)).toMatchObject({
      title: 'Southfield Academy | Official School Website',
      description: 'Another school-specific tagline · Kasur',
      image: 'https://cdn.example.test/southfield.jpg',
    });
    expect(getSchoolLocation(north)).toBe('Lahore');
    expect(getSchoolLocation(south)).toBe('Kasur');
  });

  it('chooses readable foregrounds when schools use light brand colors', () => {
    expect(getReadableBrandColor('#ffffff')).toBe('#174d43');
    expect(getReadableBrandColor('#174d43')).toBe('#174d43');
  });
});
