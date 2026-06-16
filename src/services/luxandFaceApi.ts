/* eslint-disable no-var */
declare var global: Record<string, any>;
declare function atob(data: string): string;
declare class TextEncoder {
  encode(input?: string): Uint8Array;
}
/* eslint-enable no-var */

import RNFS from 'react-native-fs';

const LUXAND_PERSON_ENDPOINT = 'https://api.luxand.cloud/v2/person';
const LUXAND_API_TOKEN = '8deef6eef16c44b6b900448ff74272d4';

export type RegisterPersonParams = {
  name: string;
  photoPath: string;
  collectionName: string;
};

export type VerifyPersonParams = {
  personUuid: string;
  photoPath: string;
};

export type LuxandRegisterPersonResult = {
  ok: boolean;
  status: number;
  statusText: string;
  body: unknown;
};

export type LuxandVerifyPersonResult = {
  ok: boolean;
  status: number;
  statusText: string;
  body: unknown;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const toPlainPath = (path: string): string =>
  path.replace(/^file:\/+/i, '/').replace(/^file:/i, '');

const isDebuggerAttached = (): boolean => {
  return (
    typeof global.__REMOTEDEV__ !== 'undefined' ||
    typeof global.__fbBatchedBridge !== 'undefined' ||
    // React Native DevTools (Bridgeless / new arch)
    (global as any).__reactDevTools !== undefined ||
    // Hermes debugger flag
    (global as any).HermesInternal?.isHermes?.() === true &&
    (global as any).__BUNDLE_START_TIME__ !== undefined &&
    typeof (global as any).__DEBUGGER_HOST__ !== 'undefined'
  );
};

/** Read a file and return a Uint8Array of its bytes */
const readFileBytes = async (plainPath: string): Promise<Uint8Array> => {
  const base64 = await RNFS.readFile(plainPath, 'base64');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

/** Build a raw multipart/form-data body as Uint8Array */
const buildMultipartBody = (
  fields: Record<string, string>,
  file: { fieldName: string; filename: string; bytes: Uint8Array },
): { body: Uint8Array; boundary: string } => {
  const boundary = `----LuxandBoundary${Date.now()}${Math.random().toString(36).slice(2)}`;
  const CRLF = '\r\n';
  const encoder = new TextEncoder();

  const parts: Uint8Array[] = [];

  // Text fields
  for (const [key, value] of Object.entries(fields)) {
    parts.push(
      encoder.encode(
        `--${boundary}${CRLF}` +
        `Content-Disposition: form-data; name="${key}"${CRLF}` +
        `${CRLF}` +
        `${value}${CRLF}`,
      ),
    );
  }

  // File field
  parts.push(
    encoder.encode(
      `--${boundary}${CRLF}` +
      `Content-Disposition: form-data; name="${file.fieldName}"; filename="${file.filename}"${CRLF}` +
      `Content-Type: image/jpeg${CRLF}` +
      `${CRLF}`,
    ),
  );
  parts.push(file.bytes);
  parts.push(encoder.encode(`${CRLF}--${boundary}--${CRLF}`));

  // Merge all parts
  const totalLength = parts.reduce((sum, p) => sum + p.length, 0);
  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }

  return { body, boundary };
};

/** Parse response text to JSON safely */
const parseBody = (text: string): unknown => {
  try {
    return text.trim() ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
};

// ── Core upload via RNFS (no debugger) ───────────────────────────────────────

const uploadViaNativeRNFS = async (
  url: string,
  headers: Record<string, string>,
  fields: Record<string, string>,
  file: { fieldName: string; filename: string; plainPath: string },
): Promise<{ statusCode: number; body: string }> => {
  const { promise } = RNFS.uploadFiles({
    toUrl: url,
    method: 'POST',
    headers,
    fields,
    files: [
      {
        name: file.fieldName,
        filename: file.filename,
        filepath: file.plainPath,
        filetype: 'image/jpeg',
      },
    ],
    begin: res => console.log('[LuxandAPI] RNFS upload started, jobId:', res.jobId),
    progress: res => {
      const pct =
        res.totalBytesExpectedToSend > 0
          ? Math.round((res.totalBytesSent / res.totalBytesExpectedToSend) * 100)
          : 0;
      console.log(`[LuxandAPI] Uploading ${pct}% (${res.totalBytesSent}/${res.totalBytesExpectedToSend})`);
    },
  });

  const result = await promise;
  return { statusCode: result.statusCode, body: result.body ?? '' };
};

// ── Core upload via manual multipart fetch (with debugger) ───────────────────

const uploadViaManualFetch = async (
  url: string,
  headers: Record<string, string>,
  fields: Record<string, string>,
  file: { fieldName: string; filename: string; plainPath: string },
): Promise<{ statusCode: number; body: string }> => {
  const fileBytes = await readFileBytes(file.plainPath);
  const { body, boundary } = buildMultipartBody(fields, {
    fieldName: file.fieldName,
    filename: file.filename,
    bytes: fileBytes,
  });

  console.log(`[LuxandAPI] Manual multipart fetch, size: ${body.length} bytes`);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body: body.buffer as ArrayBuffer,
  });

  const text = await response.text();
  return { statusCode: response.status, body: text };
};

