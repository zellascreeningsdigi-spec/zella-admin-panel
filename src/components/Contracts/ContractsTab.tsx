import React, { useCallback, useEffect, useState } from 'react';
import { FilePlus2, FileSignature, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import apiService, { ContractPlaceholder, ContractTemplateInfo } from '@/services/api';
import TemplateCard from './TemplateCard';
import ContractsList from './ContractsList';
import SendContractDialog from './SendContractDialog';
import PreviousContractDialog from './PreviousContractDialog';

// Contracts page (super admins only): the global template, sending to any
// company, and every contract, signed or not. Company templates and
// previous contracts live on each company's page in Datahub.
const ContractsTab: React.FC = () => {
  const [template, setTemplate] = useState<ContractTemplateInfo | null>(null);
  const [placeholders, setPlaceholders] = useState<ContractPlaceholder[]>([]);
  const [editorAvailable, setEditorAvailable] = useState(false);
  const [error, setError] = useState('');
  const [sendOpen, setSendOpen] = useState(false);
  const [previousOpen, setPreviousOpen] = useState(false);
  const [note, setNote] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([apiService.getGlobalContractTemplate(), apiService.getContractSettings()]);
      setTemplate(t.data?.template || null);
      setPlaceholders(s.data?.placeholders || []);
      setEditorAvailable(!!s.data?.editorAvailable);
    } catch (e: any) { setError(e.message || 'Could not load contracts.'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-blue-50 p-2"><FileSignature className="h-6 w-6 text-blue-600" /></div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Contracts / Agreements</h1>
          <p className="text-sm text-gray-600">
            The global template is used for every company unless the company has its own template (set on the company's page in Datahub).
            Contracts are sent as PDFs; upload the signed copy when it comes back. Agreements a company already has can be added as previous contracts, so every end date is tracked here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { setNote(''); setPreviousOpen(true); }}><FilePlus2 className="mr-2 h-4 w-4" />Add previous contract</Button>
          <Button onClick={() => { setNote(''); setSendOpen(true); }}><Send className="mr-2 h-4 w-4" />Send contract</Button>
        </div>
      </div>
      {note && <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{note}</div>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <TemplateCard scope="global" template={template} editorAvailable={editorAvailable} onChanged={load} />
      {placeholders.length > 0 && (
        <div className="rounded-lg border bg-gray-50 p-3 text-xs text-gray-700">
          <div className="mb-1 font-medium">Fields in Word templates</div>
          In the editor, select the text that changes per company and use the <b>Contract fields</b> panel on the left to turn it into a field such as {'{{price_per_check}}'}.
          These are filled in automatically, or taken from the company:
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {placeholders.map((p) => <li key={p.name}><code className="rounded bg-white px-1">{`{{${p.name}}}`}</code> {p.label}</li>)}
          </ul>
          <div className="mt-1">Any other field (price, contact person…) is typed in when sending, and remembered for that company.</div>
          <div className="mt-1 text-gray-500">PDF templates are sent exactly as edited.</div>
        </div>
      )}
      <ContractsList refreshKey={refreshKey} />
      <PreviousContractDialog open={previousOpen} onOpenChange={setPreviousOpen} onAdded={(m) => { setNote(m); setRefreshKey((k) => k + 1); }} />
      <SendContractDialog open={sendOpen} onOpenChange={setSendOpen} onSent={(m) => { setNote(m); setRefreshKey((k) => k + 1); }} />
    </div>
  );
};

export default ContractsTab;
