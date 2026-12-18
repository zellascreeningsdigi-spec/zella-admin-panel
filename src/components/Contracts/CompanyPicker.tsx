import React, { useEffect, useRef, useState } from 'react';
import { Building2, Loader2, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import apiService from '@/services/api';

export interface PickedCompany { id: string; companyName: string; emails: string[] }

interface Props { onPick: (company: PickedCompany) => void; autoFocus?: boolean }

// Search companies by name and choose one.
const CompanyPicker: React.FC<Props> = ({ onPick, autoFocus }) => {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<PickedCompany[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(0);

  useEffect(() => {
    const ask = ++latest.current;
    const timer = setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const res = await apiService.getCustomers({ search: search.trim() || undefined, limit: 20 });
        if (ask !== latest.current) return;
        setResults((res.data?.customers || []).map((c: any) => ({ id: String(c._id || c.id), companyName: c.companyName, emails: c.emails || [] })));
      } catch (e: any) {
        if (ask === latest.current) setError(e.message || 'Could not load companies.');
      } finally {
        if (ask === latest.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
        <Input aria-label="Search companies" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search companies by name" className="pl-8" autoFocus={autoFocus} />
      </div>
      <div className="max-h-64 overflow-y-auto rounded-md border" role="listbox" aria-label="Companies">
        {loading && !results.length && <div className="flex items-center gap-2 p-3 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>}
        {!loading && !results.length && !error && <div className="p-3 text-sm text-gray-500">No companies match.</div>}
        {error && <div className="p-3 text-sm text-red-600">{error}</div>}
        {results.map((c) => (
          <button key={c.id} type="button" role="option" aria-selected={false} onClick={() => onPick(c)}
            className="flex w-full items-start gap-2 border-b px-3 py-2 text-left last:border-b-0 hover:bg-blue-50 focus:bg-blue-50 focus:outline-none">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-gray-900">{c.companyName}</span>
              <span className="block truncate text-xs text-gray-500">{c.emails.length ? c.emails.join(', ') : 'No email on record'}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default CompanyPicker;
