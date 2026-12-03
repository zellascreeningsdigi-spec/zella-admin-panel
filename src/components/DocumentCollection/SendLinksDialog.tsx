import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Search, Send } from 'lucide-react';
import { apiService, LinkRecipient } from '@/services/api';

// The one place admins email candidates their form link: a group, a whole
// company, or named candidates. Candidates are listed by status. Pending ones
// get their existing link again; submitted ones are opt-in and are reopened
// for changes with the admin's note.

type Status = LinkRecipient['status'];

const SECTIONS: { status: Status; title: string; hint: string; tone: string }[] = [
  { status: 'not_initiated', title: 'Not started', hint: 'Never been sent a link', tone: 'text-gray-700 bg-gray-100' },
  { status: 'link_sent', title: 'Link sent', hint: 'Have the link, not opened it yet', tone: 'text-purple-800 bg-purple-100' },
  { status: 'in_progress', title: 'In progress', hint: 'Filling the form; their answers are kept', tone: 'text-blue-800 bg-blue-100' },
  { status: 'expired', title: 'Link expired', hint: 'Sending revives their link for 30 days', tone: 'text-amber-800 bg-amber-100' },
  { status: 'submitted', title: 'Submitted', hint: 'Selecting reopens their form and asks for changes', tone: 'text-green-800 bg-green-100' },
];

const OUTCOME_LABEL: Record<string, string> = {
  sent: 'Link sent',
  reopened: 'Reopened — changes requested',
  skippedRecentlySent: 'Skipped — emailed seconds ago',
  emailFailed: 'Email failed',
  notFound: 'Not found',
  error: 'Not sent',
};

