import React, { useEffect, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import apiService from '@/services/api';
import CompanyPicker, { PickedCompany } from './CompanyPicker';
import { formatDay } from './openBlob';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Leave out to choose the company in the dialog (Contracts tab). */
  customerId?: string;
  companyName?: string;
  onAdded: (message: string) => void;
}

const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png';

// Add a contract the company already has (signed before this system), so its end date is tracked too.
const PreviousContractDialog: React.FC<Props> = ({ open, onOpenChange, customerId, companyName, onAdded }) => {
  const [file, setFile] = useState<File | null>(null);
  const [endDate, setEndDate] = useState('');
  const [startDate, setStartDate] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [company, setCompany] = useState<{ id: string; companyName: string } | null>(null);

  useEffect(() => {
    if (open) {
      setFile(null); setEndDate(''); setStartDate(''); setReference(''); setError('');
      setCompany(customerId ? { id: customerId, companyName: companyName || '' } : null);
    }
  }, [open, customerId, companyName]);

  const save = async () => {
    setError('');
    if (!company) return;
    if (!file) { setError('Please choose the contract file.'); return; }
    if (!endDate) { setError('Please choose the contract end date.'); return; }
    if (startDate && startDate > endDate) { setError('The start date is after the end date.'); return; }
    setSaving(true);
    try {
      const res = await apiService.addPreviousContract(company.id, { file, endDate, startDate: startDate || undefined, reference: reference.trim() || undefined });
      onAdded(res.message || 'Previous contract added.');
      onOpenChange(false);
    } catch (e: any) {
      setError(e.message || 'The contract could not be added.');
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{company ? `Add a previous contract for ${company.companyName}` : 'Add a previous or ongoing contract'}</DialogTitle>
          <DialogDescription>
            For a contract the company already signed outside this system. It is listed as signed, and its end date is tracked like any other. Nothing is emailed.
          </DialogDescription>
        </DialogHeader>
        {!company ? <CompanyPicker onPick={(c: PickedCompany) => setCompany({ id: c.id, companyName: c.companyName })} autoFocus /> : (
        <div className="space-y-3">
          {!customerId && (
            <div className="flex items-center justify-between rounded-md bg-gray-50 px-3 py-2 text-sm">
              <span>Company: <b>{company.companyName}</b></span>
              <Button variant="outline" size="sm" onClick={() => setCompany(null)} disabled={saving}>Change company</Button>
            </div>
          )}
          <div>
            <Label htmlFor="previous-file">Signed contract</Label>
            <Input id="previous-file" type="file" accept={ACCEPT} onChange={(e) => { setFile(e.target.files?.[0] || null); setError(''); }} />
            <p className="mt-1 text-xs text-gray-500">PDF, Word (.docx), JPG or PNG, up to 15MB.</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <div>
              <Label htmlFor="previous-end">End date</Label>
              <Input id="previous-end" type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setError(''); }} className="w-44" />
            </div>
            <div>
              <Label htmlFor="previous-start">Start date (optional)</Label>
              <Input id="previous-start" type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setError(''); }} className="w-44" />
            </div>
          </div>
          {endDate && <p className="text-xs text-gray-500">Ends {formatDay(endDate)}. A date in the past is fine: it is listed as ended.</p>}
          <div>
            <Label htmlFor="previous-reference">Reference (optional)</Label>
            <Input id="previous-reference" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} placeholder="e.g. their agreement number" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || !company}>
            {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Upload className="mr-1 h-4 w-4" />}{saving ? 'Adding…' : 'Add contract'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PreviousContractDialog;
