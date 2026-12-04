import React, { useEffect, useState } from 'react';
import {
  ArrowDown, ArrowUp, BookOpen, Building2, Eye, Globe, Image as ImageIcon,
  Layout, Palette, Plus, Save, School, Search, Sparkles, Trash2, Upload, UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '@/api/apiClient';
import { uploadImage } from '@/api/media';

type TabKey = 'appearance' | 'hero_about' | 'principal_programs' | 'facilities_gallery' | 'admissions_seo';

export interface WebsiteConfigState {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  faviconUrl: string;
  typographyPreset: 'editorial' | 'classic-serif' | 'modern-sans';
  headerStyle: 'transparent' | 'solid';
  sectionVisibility: {
    about: boolean;
    principal: boolean;
    academics: boolean;
    whyChoose: boolean;
    facilities: boolean;
    admissions: boolean;
    news: boolean;
    gallery: boolean;
    testimonials: boolean;
    contact: boolean;
  };
  heroFocalPoint: 'center' | 'top' | 'bottom';
  heroOverlayStrength: number;
  primaryCtaText: string;
  primaryCtaLink: string;
  secondaryCtaText: string;
  secondaryCtaLink: string;
  aboutHeading: string;
  aboutSecondaryImage: string;
  aboutHighlights: string[];
  principalPortraitUrl: string;
  principalDesignation: string;
  academicPrograms: Array<{ id: string; title: string; description: string; imageUrl: string; link: string; isPublished: boolean }>;
  facilities: Array<{ id: string; title: string; description: string; imageUrl: string; isPublished: boolean }>;
  admissionsHeading: string;
  admissionsDescription: string;
  admissionsProcess: string[];
  admissionsDocuments: string[];
  galleryItems: Array<{ url: string; caption: string; category: string; visible: boolean }>;
  testimonials: Array<{ quote: string; author: string; designation: string; approved: boolean }>;
  whatsappNumber: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  linkedinUrl: string;
  seoTitle: string;
  seoDescription: string;
  seoOgImage: string;
}

const DEFAULT_CONFIG: WebsiteConfigState = {
  primaryColor: '#0B1930',
  secondaryColor: '#1D4778',
  accentColor: '#C9A96E',
  faviconUrl: '',
  typographyPreset: 'editorial',
  headerStyle: 'transparent',
  sectionVisibility: {
    about: true,
    principal: true,
    academics: true,
    whyChoose: true,
    facilities: true,
    admissions: true,
    news: true,
    gallery: true,
    testimonials: true,
    contact: true,
  },
  heroFocalPoint: 'center',
  heroOverlayStrength: 65,
  primaryCtaText: 'Discover Our School',
  primaryCtaLink: '#about',
  secondaryCtaText: 'Explore Academics',
  secondaryCtaLink: '#academics',
  aboutHeading: '',
  aboutSecondaryImage: '',
  aboutHighlights: [
    'Structured Academic Curriculum',
    'Character & Leadership Formation',
    'Safe & Disciplined Campus',
    'Parent-Teacher Partnership',
  ],
  principalPortraitUrl: '',
  principalDesignation: 'Principal',
  academicPrograms: [],
  facilities: [],
  admissionsHeading: '',
  admissionsDescription: '',
  admissionsProcess: [
    'Visit the campus Admissions Office or contact us by phone.',
    'Complete the official admission registration and placement assessment.',
    'Receive your Admission Slip and School Portal credentials.',
  ],
  admissionsDocuments: [
    'Student B-Form / Birth Certificate copy',
    'Parent / Guardian CNIC copy',
    'Previous school report card / leaving certificate',
    'Two recent passport-size photographs',
  ],
  galleryItems: [],
  testimonials: [],
  whatsappNumber: '',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  linkedinUrl: '',
  seoTitle: '',
  seoDescription: '',
  seoOgImage: '',
};

const inp = 'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400';

export default function WebsiteManagementPanel({ fallbackSlug }: { fallbackSlug?: string }) {
  const [activeTab, setActiveTab] = useState<TabKey>('appearance');
  const [loading, setLoading] = useState(true);
  const [savingMode, setSavingMode] = useState<'draft' | 'publish' | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const [core, setCore] = useState({
    name: '',
    slug: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    website: '',
    logoUrl: '',
    heroImageUrl: '',
    headerImageUrl: '',
    websiteTagline: '',
    newsText: '',
    heroTitle: '',
    heroSubtitle: '',
    mapsUrl: '',
    mission: '',
    vision: '',
    principalName: '',
    principalMessage: '',
    galleryUrls: [] as string[],
  });

  const [config, setConfig] = useState<WebsiteConfigState>(DEFAULT_CONFIG);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get('/schools/my-school/profile')
      .then(({ data }) => {
        const draft = data.websiteDraft || {};
        const sourceCore = { ...data, ...(draft.core || {}) };
        const sourceCfg = draft.config || data.websiteConfig || {};

        setCore({
          name: sourceCore.name || '',
          slug: data.slug || fallbackSlug || '',
          phone: sourceCore.phone || '',
          email: sourceCore.email || '',
          address: sourceCore.address || '',
          city: sourceCore.city || '',
          website: sourceCore.website || '',
          logoUrl: sourceCore.logoUrl || '',
          heroImageUrl: sourceCore.heroImageUrl || '',
          headerImageUrl: sourceCore.headerImageUrl || '',
          websiteTagline: sourceCore.websiteTagline || '',
          newsText: sourceCore.newsText || '',
          heroTitle: sourceCore.heroTitle || '',
          heroSubtitle: sourceCore.heroSubtitle || '',
          mapsUrl: sourceCore.mapsUrl || '',
          mission: sourceCore.mission || '',
          vision: sourceCore.vision || '',
          principalName: sourceCore.principalName || '',
          principalMessage: sourceCore.principalMessage || '',
          galleryUrls: Array.isArray(sourceCore.galleryUrls) ? sourceCore.galleryUrls : [],
        });

        setConfig({
          ...DEFAULT_CONFIG,
          ...sourceCfg,
          sectionVisibility: {
            ...DEFAULT_CONFIG.sectionVisibility,
            ...(sourceCfg.sectionVisibility || {}),
          },
          galleryItems:
            Array.isArray(sourceCfg.galleryItems) && sourceCfg.galleryItems.length > 0
              ? sourceCfg.galleryItems
              : (Array.isArray(sourceCore.galleryUrls) ? sourceCore.galleryUrls : []).map((url: string) => ({
                  url,
                  caption: '',
                  category: 'Campus',
                  visible: true,
                })),
        });
      })
      .catch(() => {
        toast.error('Failed to load website settings');
      })
      .finally(() => setLoading(false));
  }, [fallbackSlug]);

  const handleUpload = async (
    file: File | undefined,
    key: string,
    onDone: (url: string) => void,
  ) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be under 5MB.');
      return;
    }
    setUploadingKey(key);
    try {
      const res = await uploadImage(file, 'school-logo');
      onDone(res.url);
      toast.success('Image uploaded successfully');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Upload failed');
    } finally {
      setUploadingKey(null);
    }
  };

  const persistWebsite = async (mode: 'draft' | 'publish') => {
    if (!core.name.trim()) {
      toast.error('School name is required');
      return;
    }
    setSavingMode(mode);
    try {
      const syncedGalleryUrls = config.galleryItems.filter((g) => g.visible).map((g) => g.url);
      await apiClient.put('/schools/my-school/website', {
        mode,
        core: { ...core, galleryUrls: syncedGalleryUrls },
        config,
      });
      toast.success(
        mode === 'draft'
          ? 'Website draft saved (not yet published).'
          : 'Website changes published to your live school site!',
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Failed to ${mode} website changes`);
    } finally {
      setSavingMode(null);
    }
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    return copy;
  };

  if (loading) {
    return (
      <section className="rounded-3xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
        Loading Website Management Studio...
      </section>
    );
  }

  const tabs: Array<{ id: TabKey; label: string; icon: typeof Palette }> = [
    { id: 'appearance', label: 'Appearance & Branding', icon: Palette },
    { id: 'hero_about', label: 'Hero & About', icon: Layout },
    { id: 'principal_programs', label: 'Principal & Programs', icon: BookOpen },
    { id: 'facilities_gallery', label: 'Facilities & Gallery', icon: ImageIcon },
    { id: 'admissions_seo', label: 'Admissions, Contact & SEO', icon: Search },
  ];

  const slug = core.slug || fallbackSlug || '';

  return (
    <section className="rounded-3xl border border-cyan-500/30 bg-card overflow-hidden shadow-lg">
      {/* Header Bar */}
      <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-cyan-500/10">
        <div className="flex items-center gap-2.5">
          <School size={18} className="text-cyan-400" />
          <div>
            <h2 className="font-black text-sm text-foreground">Website Management Studio</h2>
            <p className="text-[11px] text-muted-foreground">
              Manage your public website at <span className="font-mono">/school/{slug}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {slug && (
            <a
              href={`/school/${slug}?preview=1`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:bg-accent transition"
            >
              <Eye size={13} /> Preview Draft
            </a>
          )}
          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => persistWebsite('draft')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-bold text-cyan-400 hover:bg-cyan-500/20 disabled:opacity-50 transition"
          >
            <Save size={13} /> {savingMode === 'draft' ? 'Saving Draft...' : 'Save Draft'}
          </button>
          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => persistWebsite('publish')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 px-4 py-1.5 text-xs font-black text-white shadow-md disabled:opacity-50 transition"
          >
            <Globe size={13} /> {savingMode === 'publish' ? 'Publishing...' : 'Publish Changes'}
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="px-6 pt-3 border-b border-border flex gap-2 overflow-x-auto bg-muted/20">
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                active
                  ? 'border-cyan-500 text-cyan-400'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <t.icon size={13} /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="p-6 space-y-6">
        {/* TAB 1: APPEARANCE & BRANDING */}
        {activeTab === 'appearance' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Official School Name *</label>
                <input value={core.name} onChange={(e) => setCore({ ...core, name: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Tagline</label>
                <input value={core.websiteTagline} onChange={(e) => setCore({ ...core, websiteTagline: e.target.value })} placeholder="Excellence in Education & Character" className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Announcement Ticker</label>
                <input value={core.newsText} onChange={(e) => setCore({ ...core, newsText: e.target.value })} placeholder="Admissions Open 2026-27" className={inp} />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {[
                { label: 'Primary Navy', key: 'primaryColor' as const },
                { label: 'Royal / Brand Color', key: 'secondaryColor' as const },
                { label: 'Champagne Gold Accent', key: 'accentColor' as const },
              ].map((c) => (
                <div key={c.key}>
                  <label className="block text-xs font-bold mb-1.5">{c.label}</label>
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2">
                    <input
                      type="color"
                      value={config[c.key]}
                      onChange={(e) => setConfig({ ...config, [c.key]: e.target.value })}
                      className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <input
                      value={config[c.key]}
                      onChange={(e) => setConfig({ ...config, [c.key]: e.target.value })}
                      className="min-w-0 flex-1 bg-transparent px-2 text-xs font-mono outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">School Logo</label>
                <div className="flex items-center gap-2">
                  {core.logoUrl && <img src={core.logoUrl} alt="Logo" className="h-10 w-10 rounded-lg object-contain border border-border bg-white p-1" />}
                  <label className="flex-1 cursor-pointer rounded-xl border border-dashed border-cyan-500/40 bg-cyan-500/5 px-3 py-2 text-center text-xs font-bold text-cyan-400">
                    <Upload size={13} className="inline mr-1" />
                    {uploadingKey === 'logo' ? 'Uploading...' : 'Upload Logo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'logo', (url) => setCore((p) => ({ ...p, logoUrl: url })))} />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Typography Preset</label>
                <select value={config.typographyPreset} onChange={(e) => setConfig({ ...config, typographyPreset: e.target.value as any })} className={inp}>
                  <option value="editorial">Editorial Serif + Sans</option>
                  <option value="classic-serif">Classic Institutional Serif</option>
                  <option value="modern-sans">Modern International Sans</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Header Appearance</label>
                <select value={config.headerStyle} onChange={(e) => setConfig({ ...config, headerStyle: e.target.value as any })} className={inp}>
                  <option value="transparent">Transparent over Hero (Solid on Scroll)</option>
                  <option value="solid">Always Solid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Favicon URL (Optional)</label>
                <input value={config.faviconUrl} onChange={(e) => setConfig({ ...config, faviconUrl: e.target.value })} placeholder="https://..." className={inp} />
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-xs font-bold mb-3">Section Visibility</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {Object.entries(config.sectionVisibility).map(([key, val]) => (
                  <label key={key} className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          sectionVisibility: { ...config.sectionVisibility, [key]: e.target.checked },
                        })
                      }
                    />
                    <span className="capitalize">{key}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: HERO & ABOUT */}
        {activeTab === 'hero_about' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">Hero Main Heading</label>
                <input value={core.heroTitle} onChange={(e) => setCore({ ...core, heroTitle: e.target.value })} placeholder="Education That Inspires. Character That Leads." className={inp} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">Hero Subtitle / Description</label>
                <textarea rows={2} value={core.heroSubtitle} onChange={(e) => setCore({ ...core, heroSubtitle: e.target.value })} placeholder="Building knowledge, confidence and values for a brighter tomorrow." className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Primary Button Text &amp; Link</label>
                <div className="grid grid-cols-2 gap-2">
                  <input value={config.primaryCtaText} onChange={(e) => setConfig({ ...config, primaryCtaText: e.target.value })} className={inp} />
                  <input value={config.primaryCtaLink} onChange={(e) => setConfig({ ...config, primaryCtaLink: e.target.value })} className={inp} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Secondary Button Text &amp; Link</label>
                <div className="grid grid-cols-2 gap-2">
                  <input value={config.secondaryCtaText} onChange={(e) => setConfig({ ...config, secondaryCtaText: e.target.value })} className={inp} />
                  <input value={config.secondaryCtaLink} onChange={(e) => setConfig({ ...config, secondaryCtaLink: e.target.value })} className={inp} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Hero Background Photograph</label>
                <label className="relative flex h-32 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5">
                  {core.heroImageUrl ? (
                    <img src={core.heroImageUrl} alt="Hero" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xs text-muted-foreground"><Upload size={16} className="inline mr-1" />Upload Hero Image</span>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'hero', (url) => setCore((p) => ({ ...p, heroImageUrl: url })))} />
                </label>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold mb-1.5">Hero Image Focal Position</label>
                  <select value={config.heroFocalPoint} onChange={(e) => setConfig({ ...config, heroFocalPoint: e.target.value as any })} className={inp}>
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">Overlay Strength ({config.heroOverlayStrength}%)</label>
                  <input
                    type="range"
                    min={25}
                    max={88}
                    value={config.heroOverlayStrength}
                    onChange={(e) => setConfig({ ...config, heroOverlayStrength: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-5 grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">About Section Heading</label>
                <input value={config.aboutHeading} onChange={(e) => setConfig({ ...config, aboutHeading: e.target.value })} placeholder="Tradition of Academic Rigor & Character Building" className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">School Mission / About Description</label>
                <textarea rows={3} value={core.mission} onChange={(e) => setCore({ ...core, mission: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">School Vision</label>
                <textarea rows={3} value={core.vision} onChange={(e) => setCore({ ...core, vision: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">About Main Photograph</label>
                <label className="relative flex h-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5">
                  {core.headerImageUrl ? <img src={core.headerImageUrl} alt="About Main" className="h-full w-full object-cover" /> : <span className="text-xs text-muted-foreground"><Upload size={14} className="inline mr-1" />Upload Main Photo</span>}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'aboutMain', (url) => setCore((p) => ({ ...p, headerImageUrl: url })))} />
                </label>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">About Supporting Photograph</label>
                <label className="relative flex h-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5">
                  {config.aboutSecondaryImage ? <img src={config.aboutSecondaryImage} alt="About Secondary" className="h-full w-full object-cover" /> : <span className="text-xs text-muted-foreground"><Upload size={14} className="inline mr-1" />Upload Supporting Photo</span>}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'aboutSec', (url) => setConfig((p) => ({ ...p, aboutSecondaryImage: url })))} />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PRINCIPAL & PROGRAMS */}
        {activeTab === 'principal_programs' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-3 gap-4 items-start">
              <div>
                <label className="block text-xs font-bold mb-1.5">Principal Portrait</label>
                <label className="relative flex h-36 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5">
                  {config.principalPortraitUrl ? (
                    <img src={config.principalPortraitUrl} alt="Principal" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-xs text-muted-foreground"><UserCheck size={16} className="inline mr-1" />Upload Portrait</span>
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], 'principal', (url) => setConfig((p) => ({ ...p, principalPortraitUrl: url })))} />
                </label>
              </div>
              <div className="sm:col-span-2 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1.5">Principal Name</label>
                    <input value={core.principalName} onChange={(e) => setCore({ ...core, principalName: e.target.value })} className={inp} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1.5">Designation</label>
                    <input value={config.principalDesignation} onChange={(e) => setConfig({ ...config, principalDesignation: e.target.value })} placeholder="Principal" className={inp} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5">Principal&apos;s Message</label>
                  <textarea rows={3} value={core.principalMessage} onChange={(e) => setCore({ ...core, principalMessage: e.target.value })} className={inp} />
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold">Academic Programs Showcase</p>
                  <p className="text-[11px] text-muted-foreground">Add custom academic levels with editorial photos (falls back to school classes if empty).</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((p) => ({
                      ...p,
                      academicPrograms: [
                        ...p.academicPrograms,
                        { id: `prog-${Date.now()}`, title: '', description: '', imageUrl: '', link: '#admissions', isPublished: true },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Plus size={13} /> Add Program
                </button>
              </div>

              <div className="space-y-3">
                {config.academicPrograms.map((prog, idx) => (
                  <div key={prog.id} className="rounded-2xl border border-border bg-background p-4 grid sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">Title</label>
                      <input
                        value={prog.title}
                        onChange={(e) => {
                          const next = [...config.academicPrograms];
                          next[idx] = { ...prog, title: e.target.value };
                          setConfig({ ...config, academicPrograms: next });
                        }}
                        placeholder="e.g. Early Years"
                        className={inp}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">Description</label>
                      <input
                        value={prog.description}
                        onChange={(e) => {
                          const next = [...config.academicPrograms];
                          next[idx] = { ...prog, description: e.target.value };
                          setConfig({ ...config, academicPrograms: next });
                        }}
                        placeholder="Short overview..."
                        className={inp}
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center gap-2">
                      {prog.imageUrl && <img src={prog.imageUrl} alt="" className="h-9 w-9 rounded object-cover" />}
                      <label className="cursor-pointer rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-bold">
                        Upload Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleUpload(e.target.files?.[0], `prog-${idx}`, (url) => {
                              const next = [...config.academicPrograms];
                              next[idx] = { ...prog, imageUrl: url };
                              setConfig((p) => ({ ...p, academicPrograms: next }));
                            })
                          }
                        />
                      </label>
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-end gap-1">
                      <button type="button" onClick={() => setConfig({ ...config, academicPrograms: moveItem(config.academicPrograms, idx, -1) })} className="p-1.5 rounded hover:bg-accent"><ArrowUp size={13} /></button>
                      <button type="button" onClick={() => setConfig({ ...config, academicPrograms: moveItem(config.academicPrograms, idx, 1) })} className="p-1.5 rounded hover:bg-accent"><ArrowDown size={13} /></button>
                      <button
                        type="button"
                        onClick={() => setConfig({ ...config, academicPrograms: config.academicPrograms.filter((_, i) => i !== idx) })}
                        className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: FACILITIES & GALLERY */}
        {activeTab === 'facilities_gallery' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold">Campus Facilities</p>
                  <p className="text-[11px] text-muted-foreground">Add custom facility cards with photographs (or auto-uses Campus Buildings).</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((p) => ({
                      ...p,
                      facilities: [...p.facilities, { id: `fac-${Date.now()}`, title: '', description: '', imageUrl: '', isPublished: true }],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  <Building2 size={13} /> Add Facility
                </button>
              </div>
              {config.facilities.map((fac, idx) => (
                <div key={fac.id} className="rounded-2xl border border-border bg-background p-4 grid sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-3">
                    <input
                      value={fac.title}
                      onChange={(e) => {
                        const next = [...config.facilities];
                        next[idx] = { ...fac, title: e.target.value };
                        setConfig({ ...config, facilities: next });
                      }}
                      placeholder="Science Laboratory"
                      className={inp}
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      value={fac.description}
                      onChange={(e) => {
                        const next = [...config.facilities];
                        next[idx] = { ...fac, description: e.target.value };
                        setConfig({ ...config, facilities: next });
                      }}
                      placeholder="Facility description..."
                      className={inp}
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-2">
                    {fac.imageUrl && <img src={fac.imageUrl} alt="" className="h-9 w-9 rounded object-cover" />}
                    <label className="cursor-pointer rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-bold">
                      Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUpload(e.target.files?.[0], `fac-${idx}`, (url) => {
                            const next = [...config.facilities];
                            next[idx] = { ...fac, imageUrl: url };
                            setConfig((p) => ({ ...p, facilities: next }));
                          })
                        }
                      />
                    </label>
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-end gap-1">
                    <button type="button" onClick={() => setConfig({ ...config, facilities: moveItem(config.facilities, idx, -1) })} className="p-1.5 rounded hover:bg-accent"><ArrowUp size={13} /></button>
                    <button type="button" onClick={() => setConfig({ ...config, facilities: moveItem(config.facilities, idx, 1) })} className="p-1.5 rounded hover:bg-accent"><ArrowDown size={13} /></button>
                    <button type="button" onClick={() => setConfig({ ...config, facilities: config.facilities.filter((_, i) => i !== idx) })} className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10"><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold">Campus Photo Gallery ({config.galleryItems.length}/16)</p>
                  <p className="text-[11px] text-muted-foreground">Upload photos with captions and categories.</p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-400">
                  <Upload size={13} /> {uploadingKey === 'gallery' ? 'Uploading...' : 'Add Gallery Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={config.galleryItems.length >= 16}
                    onChange={(e) =>
                      handleUpload(e.target.files?.[0], 'gallery', (url) =>
                        setConfig((p) => ({
                          ...p,
                          galleryItems: [...p.galleryItems, { url, caption: '', category: 'Campus', visible: true }],
                        })),
                      )
                    }
                  />
                </label>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {config.galleryItems.map((item, idx) => (
                  <div key={`${item.url}-${idx}`} className="rounded-2xl border border-border bg-background p-3 space-y-2">
                    <div className="relative h-28 rounded-xl overflow-hidden">
                      <img src={item.url} alt={item.caption || 'Gallery'} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirm('Remove this photo from gallery?')) return;
                          setConfig({ ...config, galleryItems: config.galleryItems.filter((_, i) => i !== idx) });
                        }}
                        className="absolute top-2 right-2 rounded-lg bg-black/70 p-1.5 text-white hover:bg-rose-600"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <input
                      value={item.caption}
                      onChange={(e) => {
                        const next = [...config.galleryItems];
                        next[idx] = { ...item, caption: e.target.value };
                        setConfig({ ...config, galleryItems: next });
                      }}
                      placeholder="Photo caption..."
                      className={inp}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ADMISSIONS, CONTACT & SEO */}
        {activeTab === 'admissions_seo' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Phone</label>
                <input value={core.phone} onChange={(e) => setCore({ ...core, phone: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">WhatsApp Number</label>
                <input value={config.whatsappNumber} onChange={(e) => setConfig({ ...config, whatsappNumber: e.target.value })} placeholder="0300-1234567" className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Email</label>
                <input value={core.email} onChange={(e) => setCore({ ...core, email: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">City</label>
                <input value={core.city} onChange={(e) => setCore({ ...core, city: e.target.value })} className={inp} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">Campus Address</label>
                <input value={core.address} onChange={(e) => setCore({ ...core, address: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Google Maps URL</label>
                <input value={core.mapsUrl} onChange={(e) => setCore({ ...core, mapsUrl: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Facebook URL</label>
                <input value={config.facebookUrl} onChange={(e) => setConfig({ ...config, facebookUrl: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Instagram URL</label>
                <input value={config.instagramUrl} onChange={(e) => setConfig({ ...config, instagramUrl: e.target.value })} className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">YouTube URL</label>
                <input value={config.youtubeUrl} onChange={(e) => setConfig({ ...config, youtubeUrl: e.target.value })} className={inp} />
              </div>
            </div>

            <div className="border-t border-border pt-5 grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 flex items-center gap-2 text-xs font-bold text-cyan-400">
                <Sparkles size={14} /> Search Engine Optimization (SEO)
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">SEO Page Title</label>
                <input value={config.seoTitle} onChange={(e) => setConfig({ ...config, seoTitle: e.target.value })} placeholder="Umair High School | Quality Education" className={inp} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Social Sharing (OG) Image URL</label>
                <input value={config.seoOgImage} onChange={(e) => setConfig({ ...config, seoOgImage: e.target.value })} placeholder="https://..." className={inp} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">Meta Description</label>
                <textarea rows={2} value={config.seoDescription} onChange={(e) => setConfig({ ...config, seoDescription: e.target.value })} placeholder="Discover our academic programs, campus facilities, and admissions..." className={inp} />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
