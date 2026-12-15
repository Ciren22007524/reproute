/** Google Drive 備份傳輸，權杖只交給本次操作。 */
import { MAX_BACKUP_BYTES } from './backup';

const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const MARKER = 'reproute-full-backup';

interface TokenClient {
  requestAccessToken(): void;
}
interface GoogleWindow extends Window {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient(options: {
          client_id: string;
          scope: string;
          callback(response: { access_token?: string; error?: string }): void;
          error_callback(): void;
        }): TokenClient;
      };
    };
  };
}
const googleWindow: GoogleWindow = window;
let loader: Promise<void> | undefined;

/** 預載官方授權指令碼，登入視窗由按鈕點擊直接觸發。 */
export function prepareDriveAuthorization(): Promise<void> {
  if (googleWindow.google) return Promise.resolve();
  loader ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => (googleWindow.google ? resolve() : reject(new Error('GIS unavailable')));
    script.onerror = () => reject(new Error('GIS failed to load'));
    document.head.append(script);
  }).catch((cause: unknown) => {
    loader = undefined;
    throw cause;
  });
  return loader;
}

/** 只要求此 App 建立或獲授權檔案的權限。 */
export function authorizeDrive(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth = googleWindow.google?.accounts.oauth2;
    const rejectAuthorization = () => reject(new Error('Drive authorization failed'));
    if (!oauth) return rejectAuthorization();
    oauth
      .initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (result) => {
          if (result.error || !result.access_token) rejectAuthorization();
          else resolve(result.access_token);
        },
        error_callback: rejectAuthorization,
      })
      .requestAccessToken();
  });
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

/** 新增標記過的 JSON 檔，保留先前的備份版本。 */
export async function uploadDriveBackup(token: string, json: string): Promise<void> {
  const boundary = crypto.randomUUID();
  const date = new Date().toISOString().replaceAll(':', '-');
  const metadata = JSON.stringify({
    name: `reproute-backup-${date}.json`,
    mimeType: 'application/json',
    appProperties: { format: MARKER },
  });
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${boundary}--\r\n`,
  ]);
  if (new TextEncoder().encode(json).byteLength > MAX_BACKUP_BYTES)
    throw new Error('Backup too large');
  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: { ...auth(token), 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  if (!response.ok) throw new Error('Drive upload failed');
}

/** 找出此 App 最新的備份，並限制下載大小。 */
export async function loadLatestDriveBackup(token: string): Promise<string | null> {
  const query = new URLSearchParams({
    q: `trashed = false and appProperties has { key='format' and value='${MARKER}' }`,
    orderBy: 'createdTime desc',
    pageSize: '1',
    fields: 'nextPageToken,files(id,size)',
  });
  let file: { id: string; size?: string } | undefined;
  do {
    const listing = await fetch(`${DRIVE}?${query}`, { headers: auth(token) });
    if (!listing.ok) throw new Error('Drive listing failed');
    const page = (await listing.json()) as {
      files?: Array<{ id: string; size?: string }>;
      nextPageToken?: string;
    };
    file = page.files?.[0];
    if (!page.nextPageToken) break;
    query.set('pageToken', page.nextPageToken);
  } while (!file);
  if (!file) return null;
  if (Number(file.size) > MAX_BACKUP_BYTES) throw new Error('Backup too large');
  const response = await fetch(`${DRIVE}/${encodeURIComponent(file.id)}?alt=media`, {
    headers: auth(token),
  });
  const reader = response.body?.getReader();
  if (!response.ok || !reader) throw new Error('Drive download failed');
  const decoder = new TextDecoder();
  let bytes = 0;
  let json = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return json + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_BACKUP_BYTES) throw new Error('Backup too large');
      json += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}
