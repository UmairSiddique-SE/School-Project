import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, FilePlus2, Loader2, Plus, RefreshCw, Send } from 'lucide-react';
import apiClient from '@/api/apiClient';
import { toast } from 'sonner';

type Subject = { id: string; name: string; code?: string };
type SchoolClass = { id: string; name: string; subjects?: Array<{ subject?: Subject }> };
type Question = { id: string; prompt: string; chapter: string; type: string; difficulty: string; marks: number; options: string[] };
type Paper = { id: string; title: string; totalMarks: number; durationMinutes: number; isPublished: boolean; questionIds: string[] };

export default function QuestionBank() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [paperTitle, setPaperTitle] = useState('');
  const [duration, setDuration] = useState('60');
  const [form, setForm] = useState({ chapter: '', topic: '', type: 'MCQ', difficulty: 'MEDIUM', marks: '1', prompt: '', options: '', answerKey: '' });

  const subjects = useMemo(() => classes.find((item) => item.id === classId)?.subjects?.map((item) => item.subject).filter((item): item is Subject => Boolean(item)) || [], [classes, classId]);
  const selectedMarks = useMemo(() => questions.filter((item) => selectedIds.includes(item.id)).reduce((sum, item) => sum + item.marks, 0), [questions, selectedIds]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [classResponse, paperResponse] = await Promise.all([
        apiClient.get('/classes'),
        apiClient.get('/exams/question-papers'),
      ]);
      const rows = Array.isArray(classResponse.data) ? classResponse.data : [];
      setClasses(rows);
      setPapers(Array.isArray(paperResponse.data) ? paperResponse.data : []);
      if (!classId && rows[0]?.id) setClassId(rows[0].id);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load classes and question papers.');
    } finally {
      setLoading(false);
    }
  }, [classId]);

  const loadQuestions = useCallback(async () => {
    if (!classId || !subjectId) { setQuestions([]); return; }
    try {
      const response = await apiClient.get('/exams/question-bank', { params: { classId, subjectId } });
      setQuestions(Array.isArray(response.data) ? response.data : []);
      setSelectedIds([]);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load question bank.');
    }
  }, [classId, subjectId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (subjects.length && !subjects.some((item) => item.id === subjectId)) setSubjectId(subjects[0].id); }, [subjects, subjectId]);
  useEffect(() => { void loadQuestions(); }, [loadQuestions]);

  const addQuestion = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiClient.post('/exams/question-bank', {
        classId, subjectId, ...form,
        marks: Number(form.marks),
        options: form.type === 'MCQ' ? form.options.split('\n').map((item) => item.trim()).filter(Boolean) : [],
      });
      toast.success('Question saved to the school question bank.');
      setForm({ chapter: '', topic: '', type: 'MCQ', difficulty: 'MEDIUM', marks: '1', prompt: '', options: '', answerKey: '' });
      setShowQuestionForm(false);
      await loadQuestions();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to save question.');
    } finally {
      setSaving(false);
    }
  };

  const generatePaper = async () => {
    if (!paperTitle.trim() || !selectedIds.length) { toast.error('Enter a paper title and select questions.'); return; }
    setSaving(true);
    try {
      await apiClient.post('/exams/question-papers', {
        title: paperTitle.trim(), classId, subjectId,
        durationMinutes: Number(duration), totalMarks: selectedMarks,
        questionIds: selectedIds,
      });
      toast.success('Question paper created as a draft.');
      setPaperTitle('');
      setSelectedIds([]);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to create question paper.');
    } finally {
      setSaving(false);
    }
  };

  const publishPaper = async (id: string) => {
    setSaving(true);
    try {
      await apiClient.patch(`/exams/question-papers/${id}/publish`, { published: true });
      toast.success('Question paper published for students.');
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to publish paper.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-black text-foreground">Question Bank & Papers</h1><p className="mt-1 text-sm text-muted-foreground">Build a reusable question bank and publish school-scoped exam papers.</p></div>
        <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-bold text-foreground"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh</button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold text-foreground">Class
          <select value={classId} onChange={(e) => { setClassId(e.target.value); setSubjectId(''); }} className="w-full rounded-xl border border-border bg-card p-3">
            <option value="">Select class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm font-semibold text-foreground">Subject
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full rounded-xl border border-border bg-card p-3">
            <option value="">Select subject</option>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-black text-foreground">Question bank</h2><p className="text-xs text-muted-foreground">{questions.length} questions · {selectedIds.length} selected · {selectedMarks} marks</p></div>
        <button onClick={() => setShowQuestionForm((value) => !value)} disabled={!classId || !subjectId} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><Plus size={15} /> Add question</button>
      </div>

      {showQuestionForm && (
        <form onSubmit={addQuestion} className="grid gap-3 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
          <input required value={form.chapter} onChange={(e) => setForm((v) => ({ ...v, chapter: e.target.value }))} placeholder="Chapter" className="rounded-xl border border-border bg-background p-3 text-sm" />
          <input value={form.topic} onChange={(e) => setForm((v) => ({ ...v, topic: e.target.value }))} placeholder="Topic (optional)" className="rounded-xl border border-border bg-background p-3 text-sm" />
          <select value={form.type} onChange={(e) => setForm((v) => ({ ...v, type: e.target.value }))} className="rounded-xl border border-border bg-background p-3 text-sm"><option value="MCQ">Multiple choice</option><option value="SHORT">Short answer</option><option value="LONG">Long answer</option></select>
          <select value={form.difficulty} onChange={(e) => setForm((v) => ({ ...v, difficulty: e.target.value }))} className="rounded-xl border border-border bg-background p-3 text-sm"><option>EASY</option><option>MEDIUM</option><option>HARD</option></select>
          <input required type="number" min="1" max="100" value={form.marks} onChange={(e) => setForm((v) => ({ ...v, marks: e.target.value }))} placeholder="Marks" className="rounded-xl border border-border bg-background p-3 text-sm" />
          <textarea required maxLength={5000} value={form.prompt} onChange={(e) => setForm((v) => ({ ...v, prompt: e.target.value }))} placeholder="Question text" className="min-h-20 rounded-xl border border-border bg-background p-3 text-sm md:col-span-2" />
          {form.type === 'MCQ' && <textarea required value={form.options} onChange={(e) => setForm((v) => ({ ...v, options: e.target.value }))} placeholder="One option per line" className="min-h-20 rounded-xl border border-border bg-background p-3 text-sm md:col-span-2" />}
          <textarea required value={form.answerKey} onChange={(e) => setForm((v) => ({ ...v, answerKey: e.target.value }))} placeholder="Correct answer / marking key (teacher only)" className="min-h-20 rounded-xl border border-border bg-background p-3 text-sm md:col-span-2" />
          <div className="flex justify-end md:col-span-2"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Save question</button></div>
        </form>
      )}

      <div className="space-y-2">
        {questions.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground"><BookOpen className="mx-auto mb-2 opacity-40" />Select a class and subject to view questions.</div> : questions.map((question) => (
          <label key={question.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-4">
            <input type="checkbox" checked={selectedIds.includes(question.id)} onChange={(e) => setSelectedIds((values) => e.target.checked ? [...values, question.id] : values.filter((id) => id !== question.id))} className="mt-1" />
            <div className="min-w-0 flex-1"><p className="font-semibold text-foreground">{question.prompt}</p><p className="mt-1 text-xs text-muted-foreground">{question.chapter} · {question.type} · {question.difficulty} · {question.marks} marks</p>{question.options?.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{question.options.join(' · ')}</p>}</div>
          </label>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h2 className="font-black text-foreground">Generate paper from selected questions</h2>
        <div className="grid gap-3 md:grid-cols-[1fr_160px_auto]">
          <input value={paperTitle} onChange={(e) => setPaperTitle(e.target.value)} placeholder="Paper title" className="rounded-xl border border-border bg-background p-3 text-sm" />
          <input type="number" min="5" max="600" value={duration} onChange={(e) => setDuration(e.target.value)} className="rounded-xl border border-border bg-background p-3 text-sm" />
          <button onClick={() => void generatePaper()} disabled={saving || !selectedIds.length || !paperTitle.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? <Loader2 size={15} className="animate-spin" /> : <FilePlus2 size={15} />} Create draft ({selectedMarks} marks)</button>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-black text-foreground">Saved papers</h2>
        {papers.length === 0 ? <p className="text-sm text-muted-foreground">No papers created yet.</p> : papers.map((paper) => (
          <div key={paper.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-bold text-foreground">{paper.title}</p><p className="text-xs text-muted-foreground">{paper.totalMarks} marks · {paper.durationMinutes} minutes · {paper.questionIds.length} questions</p></div>
            <div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${paper.isPublished ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>{paper.isPublished ? 'Published' : 'Draft'}</span>{!paper.isPublished && <button onClick={() => void publishPaper(paper.id)} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Send size={13} /> Publish</button>}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
