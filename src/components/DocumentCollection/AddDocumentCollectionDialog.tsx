import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiService } from '@/services/api';
import { DocumentCollection } from '@/types/documentCollection';
import { BgvGroup } from '@/types/bgvGroup';

interface AddDocumentCollectionDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editCollection?: DocumentCollection | null;
  preselectedCustomerId?: string;
  preselectedCompanyName?: string;
}

interface FormData {
  code: string;
  name: string;
  phone: string;
  email: string;
  customerId: string;
  companyName: string;
  bgvGroupId: string;
}

interface FormErrors {
  [key: string]: string;
}

const AddDocumentCollectionDialog = ({
  open,
  onClose,
  onSuccess,
  editCollection,
  preselectedCustomerId,
  preselectedCompanyName,
}: AddDocumentCollectionDialogProps) => {
  const [formData, setFormData] = useState<FormData>({
    code: '',
    name: '',
    phone: '',
    email: '',
    customerId: '',
    companyName: '',
    bgvGroupId: '',
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [bgvGroups, setBgvGroups] = useState<BgvGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);

  // The group the candidate is on when the dialog opens, to tell whether it changed.
  const originalGroupId = editCollection
    ? (typeof editCollection.bgvGroupId === 'object' && editCollection.bgvGroupId
        ? editCollection.bgvGroupId._id
        : (editCollection.bgvGroupId || ''))
    : '';
  const groupLocked = !!editCollection && (
    editCollection.verificationStatus === 'completed' || !!(editCollection as any).submittedAt
  );

  useEffect(() => {
    if (open) {
      fetchCustomers();
    }
  }, [open]);

  useEffect(() => {
    if (editCollection && open) {
      setFormData({
        code: editCollection.code || '',
        name: editCollection.name || '',
        phone: editCollection.phone || '',
        email: editCollection.email || '',
        customerId: editCollection.customerId || '',
        companyName: editCollection.companyName || '',
        // The list endpoint populates this to an object; other endpoints return
        // the bare id. Normalise to an id for the select.
        bgvGroupId: typeof editCollection.bgvGroupId === 'object' && editCollection.bgvGroupId
          ? editCollection.bgvGroupId._id
          : (editCollection.bgvGroupId || ''),
      });
    } else if (!editCollection && open) {
      setFormData({
        code: '',
        name: '',
        phone: '',
        email: '',
        customerId: preselectedCustomerId || '',
        companyName: preselectedCompanyName || '',
        bgvGroupId: '',
      });
      setErrors({});
    }
  }, [editCollection, open, preselectedCustomerId, preselectedCompanyName]);

  // Groups are per-company, so the list reloads whenever the company changes.
  useEffect(() => {
    if (!open || !formData.customerId) {
      setBgvGroups([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setLoadingGroups(true);
        const response = await apiService.getBgvGroups(formData.customerId);
        if (!cancelled && response.success) {
          setBgvGroups((response.data as BgvGroup[]) || []);
        }
      } catch (error) {
        console.error('Failed to fetch BGV groups:', error);
        if (!cancelled) setBgvGroups([]);
      } finally {
        if (!cancelled) setLoadingGroups(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, formData.customerId]);

  const fetchCustomers = async () => {
    try {
      setLoadingCustomers(true);
      const response = await apiService.getCustomers({ limit: 200 });
      if (response.success && response.data) {
        setCustomers(response.data.customers || []);
      }
    } catch (error) {
      console.error('Failed to fetch customers:', error);
    } finally {
      setLoadingCustomers(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleCustomerChange = (customerId: string) => {
    const customer = customers.find((c) => c._id === customerId);
    setFormData((prev) => ({
      ...prev,
      customerId,
      companyName: customer ? customer.companyName : '',
      // A group belongs to one company, so a stale selection would be rejected
      // by the server. Clear it whenever the company changes.
      bgvGroupId: prev.customerId === customerId ? prev.bgvGroupId : '',
    }));
    if (errors.customerId) {
      setErrors((prev) => ({ ...prev, customerId: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.code.trim()) newErrors.code = 'Code is required';
    if (!formData.name.trim()) newErrors.name = 'Candidate name is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone is required';
    else if (!/^\d{10}$/.test(formData.phone.replace(/\D/g, ''))) {
      newErrors.phone = 'Phone must be 10 digits';
    }
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (!formData.customerId) newErrors.customerId = 'Company is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      let response;
      if (editCollection?._id) {
        // The group changes through its own endpoint, which checks the group
        // belongs to the company and protects candidates who are mid-form.
        const { bgvGroupId, ...details } = formData;
        response = await apiService.updateDocumentCollection(editCollection._id, details);
        if (response.success && bgvGroupId !== originalGroupId) {
          const moved = await apiService.changeDocumentCollectionGroup(editCollection._id, bgvGroupId || null);
          if (!moved.success) {
            alert(`Details saved, but the group was not changed: ${moved.message || 'unknown error'}`);
            onSuccess();
            return;
          }
          if (moved.data?.started) {
            alert(
              'Saved. This candidate has already started filling the form, so they keep their answers. ' +
              (bgvGroupId
                ? 'They now see the new group\'s form; anything newly required stays optional for them.'
                : 'They keep the questions they already have. Use "New link" on the candidate if they should start over on the company form.')
            );
            onSuccess();
            return;
          }
        }
      } else {
        // When a group is chosen the server resolves config from it. Otherwise
        // fall back to the company's config, as before. Resolving server-side
        // means a stale customer list in this dialog can no longer produce a
        // candidate with the wrong config.
        const selectedCustomer = customers.find(c => c._id === formData.customerId);
        const payload: any = {
          ...formData,
          bgvGroupId: formData.bgvGroupId || null,
          formConfig: formData.bgvGroupId
            ? undefined
            : (selectedCustomer?.bgvFormConfig || undefined),
        };
        response = await apiService.createDocumentCollection(payload);
      }

      if (response.success) {
        alert(
          editCollection
            ? 'Document collection updated successfully!'
            : 'Document collection created successfully!'
        );
        onSuccess();
      } else {
        alert(response.message || 'Failed to save');
      }
    } catch (error: any) {
      console.error('Submit error:', error);
      alert(error.message || 'Failed to save');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editCollection ? 'Edit Document Collection' : 'Add Document Collection'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="dc-code">
              Code <span className="text-red-500">*</span>
            </Label>
            <Input
              id="dc-code"
              value={formData.code}
              onChange={(e) => handleInputChange('code', e.target.value)}
              placeholder="e.g., DC001"
            />
            {errors.code && <p className="text-sm text-red-500 mt-1">{errors.code}</p>}
          </div>

          <div>
            <Label htmlFor="dc-name">
              Candidate Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="dc-name"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Full name"
            />
            {errors.name && <p className="text-sm text-red-500 mt-1">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="dc-phone">
                Phone <span className="text-red-500">*</span>
              </Label>
              <Input
                id="dc-phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                placeholder="10-digit mobile"
              />
              {errors.phone && <p className="text-sm text-red-500 mt-1">{errors.phone}</p>}
            </div>

            <div>
              <Label htmlFor="dc-email">
                Email <span className="text-red-500">*</span>
              </Label>
              <Input
                id="dc-email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="candidate@example.com"
              />
              {errors.email && <p className="text-sm text-red-500 mt-1">{errors.email}</p>}
            </div>
          </div>

          <div>
            <Label htmlFor="dc-company">
              Company <span className="text-red-500">*</span>
            </Label>
            {preselectedCustomerId && !editCollection ? (
              <div className="w-full px-3 py-2 border border-gray-200 rounded-md bg-gray-50 text-gray-700">
                {preselectedCompanyName}
              </div>
            ) : (
              <select
                id="dc-company"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={formData.customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                disabled={loadingCustomers}
              >
                <option value="">{loadingCustomers ? 'Loading companies...' : 'Select a company'}</option>
                {customers.map((customer) => (
                  <option key={customer._id} value={customer._id}>
                    {customer.companyName}
                  </option>
                ))}
              </select>
            )}
            {errors.customerId && (
              <p className="text-sm text-red-500 mt-1">{errors.customerId}</p>
            )}
          </div>

          {/* BGV group: optional. Selecting one applies that group's form to
              this candidate's link instead of the company form. Editable until
              the candidate submits. */}
          <div>
              <Label htmlFor="dc-bgv-group">BGV Group</Label>
              <select
                id="dc-bgv-group"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400"
                value={formData.bgvGroupId}
                onChange={(e) => handleInputChange('bgvGroupId', e.target.value)}
                disabled={!formData.customerId || loadingGroups || groupLocked}
              >
                <option value="">
                  {!formData.customerId
                    ? 'Select a company first'
                    : loadingGroups
                      ? 'Loading groups...'
                      : 'Company default config'}
                </option>
                {bgvGroups.map((group) => (
                  <option key={group._id} value={group._id}>
                    {group.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {groupLocked
                  ? 'This candidate has submitted, so their group can no longer change.'
                  : formData.customerId && !loadingGroups && bgvGroups.length === 0
                    ? 'No groups defined for this company. The company default config will be used.'
                    : editCollection
                      ? 'Changing the group changes which form this candidate fills. Their link stays the same.'
                      : 'Optional. Leave blank to use the company default config.'}
              </p>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editCollection ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddDocumentCollectionDialog;
