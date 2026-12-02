import React, { useCallback, useMemo } from 'react';
import { X, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import BgvFormRunner, { SubmitResult } from './BgvFormRunner';
import { BuilderOverlay } from '@/components/BgvFormBuilder/BgvFormCard';
import { FormTemplate } from '@/lib/bgvForm/types';
import { FormValues, initialFormValues, mergeSavedProgress } from '@/lib/bgvForm/formState';
import { DocumentCollection } from '@/types/documentCollection';
import apiService from '@/services/api';

interface AdminFormEditorProps {
  collection: DocumentCollection;
  template: FormTemplate;
  onClose: () => void;
  onSaved: () => void;
}

// Lets an admin correct a candidate's BGV answers or fill in what they forgot,
// on the same form the candidate sees. See BgvFormRunner's admin mode.
const AdminFormEditor: React.FC<AdminFormEditorProps> = ({ collection, template, onClose, onSaved }) => {
  const initialValues = useMemo(
    () => mergeSavedProgress(template, initialFormValues(template), collection.formData as FormValues, {
      name: collection.name, phone: collection.phone, email: collection.email,
    }),
    [template, collection]
  );

  const initialUploads = useMemo(() => {
    const uploads: Record<string, string> = {};
    for (const group of [collection.documents, (collection as any).customDocuments]) {
      for (const [key, doc] of Object.entries<any>(group || {})) {
        if (doc?.s3Key) uploads[key] = doc.docName || 'Uploaded';
      }
    }
    return uploads;
  }, [collection]);

  // Admin changes are saved only on "Save changes", so moving between steps
  // does not record an edit.
  const noAutosave = useCallback(async () => {}, []);

  const upload = useCallback(async (uploadKey: string, file: File) => {
    const response = await apiService.adminUploadDocumentCollectionFile(collection._id!, file, uploadKey);
    if (!response.success) throw new Error(response.message || 'Upload failed');
  }, [collection._id]);

  const save = useCallback(async (formData: FormValues): Promise<SubmitResult> => {
    const response = await apiService.adminUpdateDocumentCollectionFormData(collection._id!, formData);
    if (!response.success) return { ok: false, message: response.message || 'Failed to save' };
    onSaved();
    return { ok: true };
  }, [collection._id, onSaved]);

  return (
    <BuilderOverlay>
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b bg-gray-50">
        <div>
          <h2 className="text-lg font-semibold">Edit form answers — {collection.name}</h2>
          <p className="text-xs text-gray-500">{collection.companyName} · {collection.code}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Close">
          <X className="w-5 h-5" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto bg-gray-100 px-2 sm:px-6 py-4">
        <div className="max-w-5xl mx-auto">
          <div className="mb-4 p-3 border border-blue-200 bg-blue-50 rounded-lg text-sm text-blue-900 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              You are editing as an admin. Nothing is required, so you can fill in just what the candidate missed and
              click <strong>Save changes</strong> from any step. The candidate's authorisation is not shown and is never
              changed. The edit is recorded on the candidate.
              {collection.verificationStatus === 'completed' && ' This candidate has submitted: regenerate the report after saving.'}
            </span>
          </div>
          <BgvFormRunner
            mode="admin"
            template={template}
            initialValues={initialValues}
            initialUploads={initialUploads}
            onSaveProgress={noAutosave}
            onUpload={upload}
            onSubmit={save}
            submitLabel="Save changes"
          />
        </div>
      </div>
    </BuilderOverlay>
  );
};

export default AdminFormEditor;
