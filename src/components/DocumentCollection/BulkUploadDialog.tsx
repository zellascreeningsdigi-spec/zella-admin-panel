import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, Download, CheckCircle, XCircle } from 'lucide-react';
import { apiService } from '@/services/api';
import * as XLSX from 'xlsx';
import { BgvGroup } from '@/types/bgvGroup';

interface BulkUploadDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** When opened from a company's page, every row goes to that company. */
  preselectedCustomerId?: string;
  preselectedCompanyName?: string;
}

const selectClass = 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400';

const BulkUploadDialog = ({ open, onClose, onSuccess, preselectedCustomerId, preselectedCompanyName }: BulkUploadDialogProps) => {
  // Optional company + group applied to every row. With no company chosen the
  // sheet's own CustomerId / Company columns are used, as before.
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [groups, setGroups] = useState<BgvGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [bgvGroupId, setBgvGroupId] = useState('');

  useEffect(() => {
    if (!open) return;
    setCustomerId(preselectedCustomerId || '');
    setBgvGroupId('');
    if (preselectedCustomerId) return;
    apiService.getCustomers({ limit: 200 })
      .then((response) => { if (response.success && response.data) setCustomers(response.data.customers || []); })
      .catch((error) => console.error('Failed to fetch customers:', error));
  }, [open, preselectedCustomerId]);

  useEffect(() => {
    setBgvGroupId('');
    if (!open || !customerId) { setGroups([]); return; }
    let cancelled = false;
    setLoadingGroups(true);
    apiService.getBgvGroups(customerId)
      .then((response) => { if (!cancelled && response.success) setGroups((response.data as BgvGroup[]) || []); })
      .catch(() => { if (!cancelled) setGroups([]); })
      .finally(() => { if (!cancelled) setLoadingGroups(false); });
    return () => { cancelled = true; };
  }, [open, customerId]);

  const companyName = preselectedCustomerId
    ? (preselectedCompanyName || '')
    : (customers.find((c) => c._id === customerId)?.companyName || '');

  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<{
    created: number;
    failed: number;
    errors?: any[];
  } | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    setUploading(true);
    setResults(null);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      const collections = jsonData.map((row: any) => ({
        code: row['Code'] || row['code'] || '',
        name: row['Name'] || row['name'] || '',
        phone: String(row['Phone'] || row['phone'] || ''),
        email: row['Email'] || row['email'] || '',
        customerId: customerId || row['CustomerId'] || row['customerId'] || '',
        companyName: customerId ? companyName : (row['Company'] || row['companyName'] || row['company'] || ''),
        bgvGroupId: customerId && bgvGroupId ? bgvGroupId : null,
      }));

      const response = await apiService.bulkCreateDocumentCollections(collections);

      if (response.success && response.data) {
        setResults(response.data);
        if (response.data.created > 0) {
          setTimeout(() => {
            onSuccess();
          }, 2000);
        }
      } else {
        alert('Failed to upload collections');
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      alert(error.message || 'Failed to process file');
    } finally {
      setUploading(false);
    }
  }, [onSuccess, customerId, companyName, bgvGroupId]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
    maxFiles: 1,
  });

  const downloadTemplate = () => {
    const template = [
      {
        Code: 'DC001',
        Name: 'John Doe',
        Phone: '9876543210',
        Email: 'john@example.com',
        CustomerId: '',
        Company: 'ABC Corp',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(template);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Collections');
    XLSX.writeFile(workbook, 'document_collection_template.xlsx');
  };

  const handleClose = () => {
    setResults(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bulk Upload Document Collections</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium" htmlFor="bulk-company">Company</label>
              {preselectedCustomerId ? (
                <div className="px-3 py-2 border border-gray-200 rounded-md bg-gray-50 text-sm">{preselectedCompanyName}</div>
              ) : (
                <select id="bulk-company" className={selectClass} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Use the sheet's Company / CustomerId columns</option>
                  {customers.map((c) => <option key={c._id} value={c._id}>{c.companyName}</option>)}
                </select>
              )}
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="bulk-group">BGV Group</label>
              <select
                id="bulk-group"
                className={selectClass}
                value={bgvGroupId}
                onChange={(e) => setBgvGroupId(e.target.value)}
                disabled={!customerId || loadingGroups}
              >
                <option value="">
                  {!customerId ? 'Select a company first' : loadingGroups ? 'Loading groups...' : 'Company default form'}
                </option>
                {groups.map((g) => <option key={g._id} value={g._id}>{g.name}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-500 -mt-2">
            {bgvGroupId
              ? `Every candidate in this file is added to "${groups.find((g) => g._id === bgvGroupId)?.name}" and gets that group's form.`
              : 'Optional. Pick a company and group to put every candidate in this file on that group\'s form.'}
          </p>

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-900 mb-2">
              Download the Excel template to ensure proper formatting
            </p>
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="w-4 h-4 mr-2" />
              Download Template
            </Button>
          </div>

          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            {isDragActive ? (
              <p className="text-blue-600">Drop the Excel file here...</p>
            ) : (
              <div>
                <p className="text-gray-600 mb-2">Drag & drop an Excel file here, or click to select</p>
                <p className="text-sm text-gray-400">Supports .xlsx and .xls files</p>
              </div>
            )}
          </div>

          {uploading && (
            <div className="text-center py-4">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-gray-600">Processing file...</p>
            </div>
          )}

          {results && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="flex items-center gap-2 text-green-700">
                    <CheckCircle className="w-5 h-5" />
                    <span className="font-medium">Created: {results.created}</span>
                  </div>
                </div>
                <div className="bg-red-50 p-4 rounded-lg">
                  <div className="flex items-center gap-2 text-red-700">
                    <XCircle className="w-5 h-5" />
                    <span className="font-medium">Failed: {results.failed}</span>
                  </div>
                </div>
              </div>

              {results.errors && results.errors.length > 0 && (
                <div className="bg-red-50 p-4 rounded-lg max-h-48 overflow-y-auto">
                  <h4 className="font-medium text-red-900 mb-2">Errors:</h4>
                  <ul className="text-sm text-red-700 space-y-1">
                    {results.errors.map((error, index) => (
                      <li key={index}>
                        Row {error.row}: {error.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.created > 0 && (
                <p className="text-sm text-green-600 text-center">
                  Successfully uploaded {results.created} collection(s)!
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={handleClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BulkUploadDialog;
