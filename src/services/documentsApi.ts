/**
 * Employee documents hooks. Wraps Eden Treaty calls in TanStack Query hooks.
 *
 * Endpoints (apps/api/src/modules/employees/controller.ts):
 *   GET /api/v1/employees/:id/documents
 *     → { documents, checklist }
 *
 * Field mapping (server stores S3 key in `fileUrl`; mobile prefers `key`):
 *   fileUrl  → key
 *   fileName → name
 *   fileSize → size
 *   isVerified → verified
 */
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export type EmployeeDocument = {
  _id: string;
  name: string;
  type: string;
  category?: string;
  size?: number;
  mimeType?: string;
  uploadedAt?: string;
  verified?: boolean;
  /** S3 key — feed this into POST /uploads/sign-get to download. */
  key: string;
};

export type DocumentChecklistItem = {
  type: string;
  label?: string;
  isRequired: boolean;
  uploaded: boolean;
  document?: EmployeeDocument | null;
};

export type DocumentsResponse = {
  documents: EmployeeDocument[];
  checklist: DocumentChecklistItem[];
};

export function documentsKey(employeeId: string) {
  return ['employee', employeeId, 'documents'] as const;
}

function mapDoc(raw: any): EmployeeDocument {
  return {
    _id: String(raw?._id ?? ''),
    name: raw?.fileName ?? raw?.name ?? raw?.label ?? raw?.type ?? '',
    type: raw?.type ?? '',
    category: raw?.category,
    size: raw?.fileSize ?? raw?.size,
    mimeType: raw?.mimeType,
    uploadedAt: raw?.uploadedAt ?? raw?.createdAt,
    verified: raw?.isVerified ?? raw?.verified,
    key: raw?.fileUrl ?? raw?.key ?? '',
  };
}

export function useMyDocumentsQuery(employeeId: string | undefined) {
  return useQuery({
    enabled: !!employeeId,
    queryKey: documentsKey(employeeId ?? 'none'),
    queryFn: async (): Promise<DocumentsResponse> => {
      if (!employeeId) throw new Error('Missing employee id');
      const { data, error } = await api.get(`/employees/${employeeId}/documents`);
      if (error) {
        throw new Error(error.value?.message ?? 'Failed to load documents');
      }
      const payload = data as { documents?: any[]; checklist?: any[] };
      const documents: EmployeeDocument[] = (payload?.documents ?? []).map(mapDoc);
      const checklist: DocumentChecklistItem[] = (payload?.checklist ?? []).map((c: any) => ({
        type: c?.type ?? '',
        label: c?.label,
        isRequired: !!c?.isRequired,
        uploaded: !!c?.uploaded,
        document: c?.document ? mapDoc(c.document) : null,
      }));
      return { documents, checklist };
    },
    staleTime: 60_000,
  });
}
