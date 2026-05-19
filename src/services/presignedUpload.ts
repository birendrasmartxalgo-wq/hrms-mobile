import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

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

/**
 * Generic presigned-PUT helper. Returns `null` if the server refuses (most
 * commonly because S3 env vars aren't configured in dev — callers should
 * fall back to multipart upload where they have one).
 */
export async function signUpload(params: SignUploadParams): Promise<SignedUpload | null> {
  const token = await SecureStore.getItemAsync('hrms_token');
  if (!token) return null;
  try {
    const res = await fetch(`${API_URL}/api/v1/uploads/sign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    if (!res.ok) return null;
    return (await res.json()) as SignedUpload;
  } catch {
    return null;
  }
}

/** Back-compat wrapper for the existing punch flow. */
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

/**
 * Register an uploaded document against an employee by its pre-uploaded S3 key.
 * Mobile flow: signUpload({purpose:'document'}) → uploadToS3 → registerDocumentByKey.
 */
export async function registerDocumentByKey(params: {
  employeeId: string;
  key: string;
  name: string;
  size: number;
  contentType: string;
  docType: string;
}): Promise<{ ok: boolean; message?: string }> {
  const token = await SecureStore.getItemAsync('hrms_token');
  if (!token) return { ok: false, message: 'Not signed in' };
  try {
    const res = await fetch(
      `${API_URL}/api/v1/employees/${params.employeeId}/documents/by-key`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          key: params.key,
          name: params.name,
          size: params.size,
          contentType: params.contentType,
          docType: params.docType,
        }),
      },
    );
    if (res.ok) return { ok: true };
    const j = await res.json().catch(() => ({}));
    return { ok: false, message: j?.message ?? `HTTP ${res.status}` };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? 'Network error' };
  }
}

/**
 * Stream a local file URI to S3 with PUT. Returns true on 2xx.
 */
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
