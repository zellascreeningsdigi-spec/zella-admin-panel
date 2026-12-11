import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiService } from '@/services/api';
import PdfFrame from './PdfFrame';
import type { Vendor } from './VendorsTable';

const MAX_BYTES = 15 * 1024 * 1024;

interface UploadAgreementDialogProps {
  vendor: Vendor | null;
  onClose: () => void;
  onSuccess: () => void;
}

// Replace one vendor's agreement: pick a PDF, check it, confirm.
const UploadAgreementDialog = ({ vendor, onClose, onSuccess }: UploadAgreementDialogProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const vendorId = vendor?._id;
  useEffect(() => {
    setFile(null);
    setError('');
  }, [vendorId]);

  const handlePick = (picked?: File) => {
    setFile(null);
    setError('');
    if (!picked) return;
    if (picked.type !== 'application/pdf') {
      setError('Please choose a PDF file.');
    } else if (picked.size > MAX_BYTES) {
      setError('This file is larger than 15MB. Please choose a smaller PDF.');
    } else {
      setFile(picked);
    }
  };

  const handleUpload = async () => {
    if (!vendor || !file) return;
    setSaving(true);
    setError('');
    try {
      await apiService.uploadVendorAgreement(vendor._id, file);
      onSuccess();
    } catch (e: any) {
      setError(e.message || 'Failed to upload the agreement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!vendor} onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload new agreement: {vendor?.companyName || vendor?.name}</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-gray-600">
          This replaces the agreement for this vendor only. The PDF is shown exactly as it is, so the
          vendor's name and address should already be in it. A signature page is added when they sign.
        </p>

        <Input
          key={vendorId}
          type="file"
          accept="application/pdf"
          aria-label="Agreement PDF"
          disabled={saving}
          onChange={(e) => handlePick(e.target.files?.[0])}
        />

        {file && <PdfFrame file={file} title="New agreement preview" className="h-[45vh]" />}

        {vendor?.agreement?.signed && (
          <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              This vendor has already signed. Uploading will change them to "Not signed" and lock them
              out of all their cases, including ones in progress, until they sign again. Their old
              signed copy is kept.
            </span>
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleUpload} disabled={!file || saving}>
            {saving ? 'Uploading…' : 'Use this agreement'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UploadAgreementDialog;