// ── Smart upload — tries RNFS first, falls back to manual fetch ──────────────

const smartUpload = async (
  url: string,
  headers: Record<string, string>,
  fields: Record<string, string>,
  file: { fieldName: string; filename: string; plainPath: string },
): Promise<{ statusCode: number; body: string }> => {
  // Always use manual fetch when debugger is attached — RNFS misreads URLs
  if (isDebuggerAttached()) {
    console.log('[LuxandAPI] Debugger detected → using manual multipart fetch');
    return uploadViaManualFetch(url, headers, fields, file);
  }

  // No debugger — try native RNFS first (faster, more reliable on device)
  try {
    console.log('[LuxandAPI] No debugger → using native RNFS upload');
    return await uploadViaNativeRNFS(url, headers, fields, file);
  } catch (err: any) {
    const msg = String(err?.message ?? err);
    console.warn('[LuxandAPI] RNFS failed, falling back to manual fetch. Reason:', msg);
    return uploadViaManualFetch(url, headers, fields, file);
  }
};

// ── Public API ────────────────────────────────────────────────────────────────

export const luxandFaceApi = {
  async registerPerson({
    name,
    photoPath,
    collectionName,
  }: RegisterPersonParams): Promise<LuxandRegisterPersonResult> {
    const plainPath = toPlainPath(photoPath);

    console.log('[LuxandAPI] ── registerPerson ──────────────────────');
    console.log('[LuxandAPI] name       :', name);
    console.log('[LuxandAPI] collection :', collectionName);
    console.log('[LuxandAPI] plainPath  :', plainPath);
    console.log('[LuxandAPI] debugger   :', isDebuggerAttached());

    // Validate file
    const exists = await RNFS.exists(plainPath);
    if (!exists) throw new Error(`Face photo not found: ${plainPath}`);
    const stat = await RNFS.stat(plainPath);
    if (stat.size === 0) throw new Error('Face photo is empty (0 bytes).');
    console.log('[LuxandAPI] file size  :', stat.size, 'bytes');

    const { statusCode, body: rawBody } = await smartUpload(
      LUXAND_PERSON_ENDPOINT,
      { token: LUXAND_API_TOKEN },
      { name, store: '1', collections: collectionName },
      { fieldName: 'photos', filename: 'face.jpg', plainPath },
    );

    console.log('[LuxandAPI] HTTP status:', statusCode);
    console.log('[LuxandAPI] Raw body   :', rawBody);

    const parsedBody = parseBody(rawBody);
    console.log('[LuxandAPI] Parsed    :', JSON.stringify(parsedBody, null, 2));

    return {
      ok: statusCode >= 200 && statusCode < 300,
      status: statusCode,
      statusText: String(statusCode),
      body: parsedBody,
    };
  },

  async verifyPerson({
    personUuid,
    photoPath,
  }: VerifyPersonParams): Promise<LuxandVerifyPersonResult> {
    const plainPath = toPlainPath(photoPath);
    const verifyUrl = `https://api.luxand.cloud/photo/verify/${personUuid}`;

    console.log('[LuxandAPI] ── verifyPerson ────────────────────────');
    console.log('[LuxandAPI] personUuid :', personUuid);
    console.log('[LuxandAPI] verifyUrl  :', verifyUrl);
    console.log('[LuxandAPI] plainPath  :', plainPath);
    console.log('[LuxandAPI] debugger   :', isDebuggerAttached());

    // Validate file
    const exists = await RNFS.exists(plainPath);
    if (!exists) throw new Error(`Face photo not found: ${plainPath}`);
    const stat = await RNFS.stat(plainPath);
    if (stat.size === 0) throw new Error('Face photo is empty (0 bytes).');
    console.log('[LuxandAPI] file size  :', stat.size, 'bytes');

    const { statusCode, body: rawBody } = await smartUpload(
      verifyUrl,
      { token: LUXAND_API_TOKEN },
      {},
      { fieldName: 'photo', filename: 'face.jpg', plainPath },
    );

    console.log('[LuxandAPI] HTTP status:', statusCode);
    console.log('[LuxandAPI] Raw body   :', rawBody);

    const parsedBody = parseBody(rawBody);
    console.log('[LuxandAPI] Parsed    :', JSON.stringify(parsedBody, null, 2));

    return {
      ok: statusCode >= 200 && statusCode < 300,
      status: statusCode,
      statusText: String(statusCode),
      body: parsedBody,
    };
  },
};