import React, { useRef, useState } from 'react';
import { Download, FileText, Pencil, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import apiService, { ContractTemplateInfo } from '@/services/api';
import ContractEditorDialog from './ContractEditorDialog';
import { formatDateTime, openBlob } from './openBlob';

interface Props {
  scope: 'global' | 'company';
  template: ContractTemplateInfo | null;
  customerId?: string;
  companyName?: string;
  editorAvailable: boolean;
  onChanged: () => void;
}

// One contract template: what it is, and upload / edit / remove. Uploads may be PDF or Word; the file itself is edited.
const TemplateCard: React.FC<Props> = ({ scope, template, customerId, companyName, editorAvailable, onChanged }) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const upload = async (file: File) => {
    setBusy(true); setNote(null);
    try {
      const res = await apiService.uploadContractTemplate(file, scope === 'company' ? customerId : undefined);
      const t = res.data.template;
      const blanks = res.data.blanks;
      setNote({
        kind: 'ok',
        text: `Uploaded as version ${t.version}.` + (t.format === 'docx'
          ? (blanks.length ? ` Blanks found: ${blanks.map((b) => `{{${b}}}`).join(', ')}.` : ' No blanks found; it will be sent as written.')
          : ' PDFs are sent exactly as edited (blanks are not filled in).')
      });
      onChanged();
    } catch (e: any) {
      setNote({ kind: 'error', text: e.message || 'Upload failed.' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const download = async () => {
    if (!template) return;
    try {
      openBlob(await apiService.downloadContractTemplate(template.id), template.fileName);
    } catch (e: any) { setNote({ kind: 'error', text: e.message }); }
  };

  const remove = async () => {
    if (!customerId) return;
    setBusy(true); setNote(null);
    try {
      await apiService.removeCompanyContractTemplate(customerId);
      onChanged();
    } catch (e: any) {
      setNote({ kind: 'error', text: e.message || 'Could not remove the template.' });
    } finally { setBusy(false); }
  };

  const heading = scope === 'global' ? 'Global contract template' : `${companyName || 'Company'}'s own template`;
  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-start gap-3">
        <FileText className="mt-0.5 h-5 w-5 flex-shrink-0 text-gray-500" />
        <div className="min-w-0 flex-1">
          <div className="font-medium text-gray-900">{heading}</div>
          {template ? (
            <div className="text-sm text-gray-600 break-words">
              {template.fileName}
              <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium uppercase text-gray-600">{template.format}</span>
              <span className="ml-2 text-xs text-gray-500">
                Version {template.version} · updated {formatDateTime(template.updatedAt)}{template.updatedBy ? ` by ${template.updatedBy}` : ''}
              </span>
            </div>
          ) : (
            <div className="text-sm text-gray-500">
              {scope === 'global' ? 'No global template yet. Contracts cannot be sent until one is uploaded.' : 'Not set. This company uses the global template.'}
            </div>
          )}
          {note && <div className={`mt-1 text-xs ${note.kind === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{note.text}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          {template && (
            <Button variant="outline" size="sm" onClick={download}><Download className="mr-1 h-4 w-4" />Download</Button>
          )}
          {template && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditing(true)}
              disabled={!editorAvailable || busy}
              title={editorAvailable ? 'Edit in the document editor' : 'The document editor is not set up on this server'}
            >
              <Pencil className="mr-1 h-4 w-4" />Edit
            </Button>
          )}
          <input ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} aria-label={`Upload ${heading}`} />
              <Button size="sm" variant={template ? 'outline' : 'default'} onClick={() => input.current?.click()} disabled={busy}>
                <Upload className="mr-1 h-4 w-4" />{busy ? 'Uploading…' : template ? 'Upload new file' : scope === 'global' ? 'Upload template' : 'Use a different template'}
          </Button>
          {scope === 'company' && template && (
            <Button variant="outline" size="sm" onClick={() => setConfirmRemove(true)} disabled={busy} className="text-red-600">
              <Trash2 className="mr-1 h-4 w-4" />Use global
            </Button>
          )}
        </div>
      </div>
      {!editorAvailable && template && (
        <p className="mt-2 text-xs text-amber-700">The document editor is not set up on this server, so templates can be uploaded but not edited here.</p>
      )}
      {editing && template && (
        <ContractEditorDialog
          templateId={template.id}
          format={template.format}
          title={`${heading}: ${template.fileName}`}
          onClose={(changed) => {
            setEditing(false);
            setNote(changed ? { kind: 'ok', text: 'Your changes were saved as a new version.' } : null);
            onChanged();
          }}
        />
      )}
      <ConfirmationDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        onConfirm={() => { setConfirmRemove(false); remove(); }}
        title="Use the global template?"
        description={`${companyName || 'This company'} will get the global template from now on. Contracts already sent are not changed.`}
        confirmText="Use global template"
        destructive
      />
    </div>
  );
};

export default TemplateCard;