const ago = (iso: string | null) => {
  if (!iso) return 'never emailed';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'emailed just now';
  if (mins < 60) return `emailed ${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `emailed ${hrs} h ago`;
  return `emailed ${Math.round(hrs / 24)} d ago`;
};

/** A checkbox that can show "some selected". */
const TriCheckbox: React.FC<{ checked: boolean; indeterminate: boolean; onChange: () => void; label: string; disabled?: boolean }> =
  ({ checked, indeterminate, onChange, label, disabled }) => {
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
    return <input ref={ref} type="checkbox" className="h-4 w-4 accent-green-700" checked={checked} onChange={onChange} aria-label={label} disabled={disabled} />;
  };

export interface SendLinksDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called after a send, so lists and counts can refresh. */
  onSent?: () => void;
  title: string;
  /** Scope: a company, optionally one group, or named candidates. */
  customerId?: string;
  bgvGroupId?: string;
  ids?: string[];
}

const SendLinksDialog: React.FC<SendLinksDialogProps> = ({ open, onClose, onSent, title, customerId, bgvGroupId, ids }) => {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<LinkRecipient[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [results, setResults] = useState<null | { counts: Record<string, number>; results: any[] }>(null);

  const idsKey = (ids || []).join(',');
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setResults(null);
    setSendError(null);
    setSearch('');
    apiService.getLinkRecipients({ customerId, bgvGroupId, ids })
      .then((response) => {
        if (cancelled) return;
        if (!response.success || !response.data) { setLoadError(response.message || 'Could not load candidates'); return; }
        const list = response.data.candidates;
        setCandidates(list);
        setMessage(response.data.defaultChangesMessage);
        // Named candidates (e.g. "Request changes" on one candidate) are all
        // preselected. Otherwise everyone pending is; submitted is opt-in.
        setSelected(new Set(list.filter((c) => ids?.length || c.status !== 'submitted').map((c) => c._id)));
      })
      .catch((error) => { if (!cancelled) setLoadError(error.message || 'Could not load candidates'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, customerId, bgvGroupId, idsKey]);

  const q = search.trim().toLowerCase();
  const visible = useMemo(() => (q
    ? candidates.filter((c) => [c.name, c.email, c.code, c.group || ''].some((v) => v?.toLowerCase().includes(q)))
    : candidates), [candidates, q]);

  const sections = SECTIONS
    .map((s) => ({ ...s, rows: visible.filter((c) => c.status === s.status), total: candidates.filter((c) => c.status === s.status).length }))
    .filter((s) => s.total > 0);

  const toggle = (id: string) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleSection = (rows: LinkRecipient[]) => setSelected((prev) => {
    const next = new Set(prev);
    const all = rows.every((r) => next.has(r._id));
    rows.forEach((r) => (all ? next.delete(r._id) : next.add(r._id)));
    return next;
  });

  const chosen = candidates.filter((c) => selected.has(c._id));
  const chosenSubmitted = chosen.filter((c) => c.status === 'submitted').length;
  const showGroup = !bgvGroupId && candidates.some((c) => c.group);

  const send = async () => {
    if (!chosen.length) return;
    try {
      setSending(true);
      setSendError(null);
      const response = await apiService.sendCandidateLinks(chosen.map((c) => c._id), chosenSubmitted ? message : undefined);
      if (!response.success || !response.data) { setSendError(response.message || 'Failed to send links'); return; }
      setResults(response.data);
      onSent?.();
    } catch (error: any) {
      setSendError(error.message || 'Failed to send links');
    } finally {
      setSending(false);
    }
  };

  const resultGroups = results
    ? Object.keys(OUTCOME_LABEL)
        .map((outcome) => ({ outcome, rows: results.results.filter((r) => r.outcome === outcome) }))
        .filter((g) => g.rows.length)
    : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !sending && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {loading ? (
          <p className="text-sm text-gray-500 py-8 text-center"><Loader2 className="inline w-4 h-4 mr-2 animate-spin" />Loading candidates…</p>
        ) : loadError ? (
          <p className="text-sm text-red-700 py-4" role="alert"><AlertCircle className="inline w-4 h-4 mr-1" />{loadError}</p>
        ) : results ? (
          // ---- After sending: what happened to each candidate -------------
          <div className="flex-1 overflow-y-auto space-y-3">
            {resultGroups.map(({ outcome, rows }) => {
              const bad = outcome === 'emailFailed' || outcome === 'error' || outcome === 'notFound';
              return (
                <div key={outcome} className={`border rounded-lg ${bad ? 'border-red-300' : 'border-gray-200'}`}>
                  <p className={`px-3 py-2 text-sm font-medium flex items-center gap-2 ${bad ? 'bg-red-50 text-red-800' : 'bg-gray-50 text-gray-800'}`}>
                    {bad ? <AlertCircle className="w-4 h-4" /> : outcome === 'reopened' ? <RotateCcw className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    {OUTCOME_LABEL[outcome]} ({rows.length})
                  </p>
                  <ul className="divide-y text-sm">
                    {rows.map((r) => (
                      <li key={r.id} className="px-3 py-1.5 flex justify-between gap-3">
                        <span className="truncate">
                          {r.name || r.id}
                          {r.reopened && outcome !== 'reopened' && <span className="ml-2 text-xs text-amber-700">(reopened)</span>}
                        </span>
                        <span className="text-gray-500 truncate">{r.message || r.email}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {resultGroups.some((g) => g.outcome === 'emailFailed') && (
              <p className="text-xs text-gray-600">
                For failed emails the link itself is ready: share it from the candidate's page by WhatsApp or try again later.
                {resultGroups.some((g) => g.outcome === 'emailFailed' && g.rows.some((r) => r.reopened)) && ' Reopened candidates stay reopened.'}
              </p>
            )}
            <div className="flex justify-end pt-2">
              <Button onClick={onClose}>Done</Button>
            </div>
          </div>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-gray-500 py-6 text-center">No candidates here yet.</p>
        ) : (
          // ---- Choose who gets the link ------------------------------------
          <>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input className="pl-9" placeholder="Search name, email, code…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search candidates" />
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 min-h-0 pr-1">
              {sections.map((section) => {
                const picked = section.rows.filter((r) => selected.has(r._id)).length;
                return (
                  <div key={section.status} className="border border-gray-200 rounded-lg">
                    <div className="flex items-center gap-3 px-3 py-2 bg-gray-50 border-b sticky top-0 z-[1]">
                      <TriCheckbox
                        checked={section.rows.length > 0 && picked === section.rows.length}
                        indeterminate={picked > 0 && picked < section.rows.length}
                        onChange={() => toggleSection(section.rows)}
                        label={`Select all ${section.title}`}
                        disabled={!section.rows.length}
                      />
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${section.tone}`}>{section.title}</span>
                      <span className="text-xs text-gray-500 flex-1">{section.hint}</span>
                      <span className="text-xs text-gray-600 shrink-0">{picked} of {section.total} selected</span>
                    </div>
                    {section.rows.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-gray-400">No matches for “{search}”.</p>
                    ) : (
                      <ul className="divide-y">
                        {section.rows.map((c) => (
                          <li key={c._id}>
                            <label className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-50">
                              <input type="checkbox" className="h-4 w-4 accent-green-700" checked={selected.has(c._id)} onChange={() => toggle(c._id)} />
                              <span className="flex-1 min-w-0">
                                <span className="block text-sm font-medium text-gray-900 truncate">
                                  {c.name} <span className="font-normal text-gray-400 font-mono text-xs">{c.code}</span>
                                </span>
                                <span className="block text-xs text-gray-500 truncate">
                                  {c.email}{showGroup && c.group ? ` · ${c.group}` : ''}
                                  {c.reopenCount > 0 ? ` · reopened ${c.reopenCount}×` : ''}
                                </span>
                              </span>
                              <span className="text-xs text-gray-400 shrink-0">{ago(c.lastEmailedAt)}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {chosenSubmitted > 0 && (
              <div className="border border-amber-300 bg-amber-50 rounded-lg p-3 space-y-2">
                <p className="text-sm text-amber-900 flex items-start gap-2">
                  <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>{chosenSubmitted} submitted candidate{chosenSubmitted === 1 ? '' : 's'}</strong> will be reopened: status goes back
                    to <em>In progress</em> and approval to <em>Pending</em>. They keep their answers, see the latest form, and must submit
                    again. Their current report stays until they do.
                  </span>
                </p>
                <label className="block text-xs font-medium text-amber-900" htmlFor="changes-message">Message to submitted candidates</label>
                <textarea
                  id="changes-message"
                  className="w-full rounded-md border border-amber-300 bg-white p-2 text-sm"
                  rows={3}
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
            )}

            {sendError && <p className="text-sm text-red-700" role="alert"><AlertCircle className="inline w-4 h-4 mr-1" />{sendError}</p>}

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs text-gray-500">Pending candidates get the same link they already have; nothing they filled in is lost.</p>
              <div className="flex gap-2 shrink-0">
                <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
                <Button onClick={send} disabled={sending || !chosen.length}>
                  {sending
                    ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending…</>
                    : <><Send className="w-4 h-4 mr-2" />Send to {chosen.length}{chosenSubmitted ? ` (${chosenSubmitted} reopened)` : ''}</>}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SendLinksDialog;
