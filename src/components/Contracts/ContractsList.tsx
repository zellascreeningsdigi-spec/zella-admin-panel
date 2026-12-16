import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileCheck2, FileText, Loader2, Undo2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import apiService, { SentContract } from '@/services/api';
import { formatDateTime, openBlob } from './openBlob';

interface Props {
  customerId?: string;
  refreshKey?: number;
}

const PAGE = 25;

// Sent contracts with their signed / unsigned status. The signed copy comes
// back outside the system; uploading it marks the contract signed.
const ContractsList: React.FC<Props> = ({ customerId, refreshKey = 0 }) => {
  const [status, setStatus] = useState<'' | 'signed' | 'unsigned'>('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<SentContract[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [undo, setUndo] = useState<SentContract | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const uploadFor = useRef<SentContract | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await apiService.getContracts({ customerId, status, page, limit: PAGE });
      setRows(res.data?.contracts || []);
      setTotal(res.data?.total || 0);
    } catch (e: any) {
      setError(e.message || 'Could not load the contracts.');
    } finally { setLoading(false); }
  }, [customerId, status, page]);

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

  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <div className="rounded-lg border bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <div className="flex-1 font-medium text-gray-900">Sent contracts {total ? <span className="text-sm font-normal text-gray-500">({total})</span> : null}</div>
        <label className="text-sm text-gray-600" htmlFor={`contract-status-${customerId || 'all'}`}>Status</label>
        <select id={`contract-status-${customerId || 'all'}`} value={status} onChange={(e) => { setStatus(e.target.value as any); setPage(1); }}
          className="rounded-md border border-gray-300 px-2 py-1 text-sm">
          <option value="">All</option>
          <option value="unsigned">Unsigned</option>
          <option value="signed">Signed</option>
        </select>
      </div>
      {note && <div className="border-b bg-green-50 px-3 py-2 text-sm text-green-800">{note}</div>}
      {error && <div className="border-b bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="hidden"
        aria-label="Upload signed copy" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
      {loading ? (
        <div className="flex items-center justify-center p-6 text-sm text-gray-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading…</div>
      ) : !rows.length ? (
        <div className="p-6 text-center text-sm text-gray-500">{status ? `No ${status} contracts.` : 'No contracts have been sent yet.'}</div>
      ) : (
        <ul className="divide-y">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start gap-3 p-3 text-sm">
              <div className="min-w-[14rem] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-gray-900">{c.contractNumber}</span>
                  {c.status === 'signed'
                    ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Signed</span>
                    : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Unsigned</span>}
                  {!customerId && <span className="text-gray-700">{c.companyName}</span>}
                </div>
                <div className="text-xs text-gray-600 break-words">
                  Sent {formatDateTime(c.sentAt)}{c.sentBy ? ` by ${c.sentBy}` : ''} to {c.recipients.join(', ')}{c.cc.length ? ` (cc ${c.cc.join(', ')})` : ''}
                </div>
                <div className="text-xs text-gray-500">
                  {c.template.scope === 'company' ? 'Company template' : 'Global template'}, version {c.template.version}
                  {c.signedCopy && ` · Signed copy uploaded ${formatDateTime(c.signedCopy.uploadedAt)}${c.signedCopy.uploadedBy ? ` by ${c.signedCopy.uploadedBy}` : ''}`}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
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
              </div>
            </li>
          ))}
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
    </div>
  );
};

export default ContractsList;
