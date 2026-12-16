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
