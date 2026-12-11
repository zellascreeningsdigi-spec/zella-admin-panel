import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { apiService, AgreementHistoryEntry } from '@/services/api';
import PdfFrame from './PdfFrame';
import type { Vendor } from './VendorsTable';

interface VendorAgreementDialogProps {
  vendor: Vendor | null;
  onClose: () => void;
}

const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';

// Read a vendor's agreement, signed or not, plus any signed copies that were
// later replaced by a new upload.
const VendorAgreementDialog = ({ vendor, onClose }: VendorAgreementDialogProps) => {
  const [history, setHistory] = useState<AgreementHistoryEntry[]>([]);
  const [historyError, setHistoryError] = useState('');
  // Null = the current agreement.
  const [earlier, setEarlier] = useState<AgreementHistoryEntry | null>(null);
  const [file, setFile] = useState<Blob | null>(null);
  const [error, setError] = useState('');

  const vendorId = vendor?._id;

  useEffect(() => {
    setEarlier(null);
    setHistory([]);
    setHistoryError('');
    if (!vendorId) return;
    let active = true;
    apiService.getVendorAgreementHistory(vendorId)
      .then((res) => { if (active) setHistory(res.data?.history || []); })
      .catch(() => { if (active) setHistoryError('Earlier signed copies could not be loaded.'); });
    return () => { active = false; };
  }, [vendorId]);

  const earlierId = earlier?._id;
  useEffect(() => {
    setFile(null);
    setError('');
    if (!vendorId) return;
    let active = true;
    apiService.getVendorAgreementPdf(vendorId, earlierId)
      .then((blob) => { if (active) setFile(blob); })
      .catch((e) => { if (active) setError(e.message || 'Failed to load the agreement.'); });
    return () => { active = false; };
  }, [vendorId, earlierId]);

  const a = vendor?.agreement;
  const status = earlier
    ? `Earlier agreement, signed by ${earlier.signedName} on ${fmtDate(earlier.signedAt)}`
    : a?.signed
      ? `Signed by ${a.signedName} on ${fmtDate(a.signedAt)}`
      : 'Not signed yet. This is what the vendor will see.';

  return (
    <Dialog open={!!vendor} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Agreement: {vendor?.companyName || vendor?.name}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-600">{status}</p>
        <PdfFrame file={file} error={error} title="Vendor agreement" />

        {historyError && <p className="text-sm text-red-600">{historyError}</p>}
        {history.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold mb-2">Earlier signed copies</h3>
            <ul className="border rounded-md divide-y text-sm">
              {history.map((h) => (
                <li key={h._id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>
                    {h.fileName || 'Standard agreement'}, signed by {h.signedName} on {fmtDate(h.signedAt)}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!h.hasPdf || earlier?._id === h._id}
                    onClick={() => setEarlier(h)}
                  >
                    {earlier?._id === h._id ? 'Showing' : 'View'}
                  </Button>
                </li>
              ))}
            </ul>
            {earlier && (
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => setEarlier(null)}>
                Back to current agreement
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default VendorAgreementDialog;
