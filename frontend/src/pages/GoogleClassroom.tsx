import { useCallback, useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, GraduationCap, Link2, Loader2, RefreshCw, School, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import apiClient from '@/api/apiClient';

type Course = { id: string; sectionId: string; googleCourseId: string; name: string; alternateLink?: string | null; sectionName?: string | null; section?: { name: string; class?: { name: string } } };
type Status = { connected: boolean; connection?: { googleEmail: string; role: string; connectedAt: string } | null };
type Overview = { totals: { courses: number; teachersConnected: number; assignments: number; publishedToClassroom: number; syncIssues: number; submissions: number; pendingReview: number; checked: number; overdueMissing: number }; courses: Array<{ sectionId: string; assignmentCount: number; publishedCount: number; missingSubmissions: number }> };

export default function GoogleClassroom() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'SCHOOL_ADMIN';
  const [status, setStatus] = useState<Status>({ connected: false });
  const [courses, setCourses] = useState<Course[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [connection, courseList, overviewResult] = await Promise.all([
        apiClient.get('/integrations/google-classroom/status'),
        apiClient.get('/integrations/google-classroom/courses'),
        isAdmin ? apiClient.get('/integrations/google-classroom/overview').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      ]);
      setStatus(connection.data);
      setCourses(Array.isArray(courseList.data) ? courseList.data : []);
      setOverview(overviewResult.data);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load Google Classroom status');
    } finally { setLoading(false); }
  }, [isAdmin]);

  useEffect(() => { void load(); }, [load]);

  const connect = async () => {
    setBusy(true);
    try {
      const { data } = await apiClient.get('/integrations/google-classroom/connect');
      if (!data.authorizationUrl) throw new Error('Google authorization URL was not returned');
      window.location.assign(data.authorizationUrl);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'Unable to start Google connection');
      setBusy(false);
    }
  };

  const provision = async () => {
    setBusy(true);
    try {
      const { data } = await apiClient.post('/integrations/google-classroom/courses/provision');
      toast.success(`Classroom setup finished: ${data.results?.filter((item: any) => item.status === 'CREATED').length || 0} created`);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to create Google Classroom courses');
    } finally { setBusy(false); }
  };

  const invite = async (sectionId: string) => {
    setInviting(sectionId);
    try {
      const { data } = await apiClient.post(`/integrations/google-classroom/courses/${sectionId}/invite-teachers`, { sectionId });
      const sent = data.results?.filter((item: any) => item.status === 'INVITED').length || 0;
      toast.success(`${sent} teacher invitation(s) sent`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to invite teachers');
    } finally { setInviting(null); }
  };

  const enroll = async (sectionId: string) => {
    setEnrolling(sectionId);
    try {
      const { data } = await apiClient.post(`/integrations/google-classroom/courses/${sectionId}/enroll-students`);
      toast.success(`Student enrollment: ${data.enrolled} added, ${data.skipped} skipped, ${data.failed} failed`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to enroll students');
    } finally { setEnrolling(null); }
  };

  const disconnect = async () => {
    setBusy(true);
    try { await apiClient.post('/integrations/google-classroom/disconnect'); toast.success('Google account disconnected'); await load(); }
    catch (error: any) { toast.error(error?.response?.data?.message || 'Unable to disconnect account'); }
    finally { setBusy(false); }
  };

  return <div className="mx-auto max-w-5xl space-y-6 pb-12">
    <header className="rounded-3xl border border-border bg-card p-6 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600"><GraduationCap size={25}/></div>
        <div><p className="text-xs font-bold uppercase tracking-wider text-blue-600">External learning integration</p><h1 className="text-2xl font-black">Google Classroom</h1></div>
      </div>
      <p className="mt-3 max-w-3xl text-sm text-muted-foreground">SchoolOS classes and sections stay as your main academic records. The school admin creates one Google Classroom course per section; subject teachers join as co-teachers using their own Google accounts.</p>
    </header>

    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3"><ShieldCheck className="text-emerald-600" size={22}/><div><h2 className="font-bold">Google account connection</h2><p className="text-xs text-muted-foreground">{isAdmin ? 'Connect the school administrator Google account that will own the courses.' : 'Connect the Google account matching your SchoolOS teacher email.'}</p></div></div>
        {status.connected ? <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600">Connected</span> : <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-600">Not connected</span>}
      </div>
      {loading ? <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="animate-spin" size={16}/> Checking connection…</div> :
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {status.connected ? <><div className="mr-auto text-sm"><strong>{status.connection?.googleEmail}</strong><p className="text-xs text-muted-foreground">Connected as {status.connection?.role === 'SCHOOL_ADMIN' ? 'School Admin' : 'Teacher'}</p></div><button disabled={busy} onClick={disconnect} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-accent">Disconnect</button></> :
          <button disabled={busy} onClick={connect} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60">{busy ? <Loader2 className="animate-spin" size={16}/> : <Link2 size={16}/>} Connect Google account</button>}
        </div>}
    </section>

    {isAdmin && overview && <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {[
        { label: 'Classrooms', value: overview.totals.courses },
        { label: 'Teachers connected', value: overview.totals.teachersConnected },
        { label: 'Assignments published', value: overview.totals.publishedToClassroom },
        { label: 'Pending review', value: overview.totals.pendingReview },
        { label: 'Overdue missing', value: overview.totals.overdueMissing },
        { label: 'Sync issues', value: overview.totals.syncIssues },
      ].map((item) => <div key={item.label} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</p>
        <p className="mt-2 text-2xl font-black tabular-nums">{item.value}</p>
      </div>)}
    </section>}

    {isAdmin && <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start gap-3"><School className="mt-1 text-blue-600" size={22}/><div><h2 className="font-bold">School Classroom courses</h2><p className="text-xs text-muted-foreground">Create one Google Classroom course for every active SchoolOS class section. Existing mapped courses are not duplicated.</p></div></div>
      <button disabled={!status.connected || busy || loading} onClick={provision} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50">{busy ? <Loader2 className="animate-spin" size={16}/> : <School size={16}/>} Create missing classrooms</button>
      {!status.connected && <p className="mt-2 text-xs text-amber-600">Connect the school admin Google account first.</p>}
    </section>}

    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><BookOpen className="text-blue-600" size={22}/><div><h2 className="font-bold">Connected classes</h2><p className="text-xs text-muted-foreground">{courses.length} mapped course(s)</p></div></div><button onClick={load} className="rounded-lg border border-border p-2 hover:bg-accent" aria-label="Refresh"><RefreshCw size={15}/></button></div>
      {loading ? <p className="text-sm text-muted-foreground">Loading classes…</p> : courses.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-8 text-center"><School className="mx-auto mb-2 text-muted-foreground" size={28}/><p className="font-semibold">No Google Classroom courses yet</p><p className="mt-1 text-xs text-muted-foreground">{isAdmin ? 'Connect the admin account and create missing classrooms.' : 'Ask your school admin to create the classes and invite you as a co-teacher.'}</p></div> :
      <div className="space-y-3">{courses.map(course => <article key={course.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4">
        <div className="flex min-w-0 items-center gap-3"><div className="rounded-xl bg-blue-500/10 p-2 text-blue-600"><BookOpen size={18}/></div><div className="min-w-0"><p className="truncate font-semibold">{course.name}</p><p className="text-xs text-muted-foreground">{course.section?.class?.name || 'Class'} · Section {course.section?.name || course.sectionName || ''}</p></div></div>
        <div className="flex items-center gap-2">{isAdmin && <button disabled={inviting === course.sectionId || !status.connected} onClick={() => invite(course.sectionId)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{inviting === course.sectionId ? <Loader2 className="animate-spin" size={14}/> : <Users size={14}/>} Invite teachers</button>}{isAdmin && <button disabled={enrolling === course.sectionId || !status.connected} onClick={() => enroll(course.sectionId)} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{enrolling === course.sectionId ? <Loader2 className="animate-spin" size={14}/> : <Users size={14}/>} Enroll students</button>}{course.alternateLink && <a href={course.alternateLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"><ExternalLink size={14}/> Open Classroom</a>}</div>
      </article>)}</div>}
    </section>
    <p className="flex items-start gap-2 text-xs text-muted-foreground"><CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={15}/> Google Drive stores Classroom assignment and student work files. SchoolOS stores course mappings and academic records; it does not copy student files into Cloudinary through this integration.</p>
  </div>;
}
