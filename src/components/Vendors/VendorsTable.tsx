import { Edit, Ban, Trash2, Download, Eye, Upload, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiService } from '@/services/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface Vendor {
  _id: string;
  name: string;
  email: string;
  companyName?: string;
  phone?: string;
  description?: string;
  gstin?: string;
  address?: string;
  addressVerificationPrice: number;
  isActive: boolean;
  type?: 'independent' | 'company';
  createdAt?: string;
  locations?: string[];
  agreement?: {
    signed?: boolean;
    signedName?: string;
    signedAt?: string | null;
    agreementVersion?: string;
    linkSentAt?: string | null;
    custom?: { version?: string; fileName?: string };
  };
  // Created but never emailed their login details.
  loginEmailPending?: boolean;
}

interface VendorsTableProps {
  vendors: Vendor[];
  loading: boolean;
  onEdit: (vendor: Vendor) => void;
  onDeactivate: (vendor: Vendor) => void;
  // Permanently deletes the vendor + its logins (super-admin only, irreversible).
  onDeletePermanently: (vendor: Vendor) => void;
  onViewAgreement: (vendor: Vendor) => void;
  onUploadAgreement: (vendor: Vendor) => void;
  onSendAgreementLink: (vendor: Vendor) => void;
  // Vendor whose link is being emailed right now.
  sendingLinkId?: string | null;
}

