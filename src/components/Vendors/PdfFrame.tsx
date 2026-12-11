import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

interface PdfFrameProps {
  // Null while the file is loading.
  file: Blob | null;
  title: string;
  error?: string;
  className?: string;
}

// Shows a PDF held in memory. Many phones cannot display a PDF inside a page
// (or show only its first page), so there is always a link to open it on its own.
const PdfFrame = ({ file, title, error, className = 'h-[60vh]' }: PdfFrameProps) => {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (error) {
    return <p className="text-sm text-red-600 border rounded-md p-4">{error}</p>;
  }
  if (!url) {
    return (
      <div className={`${className} flex items-center justify-center border rounded-md text-sm text-gray-500`}>
        Loading agreement…
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
      >
        <ExternalLink className="w-4 h-4" /> Open agreement in a new tab
      </a>
      <iframe src={url} title={title} className={`w-full ${className} border rounded-md bg-white`} />
    </div>
  );
};

export default PdfFrame;
