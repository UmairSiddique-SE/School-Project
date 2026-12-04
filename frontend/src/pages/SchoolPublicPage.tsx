import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, GraduationCap, MapPin, Phone, Mail, Globe2, School, ShieldCheck } from "lucide-react";
import apiClient from "@/api/apiClient";

type PublicSchool = {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  website?: string | null;
  isActive: boolean;
  offlineNotice?: { title?: string; message?: string } | null;
  adminContact?: { email?: string; phone?: string; address?: string } | null;
};

export default function SchoolPublicPage({ slug }: { slug: string }) {
  const [school, setSchool] = useState<PublicSchool | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient.get(`/public/tenant/slug/${encodeURIComponent(slug)}`)
      .then((response) => {
        if (active) setSchool(response.data as PublicSchool);
      })
      .catch(() => {
        if (active) setError("This school website is not available. Please check the address or contact the platform administrator.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [slug]);

  if (loading) {
    return <main className="min-h-screen grid place-items-center bg-slate-50 text-slate-600">Loading school website…</main>;
  }

  if (error || !school) {
    return <main className="min-h-screen grid place-items-center bg-slate-50 px-6 text-center"><div className="max-w-lg"><School className="mx-auto mb-4 text-slate-400" size={42} /><h1 className="text-2xl font-bold text-slate-900">School website unavailable</h1><p className="mt-2 text-slate-600">{error || "School not found."}</p><a href="https://schoolos.click/" className="mt-6 inline-flex rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white">Visit SchoolOS</a></div></main>;
  }

  const contactEmail = school.adminContact?.email || school.email;
  const contactPhone = school.adminContact?.phone || school.phone;
  const address = school.adminContact?.address || school.address || [school.city, school.country].filter(Boolean).join(", ");

  return (
    <main className="min-h-screen overflow-hidden bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            {school.logoUrl ? <img src={school.logoUrl} alt="" className="h-11 w-11 rounded-xl object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><School size={22} /></span>}
            <span className="min-w-0"><span className="block truncate text-sm font-black sm:text-base">{school.name}</span><span className="block text-xs text-slate-500">Official School Website</span></span>
          </Link>
          <Link to={`/school-login/${encodeURIComponent(school.slug)}`} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-700/15 transition hover:bg-blue-800 sm:px-5 sm:text-sm">
            ERP Login <ArrowRight size={16} />
          </Link>
        </div>
      </header>

      <section className="relative isolate">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,_rgba(59,130,246,.16),_transparent_45%),linear-gradient(135deg,#eff6ff,#ffffff_55%,#f8fafc)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3 py-1.5 text-xs font-bold text-blue-800"><GraduationCap size={15} /> Welcome to our campus</span>
            <h1 className="mt-6 max-w-3xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">{school.name}</h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">A place to learn, grow, and build a brighter future. Explore our school community and access the digital campus portal.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={`/school-login/${encodeURIComponent(school.slug)}`} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-700/20 transition hover:-translate-y-0.5 hover:bg-blue-800">Access School Portal <ArrowRight size={17} /></Link>
              {school.website && <a href={school.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-100"><Globe2 size={16} /> School Website</a>}
            </div>
            {!school.isActive && school.offlineNotice && <div className="mt-8 max-w-xl rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><strong>{school.offlineNotice.title || "School portal notice"}</strong><p className="mt-1">{school.offlineNotice.message}</p></div>}
          </div>
          <div className="rounded-[2rem] border border-white bg-white p-7 shadow-2xl shadow-slate-900/10 sm:p-9">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-700"><ShieldCheck size={28} /></div>
            <h2 className="mt-5 text-2xl font-black">Digital Campus</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">Students, teachers, parents, and school administrators can access their dedicated portals securely.</p>
            <div className="mt-6 space-y-4 border-t border-slate-100 pt-6 text-sm">
              {address && <p className="flex items-start gap-3 text-slate-600"><MapPin size={18} className="mt-0.5 shrink-0 text-blue-700" />{address}</p>}
              {contactPhone && <p className="flex items-center gap-3 text-slate-600"><Phone size={18} className="shrink-0 text-blue-700" />{contactPhone}</p>}
              {contactEmail && <p className="flex items-center gap-3 break-all text-slate-600"><Mail size={18} className="shrink-0 text-blue-700" />{contactEmail}</p>}
            </div>
          </div>
        </div>
      </section>
      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-center text-xs text-slate-500">Powered by <a href="https://schoolos.click" className="font-bold text-blue-700">SchoolOS</a></footer>
    </main>
  );
}