const VendorsTable = ({
  vendors,
  loading,
  onEdit,
  onDeactivate,
  onDeletePermanently,
  onViewAgreement,
  onUploadAgreement,
  onSendAgreementLink,
  sendingLinkId,
}: VendorsTableProps) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-gray-500">Loading vendors...</div>
      </div>
    );
  }

  if (vendors.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-gray-300 rounded-lg">
        <div className="text-lg font-medium text-gray-500">No vendors found</div>
        <div className="text-sm text-gray-400 mt-2">Click "Add Vendor" to create one</div>
      </div>
    );
  }

  const statusBadge = (isActive: boolean) => (
    <span
      className={`px-2 py-1 rounded-full text-xs font-medium ${
        isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
      }`}
    >
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );

  const fmtDate = (d?: string | null) =>
    d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';

  // Download the signed agreement PDF (admin/super-admin). Signed vendors only.
  const handleDownloadAgreement = async (vendor: Vendor) => {
    try {
      await apiService.downloadVendorAgreement(vendor._id, vendor.name, vendor.agreement?.signedAt);
    } catch {
      // apiService.downloadBlob already surfaces an alert on failure.
    }
  };

  // Signing status, plus view / upload / send link. Viewing is always available.
  const agreementCell = (vendor: Vendor) => {
    const a = vendor.agreement;
    const signed = !!a?.signed;
    const action = 'h-7 px-2 text-xs justify-start';
    return (
      <div className="text-xs space-y-1">
        <span
          className={`inline-block px-2 py-1 rounded-full font-medium ${
            signed ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
          }`}
        >
          {signed ? 'Signed' : 'Not signed'}
        </span>
        {signed && a?.signedName && <div className="text-gray-700">by {a.signedName}</div>}
        {signed && a?.signedAt && <div className="text-gray-500">{fmtDate(a.signedAt)}</div>}
        {!signed && a?.linkSentAt && (
          <div className="text-gray-500">Link sent {fmtDate(a.linkSentAt)}</div>
        )}
        {!signed && !a?.linkSentAt && (vendor.loginEmailPending || a?.custom?.version) && (
          <div className="text-amber-700">Link not sent yet</div>
        )}
        <div className="flex flex-col items-start -ml-2">
          <Button variant="ghost" size="sm" className={action} onClick={() => onViewAgreement(vendor)}>
            <Eye className="w-3.5 h-3.5 mr-1.5" /> View
          </Button>
          <Button variant="ghost" size="sm" className={action} onClick={() => onUploadAgreement(vendor)}>
            <Upload className="w-3.5 h-3.5 mr-1.5" /> Upload new
          </Button>
          {signed && (
            <Button variant="ghost" size="sm" className={action} onClick={() => handleDownloadAgreement(vendor)}>
              <Download className="w-3.5 h-3.5 mr-1.5" /> Download
            </Button>
          )}
          {!signed && vendor.isActive && (
            <Button
              variant="ghost"
              size="sm"
              className={action}
              disabled={sendingLinkId === vendor._id}
              onClick={() => onSendAgreementLink(vendor)}
            >
              <Mail className="w-3.5 h-3.5 mr-1.5" />
              {sendingLinkId === vendor._id ? 'Sending…' : 'Send link'}
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop table */}
      <div className="rounded-md border hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Locations</TableHead>
              <TableHead>GSTIN</TableHead>
              <TableHead>Price / Case (₹)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="min-w-[150px]">Agreement</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vendors.map((vendor) => (
              <TableRow key={vendor._id}>
                <TableCell>
                  <div className="font-medium">{vendor.name}</div>
                  {vendor.description && (
                    <div className="text-sm text-gray-500 max-w-xs truncate" title={vendor.description}>
                      {vendor.description}
                    </div>
                  )}
                </TableCell>
                <TableCell>{vendor.companyName || '-'}</TableCell>
                <TableCell className="capitalize">{vendor.type || 'independent'}</TableCell>
                <TableCell>
                  <div className="text-sm">{vendor.email}</div>
                  {vendor.phone && <div className="text-xs text-gray-500">{vendor.phone}</div>}
                </TableCell>
                <TableCell className="max-w-[160px]">
                  {vendor.locations && vendor.locations.length > 0 ? (
                    <span className="text-sm truncate block" title={vendor.locations.join(', ')}>
                      {vendor.locations.join(', ')}
                    </span>
                  ) : (
                    <span className="text-sm text-gray-400">-</span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-sm">{vendor.gstin || '-'}</TableCell>
                <TableCell>{vendor.addressVerificationPrice}</TableCell>
                <TableCell>{statusBadge(vendor.isActive)}</TableCell>
                <TableCell>{agreementCell(vendor)}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => onEdit(vendor)} title="Edit">
                      <Edit className="w-4 h-4" />
                    </Button>
                    {vendor.isActive && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeactivate(vendor)}
                        title="Deactivate"
                      >
                        <Ban className="w-4 h-4 text-red-500" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeletePermanently(vendor)}
                      title="Delete Permanently"
                    >
                      <Trash2 className="w-4 h-4 text-red-700" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {vendors.map((vendor) => (
          <div key={vendor._id} className="border rounded-md p-3 space-y-2 bg-white">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium">{vendor.name}</div>
                {vendor.description && (
                  <div className="text-sm text-gray-500">{vendor.description}</div>
                )}
              </div>
              {statusBadge(vendor.isActive)}
            </div>
            <div className="text-sm"><span className="text-gray-500">Company:</span> {vendor.companyName || '-'}</div>
            <div className="text-sm"><span className="text-gray-500">Type:</span> <span className="capitalize">{vendor.type || 'independent'}</span></div>
            <div className="text-sm break-all"><span className="text-gray-500">Email:</span> {vendor.email}</div>
            {vendor.phone && <div className="text-sm"><span className="text-gray-500">Phone:</span> {vendor.phone}</div>}
            {vendor.locations && vendor.locations.length > 0 && (
              <div className="text-sm"><span className="text-gray-500">Locations:</span> {vendor.locations.join(', ')}</div>
            )}
            <div className="text-sm"><span className="text-gray-500">GSTIN:</span> {vendor.gstin || '-'}</div>
            <div className="text-sm"><span className="text-gray-500">Price / Case (₹):</span> {vendor.addressVerificationPrice}</div>
            <div className="text-sm flex items-start gap-2">
              <span className="text-gray-500">Agreement:</span> {agreementCell(vendor)}
            </div>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => onEdit(vendor)}>
                <Edit className="w-4 h-4 mr-2" /> Edit
              </Button>
              {vendor.isActive && (
                <Button variant="outline" size="sm" className="flex-1 text-red-600" onClick={() => onDeactivate(vendor)}>
                  <Ban className="w-4 h-4 mr-2" /> Deactivate
                </Button>
              )}
              <Button variant="outline" size="sm" className="flex-1 text-red-700" onClick={() => onDeletePermanently(vendor)}>
                <Trash2 className="w-4 h-4 mr-2" /> Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};

export default VendorsTable;
