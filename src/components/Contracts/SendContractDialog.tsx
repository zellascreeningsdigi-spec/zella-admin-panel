import React, { useEffect, useState } from 'react';
import { Eye, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import apiService from '@/services/api';
import { formatDay, openBlob, todayYmd, yearsFromToday } from './openBlob';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  companyName: string;
  defaultEmails: string[];
  usesTemplate: 'company' | 'global' | null;
  onSent: (message: string) => void;
}

const split = (v: string) => v.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);

// Send the company its contract as a PDF; they sign it outside the system.
const SendContractDialog: React.FC<Props> = ({ open, onOpenChange, customerId, companyName, defaultEmails, usesTemplate, onSent }) => {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [message, setMessage] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sending, setSending] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) { setTo(defaultEmails.join(', ')); setCc(''); setMessage(''); setEndDate(yearsFromToday(1)); setError(''); }
  }, [open, defaultEmails]);

  const preview = async () => {
    setPreviewing(true); setError('');
    try { openBlob(await apiService.getContractPreview(customerId, endDate || undefined), `${companyName} contract preview.pdf`); }
    catch (e: any) { setError(e.message || 'Could not make the preview.'); }
    finally { setPreviewing(false); }
  };

  const send = async () => {
    setError('');
    if (!split(to).length) { setError('Please enter at least one recipient.'); return; }
    if (!endDate) { setError('Please choose the contract end date.'); return; }
    if (endDate < todayYmd()) { setError('The end date cannot be in the past.'); return; }
    setSending(true);
    try {
      const res = await apiService.sendContract(customerId, { to: split(to), cc: split(cc), message, endDate });
      onSent(res.message || 'Contract sent.');
      onOpenChange(false);
    } catch (e: any) {
      setError(e.message || 'The contract could not be sent.');
    } finally { setSending(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Send contract to {companyName}</DialogTitle>
          <DialogDescription>
            {usesTemplate === 'company' ? "Made from this company's own template." : usesTemplate === 'global' ? 'Made from the global template.' : 'No template is set up yet.'}
            {' '}It is sent as a PDF attachment; they sign it and send it back.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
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
            <textarea id="contract-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={2000}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <DialogFooter className="flex-wrap gap-2">
          <Button variant="outline" onClick={preview} disabled={previewing || sending || !usesTemplate}>
            {previewing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Eye className="mr-1 h-4 w-4" />}Preview PDF
          </Button>
          <Button onClick={send} disabled={sending || !usesTemplate}>
            {sending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}{sending ? 'Sending…' : 'Send contract'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SendContractDialog;
