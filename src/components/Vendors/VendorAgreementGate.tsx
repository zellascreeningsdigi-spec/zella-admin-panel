import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiService, AGREEMENT_REQUIRED_EVENT } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, CheckCircle } from 'lucide-react';
import PdfFrame from './PdfFrame';

interface AgreementSection {
  heading: string | null;
  body: string;
}

// Zella's registered address — mirrors ZELLA_ADDRESS in the backend
// (utils/vendorAgreement.js) so the on-screen parties block matches the PDF.
const ZELLA_LEGAL_NAME = 'Zella Screenings Private Limited';
const ZELLA_ADDRESS = 'DB 60F, Top Floor, LIG Flats, Hari Nagar, New Delhi 110064';

interface VendorAgreementGateProps {
  // Rendered once the vendor has signed the current agreement version.
  children: React.ReactNode;
}

// Full-screen mandatory gate: vendor / vendor-member users must read and e-sign
// the Third-Party Vendor Agreement before they can use the platform. Fetches the
// agreement + current signing status; renders children only once signed. Reopens
// if the agreement is replaced while the vendor is working.
const VendorAgreementGate = ({ children }: VendorAgreementGateProps) => {
  const { logout } = useAuth();
  const { pathname } = useLocation();
  const [loading, setLoading] = useState(true);
  const [signed, setSigned] = useState(false);
  // True when the page behind the gate may hold unsaved work.
  const [pageHasWork, setPageHasWork] = useState(false);
  const [version, setVersion] = useState('');
  const [isUploaded, setIsUploaded] = useState(false);
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [pdfError, setPdfError] = useState('');
  const [title, setTitle] = useState('Third-Party Vendor Agreement');
  const [sections, setSections] = useState<AgreementSection[]>([]);
  const [vendorName, setVendorName] = useState('');
  const [vendorAddress, setVendorAddress] = useState('');
  const [typedName, setTypedName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Several requests can be refused at once; only the first should open the gate.
  const gateOpen = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await apiService.getVendorAgreement();
      if (!res.success || !res.data) {
        gateOpen.current = false;
        setError(res.message || 'Failed to load the agreement.');
        return;
      }
      const isSigned = !!res.data.status?.signed;
      setTitle(res.data.title);
      setSections(res.data.sections || []);
      setVendorName(res.data.vendorName || '');
      setVendorAddress(res.data.vendorAddress || '');
      setVersion(res.data.version);
      setIsUploaded(!!res.data.isUploaded);
      setSigned(isSigned);
      gateOpen.current = !isSigned;
      if (!isSigned && res.data.isUploaded) {
        setPdf(null);
        setPdfError('');
        try {
          setPdf(await apiService.getMyAgreementPdf());
        } catch (e: any) {
          setPdfError(e.message || 'Failed to load the agreement.');
        }
      }
    } catch (e: any) {
      gateOpen.current = false;
      setError(e.message || 'Failed to load the agreement.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const handleRequired = (event: Event) => {
      if (gateOpen.current) return;
      gateOpen.current = true;
      setPageHasWork(!!(event as CustomEvent).detail?.keepPage);
      setTypedName('');
      setAgreed(false);
      setError('');
      load();
    };
    window.addEventListener(AGREEMENT_REQUIRED_EVENT, handleRequired);
    return () => window.removeEventListener(AGREEMENT_REQUIRED_EVENT, handleRequired);
  }, [load]);

  // An uploaded agreement must have loaded before it can be signed.
  const canSign = !!typedName.trim() && agreed && !!version && (!isUploaded || !!pdf);

  const handleSign = async () => {
    if (!canSign) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiService.signVendorAgreement(typedName.trim(), version);
      if (res.success) {
        gateOpen.current = false;
        setSigned(true);
      } else {
        setError(res.message || 'Could not sign the agreement.');
      }
    } catch (e: any) {
      if (e.data?.code === 'AGREEMENT_CHANGED') {
        // Replaced while they were reading: show the new one and start over.
        setAgreed(false);
        await load();
        setError('This agreement has just been updated. Please read the new version before signing.');
      } else {
        setError(e.message || 'Could not sign the agreement.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  // On a case page, keep the page mounted (hidden) while the gate is open so the
  // vendor's unsaved work is still there after signing. Otherwise remount it: the
  // dashboard needs to reload its lists, and a page that was refused its data is
  // empty.
  const keepPage = pageHasWork && pathname !== '/dashboard';

  const gate = (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
          <div className="bg-blue-50 border-b border-blue-200 px-6 py-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <h1 className="text-lg font-bold text-gray-900">{title}</h1>
          </div>

          <div className="px-6 py-4">
            <p className="text-sm text-gray-600 mb-4">
              You must read and sign this agreement before you can use the Zella Screenings vendor
              platform.
            </p>

            {isUploaded ? (
              <PdfFrame file={pdf} error={pdfError} title={title} />
            ) : (
              <>
                {/* Parties block — Zella + Vendor (name + address), matching the PDF. */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  <div className="border rounded-md p-3">
                    <div className="text-[11px] uppercase tracking-wide text-gray-500 mb-1">
                      Zella Screenings
                    </div>
                    <div className="font-semibold text-gray-900">{ZELLA_LEGAL_NAME}</div>
                    <div className="text-sm text-gray-700">{ZELLA_ADDRESS}</div>
                  </div>
                  <div className="border rounded-md p-3">
                    <div className="text-[11px] uppercase tracking-wide text-gray-500 mb-1">
                      Vendor
                    </div>
                    <div className="font-semibold text-gray-900">{vendorName || '—'}</div>
                    <div className="text-sm text-gray-700">
                      {vendorAddress || <span className="italic text-gray-400">Address not provided</span>}
                    </div>
                  </div>
                </div>

                {/* Agreement body */}
                <div className="max-h-[45vh] overflow-y-auto border rounded-md p-4 bg-gray-50 space-y-4 text-sm text-gray-800">
                  {sections.map((s, idx) => (
                    <div key={idx}>
                      {s.heading && <div className="font-semibold text-gray-900 mb-1">{s.heading}</div>}
                      <p className="leading-relaxed whitespace-pre-line">{s.body}</p>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Signature */}
            <div className="mt-5 space-y-4">
              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>
                  I confirm that I am authorized to sign on behalf of the Vendor
                  {vendorName ? ` (${vendorName})` : ''}, that I have read and understood this
                  Agreement, and that I agree to be bound by all of its terms.
                </span>
              </label>

              <div>
                <label htmlFor="signed-name" className="block text-sm font-medium text-gray-700 mb-1">
                  Type your full name to sign <span className="text-red-500">*</span>
                </label>
                <Input
                  id="signed-name"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                  placeholder="Your full name"
                  disabled={submitting}
                />
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-2">
                <Button variant="outline" onClick={logout} disabled={submitting}>
                  Log out
                </Button>
                <Button
                  onClick={handleSign}
                  disabled={submitting || !canSign}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {submitting ? 'Signing…' : 'Agree & Sign'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // `children` stays at the same position in both cases so React keeps its state.
  return (
    <>
      {(signed || keepPage) && <div className={signed ? 'contents' : 'hidden'}>{children}</div>}
      {!signed && gate}
    </>
  );
};

export default VendorAgreementGate;
