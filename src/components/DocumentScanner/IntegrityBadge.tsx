import React from 'react';
import { CircleHelp, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';

// Results of the tamper checks run on each scanned document (backend:
// services/documentIntegrityService.js). Null on jobs scanned before the
// checks existed.
export interface IntegritySignal {
  check: 'file' | 'hidden_text' | 'visual' | 'name';
  level: 'red' | 'amber' | 'info';
  message: string;
}
export interface DocIntegrity {
  level: 'red' | 'amber' | 'none' | 'unchecked';
  signals: IntegritySignal[];
  checks?: Record<string, string>;
}
export interface InstitutionFlag {
  level: 'red' | 'amber';
  listedName: string;
  address: string;
  reason: string;
  source: string;
  comments: string;
  matchedOn: 'name' | 'text';
}

const STYLES = {
  red: { label: 'Possible tampering', className: 'bg-red-50 text-red-700 border-red-200', Icon: ShieldX },
  amber: { label: 'Please check', className: 'bg-amber-50 text-amber-800 border-amber-200', Icon: ShieldAlert },
  unchecked: { label: "Couldn't be checked", className: 'bg-gray-100 text-gray-600 border-gray-200', Icon: CircleHelp },
  // Nothing found and the AI (OpenAI) visual check ran on it.
  checked: { label: 'Checked · no tampering found', className: 'bg-green-50 text-green-700 border-green-200', Icon: ShieldCheck },
  // Nothing found, but the AI visual check was off or didn't run.
  none: { label: 'File checks passed · AI check not run', className: 'bg-white text-gray-500 border-gray-200', Icon: ShieldCheck },
  // Scanned before the checks existed.
  missing: { label: 'Not checked', className: 'bg-gray-100 text-gray-600 border-gray-200', Icon: CircleHelp }
} as const;

/** True when the AI visual check ran on the document and nothing was found. */
export const isCheckedClean = (integrity?: DocIntegrity | null) =>
  !!integrity && integrity.level === 'none' && integrity.checks?.visual === 'done';

export const IntegrityBadge: React.FC<{ integrity?: DocIntegrity | null }> = ({ integrity }) => {
  const style = !integrity ? STYLES.missing
    : isCheckedClean(integrity) ? STYLES.checked
    : STYLES[integrity.level] || STYLES.unchecked;
  const { label, className, Icon } = style;
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${className}`}>
      <Icon className="h-3 w-3 flex-shrink-0" />
      {label}
    </span>
  );
};

// The reasons, always visible (not only in a tooltip).
export const IntegrityReasons: React.FC<{ integrity?: DocIntegrity | null; className?: string }> = ({ integrity, className = '' }) => {
  if (!integrity) return null;
  const flagged = integrity.signals.filter((s) => s.level !== 'info');
  const notes = integrity.signals.filter((s) => s.level === 'info');
  if (!flagged.length && !notes.length && integrity.level !== 'unchecked') return null;
  return (
    <ul className={`space-y-0.5 text-[11px] leading-snug ${className}`}>
      {integrity.level === 'unchecked' && !integrity.signals.length && <li className="text-gray-600">This file could not be read, so it was not checked for editing.</li>}
      {flagged.map((s, i) => (
        <li key={`f${i}`} className={s.level === 'red' ? 'text-red-700' : 'text-amber-800'}>• {s.message}</li>
      ))}
      {notes.map((s, i) => (
        <li key={`n${i}`} className="text-gray-500">Note: {s.message}</li>
      ))}
    </ul>
  );
};

export const InstitutionFlags: React.FC<{ flags?: InstitutionFlag[] | null; status?: string | null }> = ({ flags, status }) => {
  if (status === 'no_list' || status === 'error') {
    return (
      <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
        {status === 'no_list'
          ? 'The institution was not checked: no suspicious institutions list was loaded when this was scanned.'
          : 'The institution could not be checked against the suspicious institutions list.'}
      </div>
    );
  }
  if (!flags || !flags.length) return null;
  const red = flags.some((f) => f.level === 'red');
  return (
    <div className={`rounded-md border p-3 text-sm ${red ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'}`}>
      <div className={`flex items-center gap-1.5 font-medium ${red ? 'text-red-800' : 'text-amber-900'}`}>
        <ShieldAlert className="h-4 w-4 flex-shrink-0" />
        {red ? 'Institution is on the suspicious institutions list' : 'Institution may be on the suspicious institutions list'}
      </div>
      <ul className="mt-2 space-y-2">
        {flags.map((f, i) => (
          <li key={i} className="text-xs text-gray-800 break-words">
            <div className="font-medium">{f.listedName}{f.address && f.address !== 'NA' ? `, ${f.address}` : ''}</div>
            <div>{f.reason}</div>
            {f.comments && f.comments !== 'NA' && <div className="text-gray-600">Listed as: {f.comments}</div>}
            {f.source && f.source !== 'NA' && <div className="text-gray-500">Source: {f.source}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
};
