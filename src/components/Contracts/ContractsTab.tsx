import React, { useCallback, useEffect, useState } from 'react';
import { FileSignature } from 'lucide-react';
import apiService, { ContractPlaceholder, ContractTemplateInfo } from '@/services/api';
import TemplateCard from './TemplateCard';
import ContractsList from './ContractsList';

// Contracts page (super admins only): the global template and every
// contract sent, signed or not. Company templates and sending live on each
// company's page in Datahub.
const ContractsTab: React.FC = () => {
  const [template, setTemplate] = useState<ContractTemplateInfo | null>(null);
  const [placeholders, setPlaceholders] = useState<ContractPlaceholder[]>([]);
  const [editorAvailable, setEditorAvailable] = useState(false);
  const [error, setError] = useState('');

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
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Contracts</h1>
          <p className="text-sm text-gray-600">
            The global template is used for every company unless the company has its own template (set on the company's page in Datahub).
            Contracts are sent as PDFs; upload the signed copy when it comes back.
          </p>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <TemplateCard scope="global" template={template} editorAvailable={editorAvailable} onChanged={load} />
      {placeholders.length > 0 && (
        <div className="rounded-lg border bg-gray-50 p-3 text-xs text-gray-700">
          <div className="mb-1 font-medium">Blanks for Word templates</div>
          Type these anywhere in a Word template and they are filled in for each company when the contract is sent:
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {placeholders.map((p) => <li key={p.name}><code className="rounded bg-white px-1">{`{{${p.name}}}`}</code> {p.label}</li>)}
          </ul>
          <div className="mt-1 text-gray-500">PDF templates are sent exactly as edited.</div>
        </div>
      )}
      <ContractsList />
    </div>
  );
};

export default ContractsTab;
