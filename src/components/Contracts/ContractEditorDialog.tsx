import React, { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import apiService from '@/services/api';

declare global {
  interface Window { DocsAPI?: { DocEditor: new (id: string, config: Record<string, any>) => { destroyEditor: () => void } } }
}

// The editor script is loaded once, from the document server.
const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
  if (window.DocsAPI) return resolve();
  const existing = document.querySelector<HTMLScriptElement>(`script[data-onlyoffice="${src}"]`);
  const el = existing || Object.assign(document.createElement('script'), { src, async: true });
  el.dataset.onlyoffice = src;
  el.addEventListener('load', () => resolve());
  el.addEventListener('error', () => reject(new Error('The document editor could not be reached.')));
  if (!existing) document.body.appendChild(el);
});

interface Props {
  templateId: string;
  title: string;
  format: 'docx' | 'pdf';
  onClose: (changed: boolean) => void;
}

// Full-screen ONLYOFFICE editor for one contract template. The uploaded file
// itself is edited, so its layout stays exactly as it was. Saving (the Save
// button, or closing) stores a new version on the server.
const ContractEditorDialog: React.FC<Props> = ({ templateId, title, format, onClose }) => {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const startVersion = useRef<number | null>(null);
  const modified = useRef(false);
  const editor = useRef<{ destroyEditor: () => void } | null>(null);
  const holderId = `contract-editor-${templateId}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiService.getContractTemplateEditor(templateId);
        if (!res.data) throw new Error('The editor settings could not be loaded.');
        startVersion.current = res.data.version;
        await loadScript(res.data.scriptUrl);
        if (cancelled || !window.DocsAPI) return;
        editor.current = new window.DocsAPI.DocEditor(holderId, {
          ...res.data.config,
          width: '100%',
          height: '100%',
          events: {
            onAppReady: () => setLoading(false),
            onDocumentStateChange: (e: { data: boolean }) => { if (e.data) modified.current = true; setUnsaved(e.data); },
            onError: (e: { data?: { errorDescription?: string } }) => setError(e.data?.errorDescription || 'The editor reported an error.')
          }
        });
      } catch (e: any) {
        if (!cancelled) { setError(e.message || 'The editor could not be opened.'); setLoading(false); }
      }
    })();
    return () => {
      cancelled = true;
      editor.current?.destroyEditor();
      editor.current = null;
    };
  }, [templateId, holderId]);

  // Closing ends the session; the server stores the file a few seconds later.
  // If nothing was ever changed there is nothing to wait for.
  const close = async () => {
    if (!modified.current) {
      editor.current?.destroyEditor();
      editor.current = null;
      onClose(false);
      return;
    }
    setClosing(true);
    editor.current?.destroyEditor();
    editor.current = null;
    let changed = false;
    for (let i = 0; i < 12 && startVersion.current !== null; i++) {
      const res = await apiService.getContractTemplateEditor(templateId).catch(() => null);
      if (res?.data && res.data.version !== startVersion.current) { changed = true; break; }
      await new Promise((r) => setTimeout(r, 1000));
    }
    onClose(changed);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white" role="dialog" aria-label={`Edit ${title}`}>
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-gray-900">{title}</div>
          <div className="text-xs text-gray-500">
            {unsaved ? 'Unsaved changes. Click Save in the editor, or close to save.' : 'Changes are saved as a new version when you click Save or close.'}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={close} disabled={closing}>
          {closing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <X className="mr-1 h-4 w-4" />}
          {closing ? 'Saving…' : 'Close'}
        </Button>
      </div>
      {format === 'pdf' && (
        <div className="border-b bg-amber-50 px-4 py-2 text-xs text-amber-800">
          PDF text does not reflow: a longer line can run into the next one, and saving may shift spacing slightly.
          Keep PDF edits short (a date, a figure, a name). For bigger changes, edit the Word version and upload it.
        </div>
      )}
      {error && <div className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}
      <div className="relative flex-1">
        {loading && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening the editor…
          </div>
        )}
        <div id={holderId} className="h-full w-full" />
      </div>
    </div>
  );
};

export default ContractEditorDialog;
