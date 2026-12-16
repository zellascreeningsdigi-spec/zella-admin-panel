// Open a file held in memory in a new tab, or download it if the browser
// blocks the tab (or it is a Word file, which browsers can't show).
export const openBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const showable = blob.type === 'application/pdf' || blob.type.startsWith('image/');
  const tab = showable ? window.open(url, '_blank', 'noopener') : null;
  if (!tab) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const formatDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

// ---- contract end dates (calendar days as YYYY-MM-DD, counted in India) ----

/** Today in India as YYYY-MM-DD. */
export const todayYmd = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/** The same calendar day a number of years from today (29 Feb falls back to 28 Feb). */
export const yearsFromToday = (years: number) => {
  const [y, m, d] = todayYmd().split('-').map(Number);
  const date = new Date(Date.UTC(y + years, m - 1, d));
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
};

export const formatDay = (ymd?: string | null) =>
  ymd ? new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

/** Plain words and colours for how close the end date is. */
export const endDateStatus = (daysLeft: number | null) => {
  if (daysLeft === null) return { text: 'No end date', tone: 'gray' as const };
  if (daysLeft < 0) return { text: `Ended ${-daysLeft === 1 ? 'yesterday' : `${-daysLeft} days ago`}`, tone: 'red' as const };
  if (daysLeft === 0) return { text: 'Ends today', tone: 'red' as const };
  if (daysLeft <= 30) return { text: `Ends in ${daysLeft === 1 ? '1 day' : `${daysLeft} days`}`, tone: 'amber' as const };
  return { text: `${daysLeft} days left`, tone: 'green' as const };
};
