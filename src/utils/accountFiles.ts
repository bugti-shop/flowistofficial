// Private account file storage for voice recordings, task images and attachments.
// Files keep a local copy for offline use; the account copy lets any device load them.
import { supabase } from '@/integrations/supabase/client';
import { getAccountUserId, isOnline } from '@/utils/accountStore';
import type { TaskMediaKind } from '@/utils/taskMediaStorage';

const BUCKET = 'account-files';
type FileOp = { op: 'up' | 'del'; kind: TaskMediaKind; id: string };

const queueKey = (u: string) => `flowist_acct_files_${u}`;
const doneKey = (u: string) => `flowist_acct_files_done_${u}`;
export const accountFilePath = (u: string, kind: TaskMediaKind, id: string) =>
  `${u}/${kind}/${encodeURIComponent(id)}`;

const readQueue = (u: string): FileOp[] => {
  try { return JSON.parse(localStorage.getItem(queueKey(u)) || '[]'); } catch { return []; }
};
const writeQueue = (u: string, q: FileOp[]) => localStorage.setItem(queueKey(u), JSON.stringify(q));

/** Keep only the latest operation per file so retries never duplicate work. */
export const mergeFileOp = (q: FileOp[], op: FileOp): FileOp[] =>
  [...q.filter((o) => !(o.kind === op.kind && o.id === op.id)), op];

const enqueue = (op: FileOp) => {
  const u = getAccountUserId();
  if (!u) return;
  writeQueue(u, mergeFileOp(readQueue(u), op));
  void flushFileUploads();
};
export const queueFileUpload = (kind: TaskMediaKind, id: string) => enqueue({ op: 'up', kind, id });
export const queueFileDelete = (kind: TaskMediaKind, id: string) => enqueue({ op: 'del', kind, id });

const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();
const blobToDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

let flushing = false;
export const flushFileUploads = async () => {
  const u = getAccountUserId();
  if (!u || flushing || !isOnline()) return;
  flushing = true;
  try {
    const { getLocalTaskMedia } = await import('@/utils/taskMediaStorage');
    for (const op of readQueue(u)) {
      if (getAccountUserId() !== u || !isOnline()) break;
      const path = accountFilePath(u, op.kind, op.id);
      let ok = false;
      if (op.op === 'del') {
        ok = !(await supabase.storage.from(BUCKET).remove([path])).error;
      } else {
        const dataUrl = await getLocalTaskMedia(op.kind, op.id);
        if (!dataUrl) ok = true; // nothing left on this device to save
        else {
          const blob = await dataUrlToBlob(dataUrl);
          ok = !(await supabase.storage.from(BUCKET)
            .upload(path, blob, { upsert: true, contentType: blob.type || undefined })).error;
        }
      }
      if (!ok) break; // keep order; retry on next connection
      writeQueue(u, readQueue(u).filter((o) => !(o.kind === op.kind && o.id === op.id && o.op === op.op)));
    }
  } catch (e) {
    console.warn('[accountFiles] save failed, will retry', e);
  } finally {
    flushing = false;
  }
};

/** Download a file saved to the account (used when this device has no copy yet). */
export const fetchAccountFile = async (kind: TaskMediaKind, id: string): Promise<string | null> => {
  const u = getAccountUserId();
  if (!u || !isOnline()) return null;
  const { data, error } = await supabase.storage.from(BUCKET).download(accountFilePath(u, kind, id));
  if (error || !data) return null;
  return blobToDataUrl(data);
};

const REF_RE = /(?:idb|fs):(image|audio|file):([A-Za-z0-9_\-.]+)/g;
export const findMediaRefs = (text: string): Array<{ kind: TaskMediaKind; id: string }> => {
  const seen = new Map<string, { kind: TaskMediaKind; id: string }>();
  for (const m of text.matchAll(REF_RE)) seen.set(`${m[1]}:${m[2]}`, { kind: m[1] as TaskMediaKind, id: m[2] });
  return [...seen.values()];
};

let moving = false;
/** One-time per account per device: copy files already on this phone into the account. */
export const moveDeviceFilesToAccount = async () => {
  const u = getAccountUserId();
  if (!u || moving || localStorage.getItem(doneKey(u))) return;
  moving = true;
  try {
    const [{ loadTasksFromDB }, { loadNotesFromDB }, { getLocalTaskMedia }] = await Promise.all([
      import('@/utils/taskStorage'), import('@/utils/noteStorage'), import('@/utils/taskMediaStorage'),
    ]);
    const [tasks, notes] = await Promise.all([
      loadTasksFromDB().catch(() => []), loadNotesFromDB().catch(() => []),
    ]);
    let q = readQueue(u);
    for (const ref of findMediaRefs(JSON.stringify([tasks, notes]))) {
      if (await getLocalTaskMedia(ref.kind, ref.id)) q = mergeFileOp(q, { op: 'up', ...ref });
    }
    writeQueue(u, q);
    localStorage.setItem(doneKey(u), new Date().toISOString());
    void flushFileUploads();
  } finally {
    moving = false;
  }
};
