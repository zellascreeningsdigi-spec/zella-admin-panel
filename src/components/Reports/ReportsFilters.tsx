import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SearchableSelect from '@/components/ui/searchable-select';
import { apiService, ReportFilterOption } from '@/services/api';

export interface ReportFilters {
  search: string;
  customerId: string;
  requestedBy: string;
  dateFrom: string;
  dateTo: string;
  status: string;
  delivery: string;
  hasDocuments: string;
  sort: string;
}

export const EMPTY_REPORT_FILTERS: ReportFilters = {
  search: '',
  customerId: '',
  requestedBy: '',
  dateFrom: '',
  dateTo: '',
  status: '',
  delivery: '',
  hasDocuments: '',
  sort: 'createdAt:desc',
};

// Sorting changes the order, not which reports are shown.
export const hasActiveReportFilters = ({ sort, ...filters }: ReportFilters) =>
  Object.values(filters).some((value) => value.trim() !== '');

interface ReportsFiltersProps {
  filters: ReportFilters;
  onChange: (filters: ReportFilters) => void;
  // Company users only ever see their own company.
  showCompany: boolean;
}

const selectClass =
  'h-11 sm:h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

// Two entries can share a name; number the repeats so each can be picked.
const withUniqueNames = (options: ReportFilterOption[]) => {
  const seen = new Map<string, number>();
  return options.map((option) => {
    const count = (seen.get(option.name) || 0) + 1;
    seen.set(option.name, count);
    return count > 1 ? { ...option, name: `${option.name} (${count})` } : option;
  });
};

const ReportsFilters: React.FC<ReportsFiltersProps> = ({ filters, onChange, showCompany }) => {
  const [companies, setCompanies] = useState<ReportFilterOption[]>([]);
  const [senders, setSenders] = useState<ReportFilterOption[]>([]);
  const [optionsError, setOptionsError] = useState('');
  const [search, setSearch] = useState(filters.search);

  useEffect(() => {
    let active = true;
    apiService.getReportFilterOptions()
      .then((res) => {
        if (!active) return;
        setCompanies(withUniqueNames(res.companies || []));
        setSenders(withUniqueNames(res.senders || []));
      })
      .catch(() => {
        if (active) setOptionsError('The company and sender lists could not be loaded. Refresh the page to try again.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => { setSearch(filters.search); }, [filters.search]);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    if (search === filters.search) return;
    const timer = setTimeout(() => onChange({ ...filters, search }), 400);
    return () => clearTimeout(timer);
  }, [search, filters, onChange]);

  // `search` is included so text typed just before another change is not lost.
  const set = (key: keyof ReportFilters, value: string) => onChange({ ...filters, search, [key]: value });

  const nameOf = (options: ReportFilterOption[], id: string) => options.find((o) => o.id === id)?.name || '';
  const idOf = (options: ReportFilterOption[], name: string) => options.find((o) => o.name === name)?.id || '';

  return (
    <div className="mb-4 space-y-3 rounded-lg border bg-gray-50 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            className="bg-white pl-9"
            aria-label="Search reports"
            placeholder="Search by report, company, message or recipient email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {(hasActiveReportFilters(filters) || search !== '') && (
          <Button
            variant="outline"
            onClick={() => {
              setSearch('');
              onChange({ ...EMPTY_REPORT_FILTERS, sort: filters.sort });
            }}
          >
            <X className="mr-2 h-4 w-4" />
            Clear filters
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {showCompany && (
          <div>
            <Label>Company</Label>
            <SearchableSelect
              options={companies.map((c) => c.name)}
              value={nameOf(companies, filters.customerId)}
              onChange={(name) => set('customerId', idOf(companies, name))}
              allLabel="All companies"
              searchPlaceholder="Search companies…"
            />
          </div>
        )}
        <div>
          <Label htmlFor="report-from">From date</Label>
          <Input
            id="report-from"
            type="date"
            className="bg-white"
            value={filters.dateFrom}
            max={filters.dateTo || undefined}
            onChange={(e) => set('dateFrom', e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="report-to">To date</Label>
          <Input
            id="report-to"
            type="date"
            className="bg-white"
            value={filters.dateTo}
            min={filters.dateFrom || undefined}
            onChange={(e) => set('dateTo', e.target.value)}
          />
        </div>
        <div>
          <Label>Sent by</Label>
          <SearchableSelect
            options={senders.map((s) => s.name)}
            value={nameOf(senders, filters.requestedBy)}
            onChange={(name) => set('requestedBy', idOf(senders, name))}
            allLabel="Anyone"
            searchPlaceholder="Search people…"
          />
        </div>
        <div>
          <Label htmlFor="report-status">Status</Label>
          <select id="report-status" className={selectClass} value={filters.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In progress</option>
            <option value="submitted">Submitted</option>
            <option value="reviewed">Reviewed</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div>
          <Label htmlFor="report-delivery">Email delivery</Label>
          <select id="report-delivery" className={selectClass} value={filters.delivery} onChange={(e) => set('delivery', e.target.value)}>
            <option value="">Any</option>
            <option value="sent">Sent to everyone</option>
            <option value="failed">Failed for someone</option>
          </select>
        </div>
        <div>
          <Label htmlFor="report-documents">Documents</Label>
          <select id="report-documents" className={selectClass} value={filters.hasDocuments} onChange={(e) => set('hasDocuments', e.target.value)}>
            <option value="">Any</option>
            <option value="true">With documents</option>
            <option value="false">No documents</option>
          </select>
        </div>
        <div>
          <Label htmlFor="report-sort">Sort by</Label>
          <select id="report-sort" className={selectClass} value={filters.sort} onChange={(e) => set('sort', e.target.value)}>
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="companyName:asc">Company A to Z</option>
            <option value="companyName:desc">Company Z to A</option>
          </select>
        </div>
      </div>

      {optionsError && <p className="text-sm text-red-600">{optionsError}</p>}
    </div>
  );
};

export default ReportsFilters;
