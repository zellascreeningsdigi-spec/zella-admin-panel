import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarClock, FileCheck2, FileText, Loader2, Search, Trash2, Undo2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import apiService, { SentContract } from '@/services/api';
import { endDateStatus, formatDateTime, formatDay, openBlob, todayYmd } from './openBlob';

const TONES = {
  red: 'bg-red-100 text-red-800',
  amber: 'bg-orange-100 text-orange-800',
  green: 'bg-gray-100 text-gray-700',
  gray: 'bg-gray-100 text-gray-500'
};

interface Props {
  customerId?: string;
  refreshKey?: number;
}

const PAGE = 25;

// Sent contracts with their signed / unsigned status. The signed copy comes
// back outside the system; uploading it marks the contract signed.
const ContractsList: React.FC<Props> = ({ customerId, refreshKey = 0 }) => {
  const [status, setStatus] = useState<'' | 'signed' | 'unsigned'>('');
  const [ending, setEnding] = useState<'' | 'soon' | 'ended'>('');
  const [sort, setSort] = useState<'' | 'endDate'>('');
  const [type, setType] = useState<'' | 'sent' | 'uploaded'>('');
  const [companyInput, setCompanyInput] = useState('');
  const [company, setCompany] = useState('');
  const [dateField, setDateField] = useState<'endDate' | 'sentAt'>('endDate');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<SentContract[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [undo, setUndo] = useState<SentContract | null>(null);
  const [remove, setRemove] = useState<SentContract | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const uploadFor = useRef<SentContract | null>(null);

  // Search as you type, once typing pauses.
  useEffect(() => {
    const t = setTimeout(() => { setCompany(companyInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [companyInput]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await apiService.getContracts({
        customerId, status, ending, sort, type, company: customerId ? undefined : company,
        ...(from || to ? { dateField, from: from || undefined, to: to || undefined } : {}),
        page, limit: PAGE,
      });
      setRows(res.data?.contracts || []);
      setTotal(res.data?.total || 0);
    } catch (e: any) {
      setError(e.message || 'Could not load the contracts.');
    } finally { setLoading(false); }
  }, [customerId, status, ending, sort, type, company, dateField, from, to, page]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const act = async (c: SentContract, fn: () => Promise<string | void>) => {
    setBusyId(c.id); setNote(''); setError('');
    try { const msg = await fn(); if (msg) setNote(msg); }
    catch (e: any) { setError(e.message || 'Something went wrong.'); }
    finally { setBusyId(null); }
  };

  const onFile = (file: File) => {
    const c = uploadFor.current;
    if (input.current) input.current.value = '';
    if (!c) return;
    act(c, async () => { const r = await apiService.uploadSignedContract(c.id, file); await load(); return r.message; });
  };

  const saveEndDate = (c: SentContract) => {
    const value = editing?.value || '';
    if (!value) { setError('Please choose the end date.'); return; }
    if (c.source !== 'uploaded' && value < todayYmd()) { setError('The end date cannot be in the past.'); return; }
    act(c, async () => { const r = await apiService.updateContractEndDate(c.id, value); setEditing(null); await load(); return r.message; });
  };

  const pages = Math.max(1, Math.ceil(total / PAGE));
  const filtered = !!(status || ending || type || company || from || to);
  const empty = filtered ? 'No contracts match these filters.' : 'No contracts yet.';
  const clearFilters = () => { setStatus(''); setEnding(''); setType(''); setCompanyInput(''); setCompany(''); setFrom(''); setTo(''); setPage(1); };
  const sel = 'rounded-md border border-gray-300 px-2 py-1 text-sm';
  const fid = (n: string) => `contract-${n}-${customerId || 'all'}`;
  return (
    <div className="rounded-lg border bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <div className="flex-1 font-medium text-gray-900">Contracts {total ? <span className="text-sm font-normal text-gray-500">({total})</span> : null}</div>
        <label className="text-sm text-gray-600" htmlFor={`contract-status-${customerId || 'all'}`}>Status</label>
        <select id={`contract-status-${customerId || 'all'}`} value={status} onChange={(e) => { setStatus(e.target.value as any); setPage(1); }}
          className="rounded-md border border-gray-300 px-2 py-1 text-sm">
          <option value="">All</option>
          <option value="unsigned">Unsigned</option>
          <option value="signed">Signed</option>
        </select>
        <label className="text-sm text-gray-600" htmlFor={`contract-ending-${customerId || 'all'}`}>Ending</label>
        <select id={`contract-ending-${customerId || 'all'}`} value={ending} onChange={(e) => { setEnding(e.target.value as any); setPage(1); }}
          className="rounded-md border border-gray-300 px-2 py-1 text-sm">
          <option value="">Any time</option>
          <option value="soon">Within 30 days</option>
          <option value="ended">Already ended</option>
        </select>
        <label className="text-sm text-gray-600" htmlFor={`contract-sort-${customerId || 'all'}`}>Sort</label>
        <select id={`contract-sort-${customerId || 'all'}`} value={sort} onChange={(e) => { setSort(e.target.value as any); setPage(1); }}
          className="rounded-md border border-gray-300 px-2 py-1 text-sm">
          <option value="">Newest sent</option>
          <option value="endDate">Ending soonest</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b bg-gray-50 px-3 py-2">
        {!customerId && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1.5 h-4 w-4 text-gray-400" />
            <input id={fid('company')} aria-label="Company name" value={companyInput} onChange={(e) => setCompanyInput(e.target.value)}
              placeholder="Company name" className={`${sel} w-52 pl-7`} />
          </div>
        )}
        <label className="text-sm text-gray-600" htmlFor={fid('type')}>Type</label>
        <select id={fid('type')} value={type} onChange={(e) => { setType(e.target.value as any); setPage(1); }} className={sel}>
          <option value="">All</option>
          <option value="sent">Sent from here</option>
          <option value="uploaded">Previous / ongoing</option>
        </select>
        <label className="sr-only" htmlFor={fid('datefield')}>Date</label>
        <select id={fid('datefield')} value={dateField} onChange={(e) => { setDateField(e.target.value as any); setPage(1); }} className={sel}>
          <option value="endDate">End date</option>
          <option value="sentAt">Sent / start date</option>
        </select>
        <label className="text-sm text-gray-600" htmlFor={fid('from')}>from</label>
        <input id={fid('from')} type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={sel} />
        <label className="text-sm text-gray-600" htmlFor={fid('to')}>to</label>
        <input id={fid('to')} type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={sel} />
        {filtered && (
          <Button variant="ghost" size="sm" onClick={clearFilters}><X className="mr-1 h-4 w-4" />Clear filters</Button>
        )}
      </div>
      {note && <div className="border-b bg-green-50 px-3 py-2 text-sm text-green-800">{note}</div>}
      {error && <div className="border-b bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="hidden"
        aria-label="Upload signed copy" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
      {loading ? (
        <div className="flex items-center justify-center p-6 text-sm text-gray-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading…</div>
      ) : !rows.length ? (
        <div className="p-6 text-center text-sm text-gray-500">{empty}</div>
      ) : (
        <ul className="divide-y">
          {rows.map((c) => { const ends = endDateStatus(c.daysLeft); return (
            <li key={c.id} className="flex flex-wrap items-start gap-3 p-3 text-sm">
              <div className="min-w-[14rem] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-gray-900">{c.contractNumber}</span>
                  {c.status === 'signed'
                    ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Signed</span>
                    : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Unsigned</span>}
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONES[ends.tone]}`}>{ends.text}</span>
                  {!customerId && <span className="text-gray-700">{c.companyName}</span>}
                </div>
                {editing?.id === c.id ? (
                  <div className="my-1 flex flex-wrap items-center gap-2">
                    <label className="text-xs text-gray-600" htmlFor={`end-${c.id}`}>Ends on</label>
                    <input id={`end-${c.id}`} type="date" value={editing.value} min={c.source === 'uploaded' ? undefined : todayYmd()} autoFocus
                      onChange={(e) => setEditing({ id: c.id, value: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Enter') saveEndDate(c); if (e.key === 'Escape') setEditing(null); }}
                      className="rounded-md border border-gray-300 px-2 py-0.5 text-sm" />
                    <Button size="sm" disabled={busyId === c.id} onClick={() => saveEndDate(c)}>Save</Button>
                    <Button size="sm" variant="ghost" disabled={busyId === c.id} onClick={() => setEditing(null)}>Cancel</Button>
                  </div>
                ) : (
                  <div className="text-xs font-medium text-gray-800">
                    {c.endDate ? `Ends ${formatDay(c.endDate)}` : 'No end date set'}
                  </div>
                )}
                {c.source === 'uploaded' ? (
                  <>
                    <div className="text-xs text-gray-600 break-words">
                      Previous contract · uploaded {c.signedCopy ? formatDateTime(c.signedCopy.uploadedAt) : ''}{c.signedCopy?.uploadedBy ? ` by ${c.signedCopy.uploadedBy}` : ''}
                    </div>
                    <div className="text-xs text-gray-500 break-words">
                      {[c.reference && `Reference ${c.reference}`, c.startDate && `Started ${formatDay(c.startDate)}`, c.fileName].filter(Boolean).join(' · ')}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs text-gray-600 break-words">
                      Sent {formatDateTime(c.sentAt)}{c.sentBy ? ` by ${c.sentBy}` : ''} to {c.recipients.join(', ')}{c.cc.length ? ` (cc ${c.cc.join(', ')})` : ''}
                    </div>
                    <div className="text-xs text-gray-500">
                      {c.template.scope === 'company' ? 'Company template' : 'Global template'}, version {c.template.version}
                      {c.signedCopy && ` · Signed copy uploaded ${formatDateTime(c.signedCopy.uploadedAt)}${c.signedCopy.uploadedBy ? ` by ${c.signedCopy.uploadedBy}` : ''}`}
                    </div>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={busyId === c.id || editing?.id === c.id}
                  onClick={() => setEditing({ id: c.id, value: c.endDate || '' })} title="Change the end date">
                  <CalendarClock className="mr-1 h-4 w-4" />{c.endDate ? 'Change end date' : 'Set end date'}
                </Button>
                {c.source === 'uploaded' ? (
                  <>
                    <Button variant="outline" size="sm" disabled={busyId === c.id}
                      onClick={() => act(c, async () => openBlob(await apiService.getContractPdf(c.id), c.fileName || c.contractNumber))}>
                      <FileText className="mr-1 h-4 w-4" />Open file
                    </Button>
                  </>
                ) : (
                <>
                <Button variant="outline" size="sm" disabled={busyId === c.id}
                  onClick={() => act(c, async () => openBlob(await apiService.getContractPdf(c.id), `${c.contractNumber}.pdf`))}>
                  <FileText className="mr-1 h-4 w-4" />Sent PDF
                </Button>
                {c.status === 'signed' ? (
                  <>
                    <Button variant="outline" size="sm" disabled={busyId === c.id}
                      onClick={() => act(c, async () => openBlob(await apiService.getSignedContractCopy(c.id), c.signedCopy?.originalName || `${c.contractNumber}-signed`))}>
                      <FileCheck2 className="mr-1 h-4 w-4" />Signed copy
                    </Button>
                    <Button variant="outline" size="sm" disabled={busyId === c.id} onClick={() => setUndo(c)} title="Mark as unsigned">
                      <Undo2 className="mr-1 h-4 w-4" />Unsigned
                    </Button>
                  </>
                ) : (
                  <Button size="sm" disabled={busyId === c.id} onClick={() => { uploadFor.current = c; input.current?.click(); }}>
                    {busyId === c.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}Upload signed copy
                  </Button>
                )}
                </>
                )}
                <Button variant="outline" size="sm" disabled={busyId === c.id} onClick={() => setRemove(c)} title="Delete this contract"
                  className="text-red-600 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="mr-1 h-4 w-4" />Delete
                </Button>
              </div>
            </li>
          ); })}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 border-t p-2 text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-gray-600">Page {page} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
      <ConfirmationDialog
        open={!!undo}
        onOpenChange={(o) => !o && setUndo(null)}
        onConfirm={() => { const c = undo; setUndo(null); if (c) act(c, async () => { await apiService.removeSignedContract(c.id); await load(); return `${c.contractNumber} is back to unsigned.`; }); }}
        title="Mark as unsigned?"
        description="The signed copy will no longer be attached to this contract."
        confirmText="Mark as unsigned"
        destructive
      />
      <ConfirmationDialog
        open={!!remove}
        onOpenChange={(o) => !o && setRemove(null)}
        onConfirm={() => { const c = remove; setRemove(null); if (c) act(c, async () => { await apiService.deleteContract(c.id); await load(); return `${c.contractNumber} was deleted.`; }); }}
        title={remove ? `Delete ${remove.contractNumber}${remove.companyName ? ` (${remove.companyName})` : ''}?` : 'Delete this contract?'}
        description={remove?.source === 'uploaded'
          ? 'The uploaded file and its end date are removed. This cannot be undone.'
          : `The contract, its PDF${remove?.signedCopy ? ' and the signed copy' : ''} are removed and it no longer counts toward end dates. Nothing is sent to the company. This cannot be undone; the audit log keeps a note of it.`}
        confirmText="Delete"
        destructive
      />
    </div>
  );
};

export default ContractsList;
