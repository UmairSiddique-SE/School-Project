import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, MessageCircle, RefreshCw, Send } from 'lucide-react';
import apiClient from '@/api/apiClient';
import { toast } from 'sonner';

type ContactStudent = { id: string; name: string; admissionNo?: string };
type Thread = { id: string; studentId: string; subject: string; parentUserId: string; teacherUserId: string; messages?: Array<{ body: string; createdAt: string; senderName: string }> };
type Message = { id: string; body: string; senderId: string; senderName: string; senderRole: string; createdAt: string; isRead: boolean };

type Props = { fixedStudentId?: string };

export default function CommunicationInbox({ fixedStudentId }: Props) {
  const [students, setStudents] = useState<ContactStudent[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState('');
  const [studentId, setStudentId] = useState(fixedStudentId || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [contacts, inbox] = await Promise.all([
        apiClient.get('/communication/students'),
        apiClient.get('/communication/threads'),
      ]);
      const contactRows = Array.isArray(contacts.data) ? contacts.data : [];
      const threadRows = Array.isArray(inbox.data) ? inbox.data : [];
      setStudents(contactRows);
      setThreads(threadRows);
      if (!studentId && contactRows[0]?.id) setStudentId(fixedStudentId || contactRows[0].id);
      if (selectedThreadId && !threadRows.some((thread: Thread) => thread.id === selectedThreadId)) {
        setSelectedThreadId('');
        setMessages([]);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  }, [fixedStudentId, selectedThreadId, studentId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (fixedStudentId) setStudentId(fixedStudentId); }, [fixedStudentId]);

  const selectedThread = useMemo(() => threads.find((thread) => thread.id === selectedThreadId), [threads, selectedThreadId]);

  const openThread = async (threadId: string) => {
    setSelectedThreadId(threadId);
    try {
      const response = await apiClient.get(`/communication/threads/${threadId}/messages`);
      setMessages(Array.isArray(response.data) ? response.data : []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to open conversation.');
    }
  };

  const createThread = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!studentId || !subject.trim()) return;
    setSending(true);
    try {
      const response = await apiClient.post('/communication/threads', { studentId, subject: subject.trim() });
      setSubject('');
      await load();
      if (response.data?.id) await openThread(response.data.id);
      toast.success('Conversation started.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to start conversation.');
    } finally {
      setSending(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedThreadId || !message.trim()) return;
    setSending(true);
    try {
      await apiClient.post(`/communication/threads/${selectedThreadId}/messages`, { body: message.trim() });
      setMessage('');
      await openThread(selectedThreadId);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-lg font-black text-foreground"><MessageCircle size={19} className="text-primary" /> School Messages</h2><p className="mt-1 text-xs text-muted-foreground">Private conversations between a parent and the student's assigned teacher.</p></div>
        <button onClick={() => void load()} className="rounded-lg border border-border p-2 text-muted-foreground" title="Refresh"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /></button>
      </div>

      <form onSubmit={createThread} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        {!fixedStudentId && (
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)} required className="min-w-0 rounded-xl border border-border bg-background p-3 text-sm">
            <option value="">Select student</option>
            {students.map((student) => <option key={student.id} value={student.id}>{student.name}{student.admissionNo ? ` · ${student.admissionNo}` : ''}</option>)}
          </select>
        )}
        <input value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={160} placeholder="Conversation subject" className="min-w-0 rounded-xl border border-border bg-background p-3 text-sm" />
        <button disabled={sending || !studentId} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{sending ? <Loader2 size={15} className="animate-spin" /> : <MessageCircle size={15} />} Start</button>
      </form>

      {loading ? <div className="flex justify-center py-8"><Loader2 className="animate-spin text-primary" /></div> : (
        <div className="grid min-h-[320px] gap-3 lg:grid-cols-[minmax(220px,0.8fr)_1.5fr]">
          <div className="space-y-2">
            {threads.length === 0 ? <p className="rounded-xl bg-muted/40 p-4 text-xs text-muted-foreground">No conversations yet.</p> : threads.map((thread) => (
              <button key={thread.id} onClick={() => void openThread(thread.id)} className={`w-full rounded-xl border p-3 text-left transition-colors ${selectedThreadId === thread.id ? 'border-primary/40 bg-primary/5' : 'border-border bg-background hover:bg-muted/40'}`}>
                <p className="truncate text-sm font-bold text-foreground">{thread.subject}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{thread.messages?.[0]?.body || 'Open conversation'}</p>
              </button>
            ))}
          </div>
          <div className="flex min-h-[320px] flex-col rounded-xl border border-border bg-background">
            {selectedThread ? (
              <>
                <div className="border-b border-border p-3"><p className="text-sm font-bold text-foreground">{selectedThread.subject}</p><p className="text-[10px] text-muted-foreground">Student conversation</p></div>
                <div className="flex-1 space-y-3 overflow-y-auto p-3">
                  {messages.length === 0 ? <p className="py-8 text-center text-xs text-muted-foreground">No messages yet. Send the first message.</p> : messages.map((item) => (
                    <div key={item.id} className="max-w-[90%] rounded-xl bg-muted/60 p-3">
                      <div className="flex items-center justify-between gap-3"><span className="text-xs font-bold text-foreground">{item.senderName}</span><span className="text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</span></div>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{item.body}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendMessage} className="flex gap-2 border-t border-border p-3">
                  <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={10000} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-border bg-card px-3 py-2 text-sm" />
                  <button disabled={sending || !message.trim()} className="rounded-xl bg-primary px-4 text-white disabled:opacity-50"><Send size={16} /></button>
                </form>
              </>
            ) : <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-muted-foreground">Choose a conversation to view messages.</div>}
          </div>
        </div>
      )}
    </section>
  );
}
