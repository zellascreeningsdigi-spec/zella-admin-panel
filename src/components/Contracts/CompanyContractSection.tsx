import React, { useCallback, useEffect, useState } from 'react';
import { FilePlus2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import apiService, { ContractTemplateInfo } from '@/services/api';
import TemplateCard from './TemplateCard';
import ContractsList from './ContractsList';
import SendContractDialog from './SendContractDialog';
import PreviousContractDialog from './PreviousContractDialog';

interface Props { customerId: string; companyName: string; emails: string[] }

// A company's contract: which template it gets, its own template if it uses
// a different format, sending, and the contracts sent so far.
const CompanyContractSection: React.FC<Props> = ({ customerId, companyName, emails }) => {
  const [own, setOwn] = useState<ContractTemplateInfo | null>(null);
  const [global, setGlobal] = useState<ContractTemplateInfo | null>(null);
  const [uses, setUses] = useState<'company' | 'global' | null>(null);
  const [editorAvailable, setEditorAvailable] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [previousOpen, setPreviousOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([apiService.getCompanyContractTemplates(customerId), apiService.getContractSettings()]);
      setOwn(t.data?.company || null);
      setGlobal(t.data?.global || null);
      setUses(t.data?.uses || null);
      setEditorAvailable(!!s.data?.editorAvailable);
    } catch (e: any) { setError(e.message || 'Could not load the contract settings.'); }
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex-1">
            <CardTitle>Contract</CardTitle>
            <CardDescription>
              {uses === 'company' ? "This company gets its own template." : uses === 'global' ? `This company gets the global template${global ? ` (${global.fileName}, version ${global.version})` : ''}.` : 'No contract template has been set up yet.'}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { setNote(''); setPreviousOpen(true); }}>
              <FilePlus2 className="mr-2 h-4 w-4" />Add previous contract
            </Button>
            <Button onClick={() => { setNote(''); setSendOpen(true); }} disabled={!uses}>
              <Send className="mr-2 h-4 w-4" />Send contract
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {note && <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{note}</div>}
        {error && <div className="text-sm text-red-600">{error}</div>}
        <TemplateCard scope="company" template={own} customerId={customerId} companyName={companyName}
          editorAvailable={editorAvailable} onChanged={load} />
        <ContractsList customerId={customerId} refreshKey={refreshKey} />
      </CardContent>
      <SendContractDialog open={sendOpen} onOpenChange={setSendOpen} customerId={customerId} companyName={companyName}
        defaultEmails={emails} onSent={(m) => { setNote(m); setRefreshKey((k) => k + 1); }} />
      <PreviousContractDialog open={previousOpen} onOpenChange={setPreviousOpen} customerId={customerId} companyName={companyName}
        onAdded={(m) => { setNote(m); setRefreshKey((k) => k + 1); }} />
    </Card>
  );
};

export default CompanyContractSection;
