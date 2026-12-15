import React, { useEffect, useRef, useState } from 'react';
import { ListChecks, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import apiService from '@/services/api';

interface ListInfo { fileName: string; count: number; uploadedAt: string; uploadedBy: string | null }

// Which suspicious-institutions list scans are checked against. Super-admins
// can replace it with a new copy of the Excel.
const SuspiciousListPanel: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super-admin';
  const [list, setList] = useState<ListInfo | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiService.getSuspiciousList().then((r) => setList(r.data?.list ?? null)).catch(() => setList(null));
  }, []);

  const upload = async (file: File) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await apiService.uploadSuspiciousList(file);
      setList(r.list);
      setMessage({ kind: 'ok', text: `List replaced: ${r.list.count.toLocaleString('en-IN')} institutions.` });
    } catch (e: any) {
      setMessage({ kind: 'error', text: e.message || 'Upload failed.' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  if (list === undefined) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 text-sm">
      <ListChecks className="h-5 w-5 flex-shrink-0 text-gray-500" />
      <div className="min-w-0 flex-1">
        {list ? (
          <>
            <span className="font-medium text-gray-900">Suspicious institutions list:</span>{' '}
            <span className="text-gray-700">{list.count.toLocaleString('en-IN')} institutions</span>
            <div className="text-xs text-gray-500 break-words">
              {list.fileName}, updated {new Date(list.uploadedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              {list.uploadedBy ? ` by ${list.uploadedBy}` : ''}
            </div>
          </>
        ) : (
          <span className="text-amber-800">No suspicious institutions list is loaded, so institutions are not being checked.</span>
        )}
        {message && <div className={`text-xs ${message.kind === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{message.text}</div>}
      </div>
      {isSuperAdmin && (
        <>
          <input
            ref={input}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }}
          />
          <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            <Upload className="mr-1 h-4 w-4" />
            {busy ? 'Uploading…' : list ? 'Upload new list' : 'Upload list'}
          </Button>
        </>
      )}
    </div>
  );
};

export default SuspiciousListPanel;
