import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, BookOpen, Building2, ChevronDown, ChevronLeft,
  ChevronRight, GraduationCap, Mail, MapPin, Menu, Phone, ShieldCheck,
  X, ZoomIn,
} from "lucide-react";
import apiClient from "@/api/apiClient";

interface SchoolPublicData {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  heroImageUrl?: string;
  headerImageUrl?: string;
  themeColor?: string;
  accentColor?: string;
  websiteTagline?: string;
  newsText?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  mapsUrl?: string;
  mission?: string;
  vision?: string;
  principalName?: string;
  principalMessage?: string;
  galleryUrls?: string[];
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  isActive: boolean;
  adminContact?: { name: string; email: string; phone: string; address: string };
  classes?: Array<{ id: string; name: string; numeric: number | null }>;
  buildings?: Array<{ id: string; name: string; buildingType: string | null }>;
  offlineNotice?: { title: string; message: string } | null;
}

const isValidColor = (value?: string) => /^#[0-9a-f]{6}$/i.test(value || "");
const imageAlt = (schoolName: string, index: number) => `${schoolName} campus photograph ${index + 1}`;

export default function SchoolPublicLanding() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [school, setSchool] = useState<SchoolPublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!schoolSlug) {
      setError("School portal not found.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiClient.get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`)
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.isActive) {
          setError("This school's public website is currently offline.");
          return;
        }
        setSchool(data);
        document.title = `${data.name} | Official School Website`;
        const description = [data.heroSubtitle, data.address, data.city].filter(Boolean).join(" — ");
        let meta = document.querySelector('meta[name="description"]');
        if (!meta) {
          meta = document.createElement("meta");
          meta.setAttribute("name", "description");
          document.head.appendChild(meta);
        }
        meta.setAttribute("content", description || `Official website of ${data.name}.`);
      })
      .catch(() => {
        if (!cancelled) setError("School portal not found or inactive.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [schoolSlug]);

  const gallery = useMemo(
    () => [...new Set((school?.galleryUrls || []).filter((url): url is string => Boolean(url)))].slice(0, 8),
    [school?.galleryUrls],
  );
  const slides = useMemo(
    () => [...new Set([school?.heroImageUrl, ...gallery].filter((url): url is string => Boolean(url)))],
    [school?.heroImageUrl, gallery],
  );

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % slides.length), 5500);
    return () => window.clearInterval(timer);
  }, [slides]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowRight") setLightboxIndex((current) => current === null ? null : (current + 1) % gallery.length);
      if (event.key === "ArrowLeft") setLightboxIndex((current) => current === null ? null : (current - 1 + gallery.length) % gallery.length);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, gallery.length]);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f7f8f6]">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-[#0d5b4c]" />
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Opening school website</p>
        </div>
      </div>
    );
  }

  if (error || !school) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f8f6] px-5">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-9 text-center shadow-xl">
          <Building2 className="mx-auto text-slate-700" size={40} />
          <h1 className="mt-5 text-2xl font-black text-slate-900">School Not Available</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{error}</p>
          <Link to="/school-login" className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white">Back to SchoolOS</Link>
        </div>
      </main>
    );
  }

  const location = [school.address, school.city, school.country].filter(Boolean).join(", ");
  const themeColor = isValidColor(school.themeColor) ? school.themeColor! : "#124c43";
  const accentColor = isValidColor(school.accentColor) ? school.accentColor! : "#c6a66b";
  const heroTitle = school.heroTitle?.trim() || `Welcome to ${school.name}`;
  const heroSubtitle = school.heroSubtitle?.trim();
  const nav = [
    ...(school.mission || school.vision || school.principalMessage ? [["About", "#about"]] : []),
    ...(school.classes?.length ? [["Academics", "#academics"]] : []),
    ...(school.buildings?.length ? [["Campus", "#campus"]] : []),
    ...(gallery.length ? [["Gallery", "#gallery"]] : []),
    ["Contact", "#contact"],
  ];
  const portalUrl = `/${school.slug}/login`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f8f6] text-slate-800" style={{ ["--school-theme" as string]: themeColor, ["--school-accent" as string]: accentColor }}>
      {school.newsText?.trim() && (
        <div className="overflow-hidden px-4 py-2.5 text-center text-xs font-semibold text-white" style={{ backgroundColor: themeColor }}>
          <span>{school.newsText}</span>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link to={`/school/${school.slug}`} className="flex min-w-0 items-center gap-3">
            {school.logoUrl ? (
              <img src={school.logoUrl} alt={`${school.name} logo`} className="h-12 w-12 shrink-0 rounded-2xl border border-slate-200 bg-white object-contain p-1" />
            ) : (
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-black text-white" style={{ backgroundColor: themeColor }}>{school.name.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="min-w-0">
              <b className="block max-w-[260px] truncate text-base font-black leading-tight text-slate-900 sm:text-lg">{school.name}</b>
              {school.websiteTagline && <span className="mt-1 block max-w-[260px] truncate text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">{school.websiteTagline}</span>}
            </span>
          </Link>

          <nav className="hidden items-center gap-6 lg:flex">
            {nav.map(([label, href]) => <a key={href} href={href} className="text-xs font-bold text-slate-600 transition hover:text-slate-950">{label}</a>)}
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              <button type="button" onClick={() => setPortalMenuOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-bold text-white transition hover:opacity-90" style={{ backgroundColor: themeColor }}>
                <ShieldCheck size={15} /> School Portal <ChevronDown size={13} className={portalMenuOpen ? "rotate-180" : ""} />
              </button>
              <AnimatePresence>
                {portalMenuOpen && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute right-0 top-[calc(100%+10px)] z-50 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                    <Link to={portalUrl} onClick={() => setPortalMenuOpen(false)} className="block rounded-xl px-3 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50">Admin & staff login</Link>
                    <Link to={portalUrl} onClick={() => setPortalMenuOpen(false)} className="block rounded-xl px-3 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50">Student & parent login</Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <button type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} onClick={() => setMenuOpen((open) => !open)} className="grid h-11 w-11 place-items-center rounded-full border border-slate-200 text-slate-800 lg:hidden">
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menuOpen && (
            <motion.nav initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden border-t border-slate-100 bg-white px-5 py-3 lg:hidden">
              {nav.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">{label}</a>)}
              <Link to={portalUrl} onClick={() => setMenuOpen(false)} className="mt-2 block rounded-xl px-3 py-3 text-center text-sm font-bold text-white" style={{ backgroundColor: themeColor }}>Open School Portal</Link>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main>
        <section className="relative isolate min-h-[620px] overflow-hidden bg-slate-950 sm:min-h-[690px]">
          {slides.length ? (
            <AnimatePresence mode="wait">
              <motion.img key={slides[activeSlide] || slides[0]} src={slides[activeSlide] || slides[0]} alt="" initial={{ opacity: 0, scale: 1.025 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="absolute inset-0 h-full w-full object-cover" />
            </AnimatePresence>
          ) : (
            <div className="absolute inset-0" style={{ background: `linear-gradient(125deg, ${themeColor}, #142b38 75%)` }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/10" />
          <div className="relative mx-auto flex min-h-[620px] max-w-[1280px] items-center px-5 py-20 sm:min-h-[690px] sm:px-8">
            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }} className="max-w-3xl">
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white backdrop-blur-md">
                <GraduationCap size={14} /> Official school website
              </p>
              <h1 className="max-w-3xl text-4xl font-black leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-7xl">{heroTitle}</h1>
              {heroSubtitle && <p className="mt-6 max-w-2xl text-base leading-8 text-white/85 sm:text-lg">{heroSubtitle}</p>}
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="#contact" className="inline-flex items-center gap-2 rounded-full px-7 py-4 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5" style={{ backgroundColor: accentColor }}>Contact the school <ArrowRight size={16} /></a>
                <Link to={portalUrl} className="inline-flex items-center gap-2 rounded-full border border-white/50 bg-white/10 px-7 py-4 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/20">School portal <ShieldCheck size={16} /></Link>
              </div>
            </motion.div>
          </div>
          {slides.length > 1 && (
            <div className="absolute bottom-7 right-5 z-10 flex items-center gap-2 sm:right-8">
              <button type="button" aria-label="Previous hero image" onClick={() => setActiveSlide((current) => (current - 1 + slides.length) % slides.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/50 bg-black/20 text-white backdrop-blur"><ChevronLeft size={18} /></button>
              {slides.map((url, index) => <button key={url} type="button" aria-label={`Show hero image ${index + 1}`} aria-pressed={activeSlide === index} onClick={() => setActiveSlide(index)} className={`h-2 rounded-full transition-all ${activeSlide === index ? "w-7 bg-white" : "w-2 bg-white/60"}`} />)}
              <button type="button" aria-label="Next hero image" onClick={() => setActiveSlide((current) => (current + 1) % slides.length)} className="grid h-10 w-10 place-items-center rounded-full border border-white/50 bg-black/20 text-white backdrop-blur"><ChevronRight size={18} /></button>
            </div>
          )}
        </section>

        {school.offlineNotice && (
          <div className="px-5 py-4 text-center text-sm font-semibold text-white" style={{ backgroundColor: themeColor }}>
            {school.offlineNotice.title}: {school.offlineNotice.message}
          </div>
        )}

        {(school.mission || school.vision || school.principalMessage) && (
          <section id="about" className="scroll-mt-28 px-5 py-20 sm:px-8 sm:py-24">
            <div className="mx-auto grid max-w-[1120px] gap-12 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: themeColor }}>About the school</p>
                <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-5xl">A learning community built around your school’s values</h2>
                {school.principalName && <p className="mt-6 text-sm font-bold text-slate-900">{school.principalName}<span className="ml-2 font-medium text-slate-500">· Principal</span></p>}
                {school.principalMessage && <blockquote className="mt-3 border-l-2 pl-5 text-sm leading-7 text-slate-600" style={{ borderColor: accentColor }}>{school.principalMessage}</blockquote>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {school.mission && <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm"><span className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: themeColor }}>Our mission</span><p className="mt-4 text-sm leading-7 text-slate-600">{school.mission}</p></article>}
                {school.vision && <article className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm"><span className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: themeColor }}>Our vision</span><p className="mt-4 text-sm leading-7 text-slate-600">{school.vision}</p></article>}
              </div>
            </div>
          </section>
        )}

        {Boolean(school.classes?.length) && (
          <section id="academics" className="scroll-mt-28 bg-[#102a35] px-5 py-20 text-white sm:px-8 sm:py-24">
            <div className="mx-auto max-w-[1120px]">
              <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: accentColor }}>Academics</p>
              <h2 className="mt-3 text-3xl font-black sm:text-5xl">Classes and learning levels</h2>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {school.classes!.map((item) => <article key={item.id} className="rounded-2xl border border-white/10 bg-white/[0.06] p-6 transition hover:bg-white/[0.1]"><BookOpen size={22} style={{ color: accentColor }} /><h3 className="mt-5 text-lg font-bold">{item.name}</h3></article>)}
              </div>
            </div>
          </section>
        )}

        {Boolean(school.buildings?.length) && (
          <section id="campus" className="scroll-mt-28 px-5 py-20 sm:px-8 sm:py-24">
            <div className="mx-auto max-w-[1120px]">
              <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: themeColor }}>Campus</p>
              <h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-5xl">Our school facilities</h2>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {school.buildings!.map((building) => <article key={building.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><Building2 size={22} style={{ color: themeColor }} /><h3 className="mt-4 text-base font-bold text-slate-900">{building.name}</h3>{building.buildingType && <p className="mt-1 text-xs text-slate-500">{building.buildingType}</p>}</article>)}
              </div>
            </div>
          </section>
        )}

        {gallery.length > 0 && (
          <section id="gallery" className="scroll-mt-28 bg-[#eef1ed] px-5 py-20 sm:px-8 sm:py-24">
            <div className="mx-auto max-w-[1120px]">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div><p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: themeColor }}>Photo gallery</p><h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-5xl">Life around our campus</h2></div>
                <span className="text-xs font-semibold text-slate-500">{gallery.length} {gallery.length === 1 ? "photo" : "photos"}</span>
              </div>
              <div className="mt-10 grid auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[220px] sm:gap-4 md:grid-cols-4">
                {gallery.map((url, index) => (
                  <button key={url} type="button" onClick={() => setLightboxIndex(index)} aria-label={`View ${imageAlt(school.name, index)}`} className={`group relative overflow-hidden rounded-2xl bg-slate-200 text-left ${index === 0 ? "col-span-2 row-span-2" : ""}`}>
                    <img src={url} alt={imageAlt(school.name, index)} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                    <span className="absolute inset-0 grid place-items-center bg-black/0 text-white transition group-hover:bg-black/25"><ZoomIn className="opacity-0 transition group-hover:opacity-100" size={28} /></span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        <section id="contact" className="scroll-mt-28 px-5 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto grid max-w-[1120px] gap-8 lg:grid-cols-[1fr_.85fr]">
            <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200 sm:p-10">
              <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: themeColor }}>Contact</p>
              <h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">Get in touch with {school.name}</h2>
              <div className="mt-8 space-y-5">
                {location && <p className="flex items-start gap-3 text-sm leading-6 text-slate-600"><MapPin className="mt-0.5 shrink-0" size={19} style={{ color: themeColor }} />{location}</p>}
                {school.phone && <a href={`tel:${school.phone.replace(/[^+\d]/g, "")}`} className="flex items-center gap-3 text-sm text-slate-600 hover:text-slate-950"><Phone size={19} style={{ color: themeColor }} />{school.phone}</a>}
                {school.email && <a href={`mailto:${school.email}`} className="flex items-center gap-3 text-sm text-slate-600 hover:text-slate-950"><Mail size={19} style={{ color: themeColor }} />{school.email}</a>}
              </div>
              <div className="mt-9 flex flex-wrap gap-3">
                {school.mapsUrl && <a href={school.mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white" style={{ backgroundColor: themeColor }}><MapPin size={16} /> View location <ArrowRight size={15} /></a>}
                <Link to={portalUrl} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">School portal <ShieldCheck size={16} /></Link>
              </div>
            </div>
            <div className="flex flex-col justify-between rounded-3xl p-8 text-white sm:p-10" style={{ background: `linear-gradient(145deg, ${themeColor}, #102a35)` }}>
              <div><p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: accentColor }}>Admissions & enquiries</p><h3 className="mt-4 text-3xl font-black">Speak directly with the school</h3><p className="mt-4 text-sm leading-7 text-white/75">For admission details, class availability or a campus visit, contact the school using its published phone or email address.</p></div>
              <div className="mt-8 space-y-3">
                {school.phone && <a href={`tel:${school.phone.replace(/[^+\d]/g, "")}`} className="flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold text-slate-950" style={{ backgroundColor: accentColor }}><Phone size={16} /> Call the school</a>}
                {school.email && <a href={`mailto:${school.email}`} className="flex items-center justify-center gap-2 rounded-xl border border-white/25 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/10"><Mail size={16} /> Email the school</a>}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#102a35] px-5 py-8 text-white/65 sm:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-col items-center justify-between gap-4 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} {school.name}. All rights reserved.</p>
          <Link to="/" className="font-semibold transition hover:text-white">Powered by SchoolOS</Link>
        </div>
      </footer>

      <AnimatePresence>
        {lightboxIndex !== null && gallery[lightboxIndex] && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4 sm:p-8" onClick={() => setLightboxIndex(null)}>
            <button type="button" aria-label="Close image viewer" onClick={() => setLightboxIndex(null)} className="absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><X size={21} /></button>
            {gallery.length > 1 && <button type="button" aria-label="Previous image" onClick={(event) => { event.stopPropagation(); setLightboxIndex((current) => current === null ? null : (current - 1 + gallery.length) % gallery.length); }} className="absolute left-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-8"><ArrowLeft size={20} /></button>}
            <img src={gallery[lightboxIndex]} alt={imageAlt(school.name, lightboxIndex)} onClick={(event) => event.stopPropagation()} className="max-h-[86vh] max-w-[90vw] rounded-xl object-contain shadow-2xl" />
            {gallery.length > 1 && <button type="button" aria-label="Next image" onClick={(event) => { event.stopPropagation(); setLightboxIndex((current) => current === null ? null : (current + 1) % gallery.length); }} className="absolute right-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-8"><ArrowRight size={20} /></button>}
            <p className="absolute bottom-4 text-xs font-semibold text-white/70">{lightboxIndex + 1} / {gallery.length}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
