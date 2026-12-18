import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import apiService, { ContractSendForm } from '@/services/api';
import CompanyPicker, { PickedCompany } from './CompanyPicker';
import { formatDay, openBlob, todayYmd } from './openBlob';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to choose the company in the dialog (Contracts tab). */
  customerId?: string;
  companyName?: string;
  defaultEmails?: string[];
  onSent: (message: string) => void;
}

const split = (v: string) => v.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
const AREA = 'w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

// Send a company its contract as a PDF, with the template's fields filled in.
// Values typed here are remembered for that company and shown next time.
const SendContractDialog: React.FC<Props> = ({ open, onOpenChange, customerId, companyName, defaultEmails, onSent }) => {
  const fixed = !!customerId;
  const [company, setCompany] = useState<PickedCompany | null>(null);
  const [form, setForm] = useState<ContractSendForm | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loadingForm, setLoadingForm] = useState(false);
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [message, setMessage] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sending, setSending] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(0);

  // Everything below the company belongs to that company: clear it all on change.
  const choose = useCallback((c: PickedCompany | null) => {
    latest.current += 1;
    setCompany(c);
    setForm(null); setValues({}); setError('');
    setTo(c ? c.emails.join(', ') : ''); setCc(''); setMessage(''); setEndDate('');
  }, []);

  // Start afresh each time it opens. Name and emails are read then, not
  // watched: a parent passing a new array each render must not wipe the form.
  const given = useRef({ companyName, defaultEmails });
  given.current = { companyName, defaultEmails };
  useEffect(() => {
    if (!open) return;
    const g = given.current;
    choose(customerId ? { id: customerId, companyName: g.companyName || '', emails: g.defaultEmails || [] } : null);
  }, [open, customerId, choose]);

  useEffect(() => {
    if (!open || !company) return;
    const ask = latest.current;
    setLoadingForm(true);
    apiService.getContractSendForm(company.id)
      .then((res) => {
        if (ask !== latest.current || !res.data) return;
        setForm(res.data);
        setValues(Object.fromEntries(res.data.fields.filter((f) => f.kind !== 'auto').map((f) => [f.key, f.value])));
        setEndDate(res.data.defaultEndDate);
      })
      .catch((e: any) => { if (ask === latest.current) setError(e.message || 'Could not load the contract for this company.'); })
      .finally(() => { if (ask === latest.current) setLoadingForm(false); });
  }, [open, company]);

  const editable = (form?.fields || []).filter((f) => f.kind !== 'auto');
  const missing = editable.filter((f) => !(values[f.key] || '').trim()).map((f) => f.label);
  const ready = !!company && !!form?.uses && !loadingForm;

  const preview = async () => {
    if (!company) return;
    setPreviewing(true); setError('');
    try { openBlob(await apiService.getContractPreview(company.id, { values, endDate: endDate || undefined }), `${company.companyName} contract preview.pdf`); }
    catch (e: any) { setError(e.message || 'Could not make the preview.'); }
    finally { setPreviewing(false); }
  };

  const send = async () => {
    if (!company) return;
    setError('');
    if (missing.length) { setError(`Please fill in: ${missing.join(', ')}.`); return; }
    if (!split(to).length) { setError('Please enter at least one recipient.'); return; }
    if (!endDate) { setError('Please choose the contract end date.'); return; }
    if (endDate < todayYmd()) { setError('The end date cannot be in the past.'); return; }
    setSending(true);
    try {
      const res = await apiService.sendContract(company.id, { to: split(to), cc: split(cc), message, endDate, values });
      onSent(res.message || 'Contract sent.');
      onOpenChange(false);
    } catch (e: any) {
      setError(e.message || 'The contract could not be sent.');
    } finally { setSending(false); }
  };

  const setValue = (key: string, value: string) => { setValues((v) => ({ ...v, [key]: value })); setError(''); };

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{company ? `Send contract to ${company.companyName}` : 'Send contract'}</DialogTitle>
          <DialogDescription>
            {!company ? 'Choose the company to send the contract to.'
              : loadingForm ? 'Loading…'
              : form?.uses === 'company' ? "Made from this company's own template." : form?.uses === 'global' ? 'Made from the global template.' : form ? 'No template is set up yet.' : ''}
            {company && form?.uses ? ' It is sent as a PDF attachment; they sign it and send it back.' : ''}
          </DialogDescription>
        </DialogHeader>

        {!company ? <CompanyPicker onPick={choose} autoFocus /> : (
          <div className="space-y-3">
            {!fixed && (
              <div className="flex items-center justify-between rounded-md bg-gray-50 px-3 py-2 text-sm">
                <span>Company: <b>{company.companyName}</b></span>
                <Button variant="outline" size="sm" onClick={() => choose(null)} disabled={sending}>Change company</Button>
              </div>
            )}

            {form && form.fields.length > 0 && (
              <fieldset className="space-y-2 rounded-md border p-3" aria-label="Contract fields">
                <legend className="px-1 text-sm font-medium text-gray-900">Filled into the contract</legend>
                {form.fields.map((f) => (
                  <div key={f.key} data-field={f.key}>
                    <Label htmlFor={`field-${f.key}`} className="text-xs text-gray-700">{f.label} <code className="ml-1 text-[10px] text-gray-400">{`{{${f.key}}}`}</code></Label>
                    {f.kind === 'auto' ? (
                      <Input id={`field-${f.key}`} value={f.key === 'end_date' && endDate ? formatDay(endDate) : f.value} readOnly disabled className="bg-gray-100 text-gray-600" />
                    ) : f.kind === 'company' ? (
                      <>
                        <Input id={`field-${f.key}`} value={values[f.key] ?? ''} onChange={(e) => setValue(f.key, e.target.value)} maxLength={2000} />
                        {f.recordValue !== undefined && (values[f.key] ?? '') !== f.recordValue && (
                          <p className="mt-0.5 text-xs text-gray-500">
                            Company record says: {f.recordValue || '(empty)'}{' '}
                            <button type="button" className="text-blue-600 hover:underline" onClick={() => setValue(f.key, f.recordValue || '')}>Use that</button>
                          </p>
                        )}
                      </>
                    ) : (
                      <textarea id={`field-${f.key}`} value={values[f.key] ?? ''} onChange={(e) => setValue(f.key, e.target.value)} maxLength={2000}
                        rows={Math.min(8, Math.max(2, (values[f.key] || '').split('\n').length))} className={AREA} />
                    )}
                  </div>
                ))}
                <p className="text-xs text-gray-500">Values you change are remembered for {company.companyName} and filled in next time.</p>
              </fieldset>
            )}
            {form?.format === 'pdf' && <p className="text-xs text-gray-500">This is a PDF template: it is sent exactly as edited, with nothing filled in.</p>}
            {form && form.warnings.length > 0 && (
              <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                These look like fields but are not valid keys, so they are sent as typed: {form.warnings.join(', ')}. Fix them in the template with the Make field panel.
              </div>
            )}

            <div>
              <Label htmlFor="contract-to">To</Label>
              <Input id="contract-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@company.com, another@company.com" />
              <p className="mt-1 text-xs text-gray-500">Separate several addresses with commas.</p>
            </div>
            <div>
              <Label htmlFor="contract-end">Contract end date</Label>
              <Input id="contract-end" type="date" value={endDate} min={todayYmd()} onChange={(e) => { setEndDate(e.target.value); setError(''); }} className="w-48" />
              <p className="mt-1 text-xs text-gray-500">
                {endDate ? `Ends ${formatDay(endDate)}. ` : ''}Shown on the contract list, and filled in wherever the template has {'{{end_date}}'}.
              </p>
            </div>
            <div>
              <Label htmlFor="contract-cc">CC (optional)</Label>
              <Input id="contract-cc" value={cc} onChange={(e) => setCc(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="contract-message">Message (optional)</Label>
              <textarea id="contract-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={2000} className={AREA} />
            </div>
            {missing.length > 0 && !error && <p className="text-xs text-gray-500">Still to fill in: {missing.join(', ')}.</p>}
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        )}

        {company && (
          <DialogFooter className="flex-wrap gap-2">
            <Button variant="outline" onClick={preview} disabled={previewing || sending || !ready}>
              {previewing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Eye className="mr-1 h-4 w-4" />}Preview PDF
            </Button>
            <Button onClick={send} disabled={sending || !ready || missing.length > 0}>
              {sending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}{sending ? 'Sending…' : 'Send contract'}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SendContractDialog;
