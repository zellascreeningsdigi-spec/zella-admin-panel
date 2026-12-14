import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { apiService } from '@/services/api';
import { Report } from '@/types/report';

interface ForwardReportDialogProps {
  report: Report | null;
  onClose: () => void;
  // Called once emails have gone out, so the list can refresh.
  onForwarded: () => void;
}

const MAX_NOTE_LENGTH = 2000;

// Send an existing report to more of the company's saved email addresses.
const ForwardReportDialog: React.FC<ForwardReportDialogProps> = ({ report, onClose, onForwarded }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ sent: string[]; failed: { email: string }[] } | null>(null);

  const reportId = report?._id;
  useEffect(() => {
    setSelected([]);
    setNote('');
    setError('');
    setResult(null);
  }, [reportId]);

  const statusOf = new Map((report?.requestedEmails || []).map((r) => [r.email.toLowerCase(), r.status]));
  const emails = Array.from(new Set((report?.customerId?.emails || []).map((e) => e.toLowerCase())));
  const available = emails.filter((e) => statusOf.get(e) !== 'sent');

  const toggle = (email: string) =>
    setSelected((prev) => (prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email]));

  const handleForward = async () => {
    if (!report || selected.length === 0) return;
    setSending(true);
    setError('');
    try {
      setResult(await apiService.forwardReport(report._id, selected, note));
      onForwarded();
    } catch (e: any) {
      setError(e.message || 'Failed to forward the report.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={!!report} onOpenChange={(open) => { if (!open && !sending) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Forward report</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-600">
          <span className="font-medium text-gray-900">{report?.reportType}</span>, {report?.companyName}
        </p>

        {result ? (
          <>
            {result.sent.length > 0 && (
              <p className="rounded-md bg-green-50 p-3 text-sm text-green-800 break-words">
                Sent to {result.sent.join(', ')}.
              </p>
            )}
            {result.failed.length > 0 && (
              <p className="rounded-md bg-red-50 p-3 text-sm text-red-700 break-words">
                Could not send to {result.failed.map((f) => f.email).join(', ')}. Please forward it to them again.
              </p>
            )}
            {result.sent.length === 0 && result.failed.length === 0 && (
              <p className="text-sm text-gray-600">Someone else has just forwarded this report to them.</p>
            )}
            <div className="flex justify-end">
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Forward to</Label>
                {available.length > 1 && (
                  <button
                    type="button"
                    className="text-sm text-blue-700 hover:underline"
                    disabled={sending}
                    onClick={() => setSelected(selected.length === available.length ? [] : available)}
                  >
                    {selected.length === available.length ? 'Clear all' : 'Select all'}
                  </button>
                )}
              </div>
              {emails.length === 0 ? (
                <p className="rounded-md border p-3 text-sm text-gray-600">This company has no saved email addresses.</p>
              ) : (
                <ul className="max-h-60 divide-y overflow-y-auto rounded-md border">
                  {emails.map((email) => {
                    const status = statusOf.get(email);
                    const alreadySent = status === 'sent';
                    return (
                      <li key={email}>
                        <label className={`flex items-center gap-3 px-3 py-2 text-sm ${alreadySent ? 'text-gray-500' : 'cursor-pointer hover:bg-gray-50'}`}>
                          <input
                            type="checkbox"
                            checked={alreadySent || selected.includes(email)}
                            disabled={alreadySent || sending}
                            onChange={() => toggle(email)}
                          />
                          <span className="min-w-0 flex-1 break-all">{email}</span>
                          {alreadySent && <span className="shrink-0 text-xs">Already sent</span>}
                          {status === 'failed' && <span className="shrink-0 text-xs text-red-600">Failed last time</span>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-2 text-xs text-gray-500">
                To forward to someone who is not listed, add their email to the company first. That also creates their login.
              </p>
            </div>

            <div>
              <Label htmlFor="forward-note">Note (optional)</Label>
              <textarea
                id="forward-note"
                rows={3}
                maxLength={MAX_NOTE_LENGTH}
                className="mt-1 w-full rounded-md border border-input px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Shown at the top of the email"
                value={note}
                disabled={sending}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={onClose} disabled={sending}>Cancel</Button>
              <Button onClick={handleForward} disabled={sending || selected.length === 0}>
                {sending ? 'Sending…' : selected.length > 1 ? `Forward to ${selected.length} people` : 'Forward'}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ForwardReportDialog;
