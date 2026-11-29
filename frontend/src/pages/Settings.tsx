import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  LockKeyhole, Mail, Phone, Save, ShieldCheck,
  UserRound, Building2, KeyRound, Sparkles, Check, CheckCircle2,
  Globe, MapPin, Upload, ExternalLink, School, X
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import ThemeToggle from '@/components/ThemeToggle';
import apiClient from '@/api/apiClient';
import { uploadImage } from '@/api/media';

export default function Settings() {
  const { user, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  // School Website Customization State (for SCHOOL_ADMIN)
  const isSchoolAdmin = user?.role === 'SCHOOL_ADMIN';
  const [schoolData, setSchoolData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    website: '',
    logoUrl: '',
    heroImageUrl: '',
    headerImageUrl: '',
    themeColor: '#064e3b',
    accentColor: '#d6b36a',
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
    slug: '',
  });
  const [savingSchool, setSavingSchool] = useState(false);
  const [loadingSchool, setLoadingSchool] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [headerUploading, setHeaderUploading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);

  useEffect(() => {
    if (isSchoolAdmin) {
      setLoadingSchool(true);
      apiClient.get('/schools/my-school/profile')
        .then((res) => {
          setSchoolData({
            name: res.data.name || '',
            phone: res.data.phone || '',
            email: res.data.email || '',
            address: res.data.address || '',
            city: res.data.city || '',
            website: res.data.website || '',
            logoUrl: res.data.logoUrl || '',
            heroImageUrl: res.data.heroImageUrl || '',
            headerImageUrl: res.data.headerImageUrl || '',
            themeColor: res.data.themeColor || '#064e3b',
            accentColor: res.data.accentColor || '#d6b36a',
            websiteTagline: res.data.websiteTagline || '',
            newsText: res.data.newsText || '',
            heroTitle: res.data.heroTitle || '',
            heroSubtitle: res.data.heroSubtitle || '',
            mapsUrl: res.data.mapsUrl || '',
            mission: res.data.mission || '',
            vision: res.data.vision || '',
            principalName: res.data.principalName || '',
            principalMessage: res.data.principalMessage || '',
            galleryUrls: Array.isArray(res.data.galleryUrls) ? res.data.galleryUrls : [],
            slug: res.data.slug || '',
          });
        })
        .catch((err) => {
          console.error('Failed to fetch school profile:', err);
        })
        .finally(() => setLoadingSchool(false));
    }
  }, [isSchoolAdmin]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await apiClient.patch('/auth/profile', { name, phone });
      const updated = { ...user, ...data };
      if (user && localStorage.getItem('auth_token')) {
        login(
          localStorage.getItem('auth_token')!,
          updated as any,
          localStorage.getItem('auth_refresh_token') || undefined
        );
      }
      toast.success('Profile updated successfully');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  };

  const saveSchoolWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchool(true);
    try {
      await apiClient.put('/schools/my-school/profile', {
        name: schoolData.name,
        phone: schoolData.phone,
        email: schoolData.email,
        address: schoolData.address,
        city: schoolData.city,
        website: schoolData.website,
        logoUrl: schoolData.logoUrl,
        heroImageUrl: schoolData.heroImageUrl,
        headerImageUrl: schoolData.headerImageUrl,
        themeColor: schoolData.themeColor,
        accentColor: schoolData.accentColor,
        websiteTagline: schoolData.websiteTagline,
        newsText: schoolData.newsText,
        heroTitle: schoolData.heroTitle,
        heroSubtitle: schoolData.heroSubtitle,
        mapsUrl: schoolData.mapsUrl,
        mission: schoolData.mission,
        vision: schoolData.vision,
        principalName: schoolData.principalName,
        principalMessage: schoolData.principalMessage,
        galleryUrls: schoolData.galleryUrls,
      });
      toast.success('School public website settings saved and live!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update school website');
    } finally {
      setSavingSchool(false);
    }
  };

  const uploadPublicHero = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setHeroUploading(true);
    try {
      const result = await uploadImage(file, 'school-logo');
      setSchoolData((current) => ({ ...current, heroImageUrl: result.url }));
      toast.success('Campus cover image uploaded.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to upload cover image.');
    } finally {
      setHeroUploading(false);
      event.currentTarget.value = '';
    }
  };

  const uploadPublicHeader = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setHeaderUploading(true);
    try {
      const result = await uploadImage(file, 'school-logo');
      setSchoolData((current) => ({ ...current, headerImageUrl: result.url }));
      toast.success('Header background image uploaded.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to upload header image.');
    } finally {
      setHeaderUploading(false);
      event.currentTarget.value = '';
    }
  };

  const uploadGalleryPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setGalleryUploading(true);
    try {
      const result = await uploadImage(file, 'school-logo');
      setSchoolData((current) => ({
        ...current,
        galleryUrls: [...current.galleryUrls, result.url].slice(0, 8),
      }));
      toast.success('Campus gallery photo uploaded.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to upload gallery photo.');
    } finally {
      setGalleryUploading(false);
      event.currentTarget.value = '';
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      return toast.error('New password must be at least 8 characters');
    }
    setChangingPassword(true);
    try {
      await apiClient.patch('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password changed successfully.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to change password');
    } finally {
      setChangingPassword(false);
    }
  };

  const initials = (name || user?.name || 'Admin')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase())
    .join('');

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fade-in pb-12">
      {/* ─── Header ───────────────────────────────────────────────────────────── */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-400">
          <ShieldCheck size={14} /> System Configuration
        </div>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-900 dark:text-foreground">Settings & Portal Configuration</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-muted-foreground">
          Manage your account credentials, security preferences, and public campus web page.
        </p>
      </div>

      {/* ─── School Public Website Customization (Only for School Admin) ────── */}
      {isSchoolAdmin && (
        <section className="rounded-3xl border border-cyan-500/30 bg-card overflow-hidden shadow-lg">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-cyan-500/10">
            <div className="flex items-center gap-2.5">
              <School size={18} className="text-cyan-400" />
              <div>
                <h2 className="font-black text-sm text-foreground">Official School Public Website Settings</h2>
                <p className="text-[11px] text-muted-foreground">Customizes your dedicated public site at /school/{schoolData.slug || user?.schoolSlug}</p>
              </div>
            </div>
            {schoolData.slug && (
              <a
                href={`/school/${schoolData.slug}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-xs font-bold text-cyan-300 hover:bg-cyan-500/25 transition"
              >
                <span>View Live Webpage</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>

          <form onSubmit={saveSchoolWebsite} className="p-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Official School Name *</label>
                <input
                  required
                  value={schoolData.name}
                  onChange={(e) => setSchoolData({ ...schoolData, name: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Campus City / Region</label>
                <input
                  value={schoolData.city}
                  onChange={(e) => setSchoolData({ ...schoolData, city: e.target.value })}
                  placeholder="e.g. Sargodha, Lahore, Islamabad"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Public Helpline / Phone</label>
                <input
                  value={schoolData.phone}
                  onChange={(e) => setSchoolData({ ...schoolData, phone: e.target.value })}
                  placeholder="0300-1234567"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Admissions Email</label>
                <input
                  type="email"
                  value={schoolData.email}
                  onChange={(e) => setSchoolData({ ...schoolData, email: e.target.value })}
                  placeholder="admissions@school.edu.pk"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-foreground mb-1.5">Campus Full Address</label>
                <input
                  value={schoolData.address}
                  onChange={(e) => setSchoolData({ ...schoolData, address: e.target.value })}
                  placeholder="e.g. Main Campus, University Road, Sargodha"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">School Monogram / Logo Image URL</label>
                <input
                  value={schoolData.logoUrl}
                  onChange={(e) => setSchoolData({ ...schoolData, logoUrl: e.target.value })}
                  placeholder="https://res.cloudinary.com/..."
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">External Website URL (Optional)</label>
                <input
                  value={schoolData.website}
                  onChange={(e) => setSchoolData({ ...schoolData, website: e.target.value })}
                  placeholder="https://myschool.edu.pk"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Google Maps URL</label>
                <input
                  value={schoolData.mapsUrl}
                  onChange={(e) => setSchoolData({ ...schoolData, mapsUrl: e.target.value })}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Website Tagline</label>
                <input
                  value={schoolData.websiteTagline}
                  onChange={(e) => setSchoolData({ ...schoolData, websiteTagline: e.target.value })}
                  placeholder="Knowledge • Character • Excellence"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Primary Brand Color</label>
                <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2">
                  <input type="color" value={schoolData.themeColor || '#064e3b'} onChange={(e) => setSchoolData({ ...schoolData, themeColor: e.target.value })} className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent" />
                  <input value={schoolData.themeColor} onChange={(e) => setSchoolData({ ...schoolData, themeColor: e.target.value })} className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Accent / Gold Color</label>
                <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2">
                  <input type="color" value={schoolData.accentColor || '#d6b36a'} onChange={(e) => setSchoolData({ ...schoolData, accentColor: e.target.value })} className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent" />
                  <input value={schoolData.accentColor} onChange={(e) => setSchoolData({ ...schoolData, accentColor: e.target.value })} className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none" />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-foreground mb-1.5">News / Announcement Ticker</label>
                <input
                  value={schoolData.newsText}
                  onChange={(e) => setSchoolData({ ...schoolData, newsText: e.target.value })}
                  placeholder="Admissions Open 2026-27 • Campus visits available"
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-foreground mb-1.5">Hero Heading</label>
                <input
                  value={schoolData.heroTitle}
                  onChange={(e) => setSchoolData({ ...schoolData, heroTitle: e.target.value })}
                  placeholder="Character. Knowledge. A brighter future."
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-foreground mb-1.5">Hero Introduction</label>
                <textarea
                  rows={3}
                  value={schoolData.heroSubtitle}
                  onChange={(e) => setSchoolData({ ...schoolData, heroSubtitle: e.target.value })}
                  placeholder="A professional introduction to your school..."
                  className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-5 lg:grid-cols-[260px_1fr]">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Sticky Header Background</label>
                <label className="group relative mb-4 flex h-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5">
                  {schoolData.headerImageUrl ? (
                    <img src={schoolData.headerImageUrl} alt="Header background" className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-center text-xs text-muted-foreground">
                      <Upload size={20} className="mx-auto mb-1.5 text-cyan-400" />
                      Upload header image
                    </div>
                  )}
                  <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={uploadPublicHeader} disabled={headerUploading} />
                  {headerUploading && <div className="absolute inset-0 grid place-items-center bg-black/60 text-xs font-bold text-white">Uploading...</div>}
                </label>
                <label className="block text-xs font-bold text-foreground mb-1.5">Campus Cover Image</label>
                <label className="group relative flex h-36 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-cyan-500/40 bg-cyan-500/5">
                  {schoolData.heroImageUrl ? (
                    <img src={schoolData.heroImageUrl} alt="Campus cover" className="h-full w-full object-cover" />
                  ) : (
                    <div className="text-center text-xs text-muted-foreground">
                      <Upload size={22} className="mx-auto mb-2 text-cyan-400" />
                      Upload campus image
                    </div>
                  )}
                  <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={uploadPublicHero} disabled={heroUploading} />
                  {heroUploading && <div className="absolute inset-0 grid place-items-center bg-black/60 text-xs font-bold text-white">Uploading...</div>}
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">Principal / Head Name</label>
                  <input value={schoolData.principalName} onChange={(e) => setSchoolData({ ...schoolData, principalName: e.target.value })} placeholder="Principal name" className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">Principal's Message</label>
                  <textarea rows={3} value={schoolData.principalMessage} onChange={(e) => setSchoolData({ ...schoolData, principalMessage: e.target.value })} placeholder="Welcome message from the school leadership..." className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">Mission</label>
                  <textarea rows={3} value={schoolData.mission} onChange={(e) => setSchoolData({ ...schoolData, mission: e.target.value })} placeholder="Our mission..." className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">Vision</label>
                  <textarea rows={3} value={schoolData.vision} onChange={(e) => setSchoolData({ ...schoolData, vision: e.target.value })} placeholder="Our vision..." className="w-full resize-none rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-400" />
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-foreground">Campus Gallery</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">Upload up to 8 professional campus photos.</p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-400">
                  <Upload size={13} /> {galleryUploading ? 'Uploading...' : 'Add photo'}
                  <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={uploadGalleryPhoto} disabled={galleryUploading || schoolData.galleryUrls.length >= 8} />
                </label>
              </div>
              {schoolData.galleryUrls.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {schoolData.galleryUrls.map((url, index) => (
                    <div key={`${url}-${index}`} className="group relative h-24 overflow-hidden rounded-xl border border-border">
                      <img src={url} alt={`Campus gallery ${index + 1}`} className="h-full w-full object-cover" />
                      <button type="button" onClick={() => setSchoolData((current) => ({ ...current, galleryUrls: current.galleryUrls.filter((_, itemIndex) => itemIndex !== index) }))} className="absolute right-2 top-2 rounded-lg bg-black/70 p-1.5 text-white opacity-0 transition group-hover:opacity-100" aria-label="Remove gallery photo">
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border py-6 text-center text-[11px] text-muted-foreground">No gallery photos yet.</div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingSchool}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-2.5 text-xs font-black shadow-md shadow-cyan-600/20 disabled:opacity-60 transition-all cursor-pointer"
              >
                <Save size={14} />
                {savingSchool ? 'Updating Webpage...' : 'Save & Publish School Website'}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid lg:grid-cols-[1.2fr_.8fr] gap-6">
        {/* ─── Profile Management ──────────────────────────────────────────────── */}
        <section className="rounded-3xl border border-border/80 bg-card overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-border flex items-center justify-between bg-accent/20">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-violet-500" />
              <h2 className="font-bold text-sm text-slate-900 dark:text-foreground">Personal Profile</h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-muted-foreground font-mono">{user?.role}</span>
          </div>

          <form onSubmit={saveProfile} className="p-6 space-y-5">
            <div className="flex items-center gap-4 rounded-2xl bg-accent/30 border border-border/80 p-4">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-white font-black text-lg shadow-md shadow-violet-600/20">
                {initials}
              </div>
              <div>
                <p className="font-bold text-slate-900 dark:text-foreground">{name || 'Administrator'}</p>
                <p className="text-xs text-slate-500 dark:text-muted-foreground mt-0.5 flex items-center gap-1">
                  <Building2 size={12} /> {user?.schoolName || 'SchoolOS Institutional System'}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">Full Name *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background px-3.5 py-2.5 text-xs text-foreground outline-none focus:border-cyan-500 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">Email Address</label>
              <div className="flex items-center gap-2 rounded-xl border border-border bg-slate-100/70 dark:bg-muted/40 px-3.5 py-2.5 text-xs text-slate-500 dark:text-muted-foreground">
                <Mail size={15} className="text-slate-500 dark:text-muted-foreground" />
                <span>{user?.email || 'admin@school.edu'}</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-muted-foreground mt-1">
                Institutional email address cannot be modified directly.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">Contact Phone</label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background px-3.5 py-2.5 text-xs text-foreground focus-within:border-cyan-500 transition-all">
                <Phone size={15} className="text-slate-500 dark:text-muted-foreground" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-transparent outline-none text-xs"
                  placeholder="0300-1234567"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white px-5 py-2.5 text-xs font-bold shadow-md shadow-violet-600/20 disabled:opacity-60 transition-all cursor-pointer"
              >
                <Save size={14} />
                {saving ? 'Updating...' : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        </section>

        {/* ─── Security & Display Settings ─────────────────────────────────────── */}
        <div className="space-y-6">
          {/* Change Password */}
          <section className="rounded-3xl border border-border/80 bg-card overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-border flex items-center gap-2 bg-accent/20">
              <LockKeyhole size={18} className="text-violet-500" />
              <h2 className="font-bold text-sm text-slate-900 dark:text-foreground">Security & Password</h2>
            </div>

            <form onSubmit={changePassword} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-background px-3.5 py-2.5 text-xs outline-none focus:border-cyan-500 transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={changingPassword}
                className="w-full rounded-xl border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 px-4 py-2.5 text-xs font-bold text-violet-500 disabled:opacity-60 transition-all cursor-pointer"
              >
                {changingPassword ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </section>

          {/* Theme Preferences */}
          <section className="rounded-3xl border border-border/80 bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Display Theme</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your theme preference applies across the SchoolOS pages.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-muted-foreground">{theme === 'dark' ? 'Dark' : 'Light'} theme active</span>
                <ThemeToggle />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
