import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Save, Send } from 'lucide-react';
import apiClient from '@/api/apiClient';
import { toast } from 'sonner';

type Config = { isEnabled: boolean; hasPhoneNumberId: boolean; hasAccessToken: boolean; encryptionReady: boolean };
type DeliveryLog = { id: string; recipientPhone: string; eventType: string; templateName: string; status: string; errorMessage?: string | null; createdAt: string };

export default function WhatsAppSettings() {
  const [config, setConfig] = useState<Config>({ isEnabled: false, hasPhoneNumberId: false, hasAccessToken: false, encryptionReady: false });
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [logs, setLogs] = useState<DeliveryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [test, setTest] = useState({ recipientPhone: '', templateName: '', eventType: 'SCHOOL_NOTICE', variables: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, logResponse] = await Promise.all([
        apiClient.get('/notifications/whatsapp/config'),
        apiClient.get('/notifications/whatsapp/logs'),
      ]);
      setConfig(cfg.data);
      setEnabled(Boolean(cfg.data?.isEnabled));
      setLogs(Array.isArray(logResponse.data) ? logResponse.data : []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to load WhatsApp settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await apiClient.put('/notifications/whatsapp/config', {
        phoneNumberId: phoneNumberId.trim() || undefined,
        accessToken: accessToken.trim() || undefined,
        isEnabled: enabled,
      });
      setConfig((value) => ({ ...value, ...response.data, isEnabled: enabled }));
      setPhoneNumberId('');
      setAccessToken('');
      toast.success('WhatsApp settings saved. Access token is encrypted and will not be shown again.');
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to save WhatsApp settings.');
    } finally {
      setSaving(false);
    }
  };

  const sendTemplate = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      const response = await apiClient.post('/notifications/whatsapp/send-template', {
        recipientPhone: test.recipientPhone,
        templateName: test.templateName,
        eventType: test.eventType,
        variables: test.variables.split('\n').map((value) => value.trim()).filter(Boolean),
      });
      toast.success(`WhatsApp request logged: ${response.data?.status || 'processed'}`);
      await load();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Unable to send WhatsApp template.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-5">
        <div><h1 className="text-2xl font-black text-foreground">WhatsApp Cloud API</h1><p className="mt-1 text-sm text-muted-foreground">Connect this school’s approved Meta WhatsApp Business account.</p></div>
        <button onClick={() => void load()} className="rounded-xl border border-border p-2.5 text-muted-foreground"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
      </div>

      <div className={`flex items-start gap-3 rounded-2xl border p-4 ${config.encryptionReady ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-amber-500/20 bg-amber-500/5'}`}>
        {config.encryptionReady ? <CheckCircle2 className="mt-0.5 text-emerald-600" size={18} /> : <AlertTriangle className="mt-0.5 text-amber-600" size={18} />}
        <div><p className="text-sm font-bold text-foreground">{config.encryptionReady ? 'Token encryption is ready' : 'Backend encryption key is not configured'}</p><p className="mt-1 text-xs text-muted-foreground">{config.encryptionReady ? 'Access tokens will be encrypted at rest with AES-256-GCM.' : 'A platform administrator must set WHATSAPP_TOKEN_ENCRYPTION_KEY (32+ random characters) in the backend host before saving an access token.'}</p></div>
      </div>

      <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3"><h2 className="font-black text-foreground">Business connection</h2><label className="flex items-center gap-2 text-sm font-semibold text-foreground"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Enable WhatsApp</label></div>
        <label className="block space-y-1 text-sm font-semibold text-foreground">Phone Number ID
          <input value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} placeholder={config.hasPhoneNumberId ? 'Saved — enter only to replace' : 'Meta WhatsApp Phone Number ID'} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
        </label>
        <label className="block space-y-1 text-sm font-semibold text-foreground">Permanent access token
          <input type="password" autoComplete="new-password" value={accessToken} onChange={(e) => setAccessToken(e.target.value)} placeholder={config.hasAccessToken ? 'Saved securely — enter only to rotate' : 'Paste Meta access token'} className="w-full rounded-xl border border-border bg-background p-3 text-sm" />
          <span className="block text-xs font-normal text-muted-foreground">The token is never returned by the API. Leave blank to keep the current saved token.</span>
        </label>
        <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Phone ID saved: {config.hasPhoneNumberId ? 'Yes' : 'No'} · Token saved: {config.hasAccessToken ? 'Yes' : 'No'}</p><button disabled={saving || !config.encryptionReady && Boolean(accessToken.trim())} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save settings</button></div>
      </form>

      <form onSubmit={sendTemplate} className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div><h2 className="font-black text-foreground">Send approved template</h2><p className="mt-1 text-xs text-muted-foreground">Use a template already approved in Meta WhatsApp Manager.</p></div>
        <div className="grid gap-3 md:grid-cols-2">
          <input required value={test.recipientPhone} onChange={(e) => setTest((v) => ({ ...v, recipientPhone: e.target.value }))} placeholder="Recipient with country code e.g. +923001234567" className="rounded-xl border border-border bg-background p-3 text-sm" />
          <input required value={test.templateName} onChange={(e) => setTest((v) => ({ ...v, templateName: e.target.value }))} placeholder="Approved template name" className="rounded-xl border border-border bg-background p-3 text-sm" />
          <select value={test.eventType} onChange={(e) => setTest((v) => ({ ...v, eventType: e.target.value }))} className="rounded-xl border border-border bg-background p-3 text-sm">{['SCHOOL_NOTICE', 'ABSENCE_ALERT', 'LATE_ARRIVAL', 'FEE_REMINDER', 'PAYMENT_CONFIRMATION', 'HOMEWORK_NOTICE', 'EXAM_RESULT'].map((value) => <option key={value}>{value}</option>)}</select>
          <textarea value={test.variables} onChange={(e) => setTest((v) => ({ ...v, variables: e.target.value }))} placeholder="Template variables, one per line (optional)" className="min-h-20 rounded-xl border border-border bg-background p-3 text-sm" />
        </div>
        <div className="flex justify-end"><button disabled={sending || !config.isEnabled || !config.encryptionReady} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send template</button></div>
      </form>

      <div className="space-y-3"><h2 className="font-black text-foreground">Recent delivery attempts</h2>{loading ? <div className="flex justify-center py-8"><Loader2 className="animate-spin text-primary" /></div> : logs.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No WhatsApp delivery attempts yet.</p> : logs.map((log) => <div key={log.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-foreground">{log.templateName} · {log.recipientPhone}</p><p className="text-xs text-muted-foreground">{log.eventType} · {new Date(log.createdAt).toLocaleString()}</p>{log.errorMessage && <p className="mt-1 text-xs text-rose-600">{log.errorMessage}</p>}</div><span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${log.status === 'SENT' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>{log.status}</span></div>)}</div>
    </div>
  );
}
