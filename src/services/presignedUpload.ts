import { api } from '../api/client';

export interface SignedUpload {
  key: string;
  url: string;
  headers: Record<string, string>;
}

export type UploadPurpose =
  | 'selfie'
  | 'document'
  | 'avatar'
  | 'chat'
  | 'leave'
  | 'task'
  | 'payroll-import'
  | 'payroll-slip';

export interface SignUploadParams {
  purpose: UploadPurpose;
  contentType: string;
  filename?: string;
  employeeId?: string;
  docId?: string;
  conversationId?: string;
  messageId?: string;
  leaveId?: string;
  taskId?: string;
}

export async function signUpload(params: SignUploadParams): Promise<SignedUpload | null> {
  const { data, error } = await api.post<SignedUpload>('/uploads/sign', params);
  if (error || !data) return null;
  return data;
}

export async function signSelfieUpload(params: {
  contentType: string;
  employeeId: string;
}): Promise<SignedUpload | null> {
  return signUpload({
    purpose: 'selfie',
    contentType: params.contentType,
    employeeId: params.employeeId,
  });
}

export async function signDownload(key: string): Promise<string | null> {
  const { data, error } = await api.post<{ url: string }>('/uploads/sign-get', { key });
  if (error || !data?.url) return null;
  return data.url;
}

export async function registerDocumentByKey(params: {
  employeeId: string;
  key: string;
  name: string;
  size: number;
  contentType: string;
  docType: string;
}): Promise<{ ok: boolean; message?: string }> {
  const { error } = await api.post(
    `/employees/${params.employeeId}/documents/by-key`,
    {
      key: params.key,
      name: params.name,
      size: params.size,
      contentType: params.contentType,
      docType: params.docType,
    },
  );
  if (error) return { ok: false, message: (error.value as any)?.message ?? `HTTP ${error.status}` };
  return { ok: true };
}

export async function uploadToS3(signed: SignedUpload, fileUri: string): Promise<boolean> {
  try {
    const fileRes = await fetch(fileUri);
    const blob = await fileRes.blob();
    const putRes = await fetch(signed.url, {
      method: 'PUT',
      headers: signed.headers,
      body: blob,
    });
    return putRes.ok;
  } catch {
    return false;
  }
}
