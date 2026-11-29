import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, Award, BookOpen, Building2, CheckCircle2, ChevronRight,
  ChevronDown,
  GraduationCap, Library, Mail, MapPin, Menu, Phone, ShieldCheck,
  Sparkles, Users, X,
} from "lucide-react";
import { toast } from "sonner";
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

export default function SchoolPublicLanding() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [school, setSchool] = useState<SchoolPublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const [enquirySent, setEnquirySent] = useState(false);
  const [enquiry, setEnquiry] = useState({ studentName: "", phone: "", grade: "", message: "" });

  useEffect(() => {
    if (!schoolSlug) return;
    setLoading(true);
    apiClient
      .get(`/public/tenant/slug/${encodeURIComponent(schoolSlug)}`)
      .then(({ data }) => {
        if (!data.isActive) {
          setError("This school's public website is currently offline.");
          return;
        }
        setSchool(data);
        setError(null);
        document.title = `${data.name} — Official School Website`;
      })
      .catch(() => setError("School portal not found or inactive."))
      .finally(() => setLoading(false));
  }, [schoolSlug]);

  const submitEnquiry = (event: React.FormEvent) => {
    event.preventDefault();
    if (!enquiry.studentName.trim() || !enquiry.phone.trim()) {
      toast.error("Please enter the student name and contact number.");
      return;
    }
    setEnquirySent(true);
    toast.success("Admissions enquiry submitted.");
  };

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f7f5ef]">
        <div className="text-center">
          <div className="mx-auto h-14 w-14 animate-spin rounded-full border-4 border-[#0d3b66] border-t-[#d6b36a]" />
          <p className="mt-4 text-xs font-black uppercase tracking-[0.22em] text-[#0d3b66]">Opening campus</p>
        </div>
      </div>
    );
  }

  if (error || !school) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f5ef] px-5">
        <div className="max-w-md rounded-[32px] border border-[#d9d2c3] bg-white p-8 text-center shadow-xl">
          <Building2 className="mx-auto text-[#0d3b66]" size={38} />
          <h1 className="mt-5 text-2xl font-black text-[#102a43]">School Not Available</h1>
          <p className="mt-2 text-sm text-slate-500">{error}</p>
          <Link to="/school-login" className="mt-6 inline-flex rounded-xl bg-[#0d3b66] px-5 py-3 text-sm font-bold text-white">Browse schools</Link>
        </div>
      </main>
    );
  }

  const location = [school.address, school.city, school.country].filter(Boolean).join(", ");
  const primaryName = school.principalName || school.adminContact?.name || "School Principal";
  const mission = school.mission || "To provide a safe, inclusive and inspiring environment where every learner develops knowledge, character and confidence.";
  const vision = school.vision || "To shape responsible, curious and successful citizens prepared to contribute positively to society.";
  const gallery = school.galleryUrls?.filter(Boolean).slice(0, 8) || [];
  const themeColor = /^#[0-9a-f]{6}$/i.test(school.themeColor || "") ? school.themeColor! : "#064e3b";
  const accentColor = /^#[0-9a-f]{6}$/i.test(school.accentColor || "") ? school.accentColor! : "#d6b36a";
  const heroTitle = school.heroTitle || "Character. Knowledge. A brighter future.";
  const heroSubtitle = school.heroSubtitle || `Welcome to ${school.name}, a distinguished learning community committed to excellence, discipline and purposeful growth.`;
  const nav = [
    ["About", "#about"], ["Academics", "#academics"], ["Campus", "#campus"],
    ["Admissions", "#admissions"], ["Gallery", "#gallery"], ["Contact", "#contact"],
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f8f7f2] text-[#17324d] selection:text-[#102a43]" style={{ ["--school-theme" as string]: themeColor, ["--school-accent" as string]: accentColor }}>
      <div className="relative z-50 px-5 text-white sm:px-8" style={{ backgroundColor: themeColor }}>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2 py-2 text-[11px] font-semibold">
          <div className="flex flex-wrap items-center gap-4">
            {school.phone && <span className="flex items-center gap-1.5"><Phone size={11} /> {school.phone}</span>}
            {school.email && <span className="flex items-center gap-1.5"><Mail size={11} /> {school.email}</span>}
          </div>
          <div className="flex items-center gap-4">
            <Link to={`/${school.slug}/login`} className="hover:text-[#ecd79f]">Student / Teacher / Admin Login</Link>
          </div>
        </div>
      </div>
      <div className="relative z-40 flex overflow-hidden text-[11px] font-black text-[#102a43]" style={{ backgroundColor: accentColor }}>
        <div className="shrink-0 px-4 py-2.5 text-white" style={{ backgroundColor: themeColor }}>Admissions &amp; News</div>
        <div className="min-w-full whitespace-nowrap py-2.5" style={{ animation: "school-news-ticker 18s linear infinite" }}>
          <span className="mx-6">{school.newsText || "Admissions 2026 are open"}</span>
          <span className="mx-6">•</span>
          <span className="mx-6">Visit the campus for a guided tour</span>
          <span className="mx-6">•</span>
          <span className="mx-6">{school.name} official portal</span>
        </div>
      </div>
      {school.offlineNotice && (
        <div className="bg-[#102a43] px-4 py-2 text-center text-xs font-bold text-white">
          {school.offlineNotice.title}: {school.offlineNotice.message}
        </div>
      )}

      <header className="sticky top-0 z-40 overflow-visible border-b border-white/20 bg-white/95 shadow-[0_8px_30px_rgba(6,78,59,.12)] backdrop-blur-xl" style={school.headerImageUrl ? { backgroundImage: `linear-gradient(rgba(255,255,255,.90),rgba(255,255,255,.90)),url("${school.headerImageUrl}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
        <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${themeColor}, ${accentColor})` }} />
        <div className="relative mx-auto flex max-w-[1240px] items-center justify-between px-5 py-3.5 sm:px-8">
          <Link to={`/school/${school.slug}`} className="flex min-w-0 items-center gap-3 text-[#102a43]">
            {school.logoUrl ? (
              <img src={school.logoUrl} alt="" className="h-14 w-14 rounded-full border-2 border-[#047857] bg-white object-cover shadow-md" />
            ) : (
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-4 border-[#d1fae5] bg-gradient-to-br from-[#047857] to-[#064e3b] font-black text-white shadow-md">{school.name[0]}</span>
            )}
            <span>
              <b className="block max-w-[260px] truncate text-[16px] leading-tight sm:text-xl" style={{ color: themeColor }}>{school.name}</b>
              <span className="mt-1 flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.18em] text-[#b29350]">
                <ShieldCheck size={10} /> {school.websiteTagline || "Knowledge • Character • Excellence"}
              </span>
            </span>
          </Link>
          <nav className="hidden items-center gap-7 lg:flex">
            {nav.map(([label, href]) => (
              <a key={href} href={href} className="border-b-2 border-transparent py-2 text-xs font-bold text-[#475569] transition hover:border-[#047857] hover:text-[#047857]">{label}</a>
            ))}
          </nav>
          <div className="relative flex items-center gap-2">
            <button type="button" onClick={() => setPortalMenuOpen((open) => !open)} className="hidden items-center gap-2 rounded-full px-5 py-3 text-xs font-black text-white shadow-lg transition hover:-translate-y-0.5 sm:flex" style={{ backgroundColor: themeColor }}>
              <ShieldCheck size={14} /> Sign in <ChevronDown size={13} className={`transition ${portalMenuOpen ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence>
              {portalMenuOpen && (
                <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} className="absolute right-0 top-[calc(100%+12px)] z-50 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_18px_50px_rgba(15,23,42,.18)]">
                  <p className="px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">Choose portal</p>
                  {[
                    ["View School Portal", "School Admin", `/${school.slug}/login?role=school_admin`, ShieldCheck],
                    ["Teacher Portal", "Faculty access", `/${school.slug}/login?role=teacher`, Users],
                    ["Student LMS", "Student access", `/${school.slug}/login?role=student`, GraduationCap],
                  ].map(([label, copy, href, Icon]) => (
                    <Link key={String(label)} to={String(href)} onClick={() => setPortalMenuOpen(false)} className="group flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-slate-50">
                      <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ backgroundColor: themeColor }}><Icon size={16} /></span>
                      <span><b className="block text-xs text-slate-800">{String(label)}</b><small className="mt-0.5 block text-[10px] text-slate-500">{String(copy)}</small></span>
                      <ChevronRight size={14} className="ml-auto text-slate-300 transition group-hover:translate-x-1" />
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            <button aria-label="Open menu" onClick={() => setMenuOpen((value) => !value)} className="grid h-10 w-10 place-items-center rounded-full border border-[#dfe7e2] text-[#064e3b] lg:hidden">
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menuOpen && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mx-4 rounded-2xl border border-white/20 bg-[#102a43]/95 p-4 shadow-2xl backdrop-blur-xl lg:hidden">
              {nav.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-4 py-3 text-sm font-bold text-white hover:bg-white/10">{label}</a>)}
              <Link to={`/${school.slug}/login`} className="mt-2 block rounded-xl bg-[#d6b36a] px-4 py-3 text-center text-sm font-black text-[#102a43]">Open Portal</Link>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <section className="relative min-h-[720px] overflow-hidden bg-[#102a43]">
        {school.heroImageUrl ? (
          <img src={school.heroImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 78% 26%, ${accentColor}66, transparent 22%), linear-gradient(135deg, ${themeColor} 0%, ${themeColor} 48%, #0f766e 100%)` }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-transparent" />
        <div className="relative mx-auto flex min-h-[650px] max-w-[1240px] items-center px-5 pb-16 pt-16 sm:px-8">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }} className="max-w-[680px]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d6b36a]/40 bg-[#102a43]/50 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#ecd79f] backdrop-blur-md">
              <Sparkles size={13} /> Admissions now open
            </div>
            <h1 className="text-[48px] font-black leading-[1.02] tracking-[-0.04em] text-white sm:text-[72px]">
              {heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-slate-100/85 sm:text-lg">
              {heroSubtitle}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#admissions" className="inline-flex items-center gap-2 rounded-full bg-[#d6b36a] px-7 py-4 text-sm font-black text-[#102a43] shadow-xl shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#e3c886]">
                Apply for admission <ArrowRight size={16} />
              </a>
              <a href="#about" className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-7 py-4 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/20">
                Discover our school
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="relative z-10 -mt-14 px-5 sm:px-8">
        <div className="mx-auto grid max-w-[1120px] overflow-hidden rounded-[28px] border border-[#e1dccd] bg-white shadow-[0_24px_70px_rgba(16,42,67,.14)] sm:grid-cols-3">
          {[
            [GraduationCap, "Academic Excellence", "A strong foundation for lifelong success"],
            [Users, "Student Community", "Guidance, support and belonging"],
            [Award, "Future Ready", "Skills, values and confidence"],
          ].map(([Icon, title, text], index) => (
            <div key={String(title)} className={`flex items-center gap-4 px-7 py-7 ${index > 0 ? "border-t border-[#ece8dc] sm:border-l sm:border-t-0" : ""}`}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#0d3b66]/8 text-[#0d3b66]"><Icon size={22} /></span>
              <span><b className="block text-sm text-[#102a43]">{String(title)}</b><small className="mt-1 block text-xs leading-5 text-slate-500">{String(text)}</small></span>
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="px-5 py-24 sm:px-8">
        <div className="mx-auto grid max-w-[1120px] gap-14 lg:grid-cols-[1fr_.92fr] lg:items-center">
          <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="relative">
            <div className="overflow-hidden rounded-[36px] bg-[#102a43] p-3 shadow-2xl">
              {school.heroImageUrl ? (
                <img src={school.heroImageUrl} alt={school.name} className="h-[430px] w-full rounded-[28px] object-cover" />
              ) : (
                <div className="grid h-[430px] place-items-center rounded-[28px] bg-[linear-gradient(135deg,#174d70,#102a43)]">
                  {school.logoUrl ? <img src={school.logoUrl} alt="" className="h-32 w-32 rounded-full border-8 border-white/10 bg-white object-cover" /> : <GraduationCap className="text-[#d6b36a]" size={84} />}
                </div>
              )}
            </div>
            <div className="absolute -bottom-6 -right-2 max-w-[250px] rounded-2xl border border-[#e7dfcc] bg-white p-5 shadow-xl sm:right-[-28px]">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#a68a4a]">Campus leadership</p>
              <p className="mt-2 text-sm font-black text-[#102a43]">{primaryName}</p>
              <p className="mt-1 text-xs text-slate-500">Head of Institution</p>
            </div>
          </motion.div>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#a68a4a]">About our institution</p>
            <h2 className="mt-3 text-4xl font-black leading-tight tracking-[-0.03em] text-[#102a43] sm:text-5xl">
              Education with purpose and distinction
            </h2>
            <p className="mt-5 leading-7 text-slate-600">Welcome to {school.name}. We combine strong academics with character development, creativity and a caring community.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[["Our mission", mission, Award], ["Our vision", vision, Sparkles]].map(([title, copy, Icon]) => (
                <div key={String(title)} className="rounded-[24px] border border-[#e5dfcf] bg-white p-6 shadow-sm">
                  <Icon size={21} className="text-[#b29350]" />
                  <h3 className="mt-4 text-sm font-black text-[#102a43]">{String(title)}</h3>
                  <p className="mt-2 text-xs leading-6 text-slate-600">{String(copy)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="academics" className="bg-[#102a43] px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-[1120px]">
          <div className="max-w-xl">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#d6b36a]">Academic programmes</p>
            <h2 className="mt-3 text-4xl font-black tracking-[-0.03em] text-white sm:text-5xl">Learning for every stage</h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {(school.classes?.length ? school.classes : [
              { id: "primary", name: "Primary School", numeric: 1 },
              { id: "middle", name: "Middle School", numeric: 6 },
              { id: "secondary", name: "Secondary School", numeric: 9 },
            ]).slice(0, 6).map((item, index) => (
              <motion.article key={item.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.07 }} className="group rounded-[28px] border border-white/10 bg-white/[0.055] p-7 transition hover:-translate-y-1 hover:border-[#d6b36a]/50 hover:bg-white/[0.09]">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d6b36a] text-[#102a43]"><BookOpen size={21} /></div>
                <h3 className="mt-7 text-xl font-black text-white">{item.name}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-300">A balanced programme combining strong subject knowledge, practical learning and personal development.</p>
                <div className="mt-6 flex items-center gap-2 text-xs font-black uppercase tracking-[0.12em] text-[#d6b36a]">Explore programme <ChevronRight size={14} /></div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section id="campus" className="px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-[1120px]">
          <div className="flex flex-col items-end justify-between gap-5 md:flex-row">
            <div><p className="text-xs font-black uppercase tracking-[0.22em] text-[#a68a4a]">Campus life</p><h2 className="mt-3 text-4xl font-black tracking-[-0.03em] text-[#102a43] sm:text-5xl">A place to belong</h2></div>
            <p className="max-w-md text-sm leading-7 text-slate-600">Modern learning spaces, organised support and a welcoming environment for every student.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [Library, "Library", "Knowledge and quiet study"],
              [BookOpen, "Science Labs", "Discovery through practice"],
              [Building2, "Modern Campus", "Purpose-built classrooms"],
              [Users, "Student Support", "Care and guidance"],
            ].map(([Icon, title, text]) => (
              <article key={String(title)} className="rounded-[26px] border border-[#e5dfcf] bg-white p-6 shadow-[0_14px_40px_rgba(16,42,67,.06)]">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f2eee2] text-[#0d3b66]"><Icon size={21} /></div>
                <h3 className="mt-5 text-base font-black text-[#102a43]">{String(title)}</h3>
                <p className="mt-2 text-xs leading-6 text-slate-500">{String(text)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {gallery.length > 0 && (
        <section id="gallery" className="bg-[#edeae0] px-5 py-24 sm:px-8">
          <div className="mx-auto max-w-[1120px]">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#a68a4a]">Campus gallery</p>
            <h2 className="mt-3 text-4xl font-black tracking-[-0.03em] text-[#102a43] sm:text-5xl">Moments that matter</h2>
            <div className="mt-10 grid auto-rows-[220px] grid-cols-2 gap-4 md:grid-cols-4">
              {gallery.map((url, index) => (
                <motion.img key={url} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} src={url} alt={`Campus ${index + 1}`} className={`h-full w-full rounded-[22px] object-cover ${index === 0 ? "col-span-2 row-span-2" : ""}`} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="admissions" className="px-5 py-24 sm:px-8">
        <div className="mx-auto grid max-w-[1120px] overflow-hidden rounded-[36px] bg-[#102a43] lg:grid-cols-[.95fr_1.05fr]">
          <div className="relative overflow-hidden p-8 text-white sm:p-12">
            <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-[#d6b36a]/15 blur-3xl" />
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#d6b36a]">Admissions 2026</p>
            <h2 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">Begin your child’s journey</h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">Our admissions team will guide your family through every step. Send an enquiry and we will contact you.</p>
            <div className="mt-8 space-y-3">
              {["Completed application", "Student interview and assessment", "Campus visit and confirmation"].map((item) => (
                <div key={item} className="flex items-center gap-3 text-sm text-slate-200"><CheckCircle2 size={17} className="text-[#d6b36a]" /> {item}</div>
              ))}
            </div>
          </div>
          <div className="m-3 rounded-[28px] bg-white p-6 sm:p-9">
            {enquirySent ? (
              <div className="grid min-h-[420px] place-items-center text-center">
                <div><CheckCircle2 size={48} className="mx-auto text-emerald-500" /><h3 className="mt-5 text-2xl font-black text-[#102a43]">Enquiry received</h3><p className="mt-2 text-sm text-slate-500">Our admissions team will contact you shortly.</p></div>
              </div>
            ) : (
              <form onSubmit={submitEnquiry} className="space-y-4">
                <h3 className="text-xl font-black text-[#102a43]">Admissions enquiry</h3>
                <label className="block text-xs font-bold text-slate-600">Student name *<input required value={enquiry.studentName} onChange={(event) => setEnquiry({ ...enquiry, studentName: event.target.value })} className="mt-2 w-full rounded-xl border border-[#ddd7c8] px-4 py-3 text-sm outline-none focus:border-[#b29350]" /></label>
                <label className="block text-xs font-bold text-slate-600">Contact number *<input required value={enquiry.phone} onChange={(event) => setEnquiry({ ...enquiry, phone: event.target.value })} placeholder="03XXXXXXXXX" className="mt-2 w-full rounded-xl border border-[#ddd7c8] px-4 py-3 text-sm outline-none focus:border-[#b29350]" /></label>
                <label className="block text-xs font-bold text-slate-600">Seeking admission in<input value={enquiry.grade} onChange={(event) => setEnquiry({ ...enquiry, grade: event.target.value })} placeholder="Grade or class" className="mt-2 w-full rounded-xl border border-[#ddd7c8] px-4 py-3 text-sm outline-none focus:border-[#b29350]" /></label>
                <label className="block text-xs font-bold text-slate-600">Message<textarea rows={4} value={enquiry.message} onChange={(event) => setEnquiry({ ...enquiry, message: event.target.value })} className="mt-2 w-full resize-none rounded-xl border border-[#ddd7c8] px-4 py-3 text-sm outline-none focus:border-[#b29350]" /></label>
                <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#102a43] py-3.5 text-sm font-black text-white transition hover:bg-[#174d70]">Submit enquiry <ArrowRight size={16} /></button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section id="contact" className="border-t border-[#e5dfcf] bg-white px-5 py-20 sm:px-8">
        <div className="mx-auto grid max-w-[1120px] gap-10 md:grid-cols-[1fr_.8fr]">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#a68a4a]">Get in touch</p>
            <h2 className="mt-3 text-4xl font-black text-[#102a43]">Visit our campus</h2>
            <div className="mt-7 space-y-4 text-sm text-slate-600">
              {school.mapsUrl ? (
                <a href={school.mapsUrl} target="_blank" rel="noreferrer" className="flex items-start gap-3 transition hover:text-slate-900"><MapPin size={18} className="mt-0.5 shrink-0" />{location}<span className="ml-1 text-xs font-bold" style={{ color: themeColor }}>Open map</span></a>
              ) : (
                <p className="flex items-start gap-3"><MapPin size={18} className="mt-0.5 shrink-0" />{location}</p>
              )}
              {school.phone && <p className="flex items-center gap-3"><Phone size={18} className="text-[#b29350]" />{school.phone}</p>}
              {school.email && <p className="flex items-center gap-3"><Mail size={18} className="text-[#b29350]" />{school.email}</p>}
            </div>
          </div>
          <div className="rounded-[28px] bg-[#f4f1e8] p-7">
            <h3 className="text-lg font-black text-[#102a43]">Campus portal</h3>
            <p className="mt-2 text-sm leading-7 text-slate-600">Students, parents, teachers and administrators can securely access school services.</p>
            <Link to={`/${school.slug}/login`} className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-[#102a43] px-5 py-3.5 text-sm font-black text-white">Sign in to portal <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#0b1f33] px-5 py-8 text-slate-400 sm:px-8">
        <div className="mx-auto flex max-w-[1120px] flex-col items-center justify-between gap-4 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} {school.name}. All rights reserved.</p>
          <div className="flex gap-5"><Link to="/school-login" className="hover:text-white">Browse schools</Link><Link to="/" className="text-[#d6b36a]">Powered by SchoolOS</Link></div>
        </div>
      </footer>
    </div>
  );
}
