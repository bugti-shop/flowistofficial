import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Check, CloudOff, Loader2, RotateCw } from 'lucide-react';
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  getSaveStatus, subscribeSaveStatus, retrySaving, moveDeviceDataToAccount,
  useAccountDataOnly, type SaveStatus, type LocalDataSummary,
} from '@/utils/accountStore';

const LABELS: Record<Exclude<SaveStatus, 'idle'>, string> = {
  saving: 'Saving…',
  saved: 'Saved',
  offline: 'Offline',
  error: "Couldn't save",
};

/** Small floating indicator: Saved / Saving… / Offline / Couldn't save — Retry. */
export const AccountSaveIndicator = () => {
  useTranslation();
  const [status, setStatus] = useState<SaveStatus>(getSaveStatus());
  useEffect(() => subscribeSaveStatus(setStatus), []);
  if (status === 'idle') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 z-[60] -translate-x-1/2"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 6px)' }}
    >
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-border bg-background/95 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur">
        {status === 'saving' && <Loader2 className="h-3 w-3 animate-spin" />}
        {status === 'saved' && <Check className="h-3 w-3 text-primary" />}
        {status === 'offline' && <CloudOff className="h-3 w-3" />}
        {status === 'error' && <RotateCw className="h-3 w-3 text-destructive" />}
        <span className={status === 'error' ? 'text-destructive' : undefined}>{LABELS[status]}</span>
        {status === 'error' && (
          <button type="button" onClick={retrySaving} className="ml-1 font-semibold text-primary underline-offset-2 hover:underline">
            {i18n.t("auto.retry_0df49", "— Retry")}
          </button>
        )}
        {status === 'offline' && <span className="hidden sm:inline">{i18n.t("auto.changesWillSaveWhenYou_f50c3", "— changes will save when you're back online")}</span>}
      </div>
    </div>
  );
};

/** One-time choice shown when an account signs in on a device that already has data. */
export const AccountMoveDialog = () => {
  useTranslation();
  const [summary, setSummary] = useState<LocalDataSummary | null>(null);
  const [busy, setBusy] = useState<null | 'move' | 'skip'>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onNeeded = (e: Event) => setSummary((e as CustomEvent<LocalDataSummary>).detail);
    const onDone = () => setSummary(null);
    window.addEventListener('accountMoveNeeded', onNeeded);
    window.addEventListener('accountMoveDecided', onDone);
    return () => {
      window.removeEventListener('accountMoveNeeded', onNeeded);
      window.removeEventListener('accountMoveDecided', onDone);
    };
  }, []);

  if (!summary) return null;

  const parts = [
    summary.notes ? `${summary.notes} note${summary.notes === 1 ? '' : 's'}` : null,
    summary.tasks ? `${summary.tasks} task${summary.tasks === 1 ? '' : 's'}` : null,
    summary.habits ? `${summary.habits} habit${summary.habits === 1 ? '' : 's'}` : null,
  ].filter(Boolean).join(', ');

  const run = async (kind: 'move' | 'skip') => {
    setBusy(kind);
    setFailed(false);
    try {
      if (kind === 'move') await moveDeviceDataToAccount((done, total) => setProgress({ done, total }));
      else await useAccountDataOnly();
    } catch (e) {
      console.warn('[account] move failed', e);
      setFailed(true);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{i18n.t("auto.moveThisDeviceSData_7ec45", "Move this device's data to your account?")}</AlertDialogTitle>
          <AlertDialogDescription>{i18n.t("auto.thisDeviceHasMoveIt_b44cf", "This device has {{v0}}. Move it into your account once and it will open on every phone, laptop and browser you sign in to. Items your account already has won't be copied twice. Choosing account data only removes these items from this device.", { v0: parts })}</AlertDialogDescription>
        </AlertDialogHeader>
        {progress && (
          <p className="text-sm text-muted-foreground">{i18n.t("auto.movingOf_2981a", "Moving {{v0}} of {{v1}}…", { v0: progress.done, v1: progress.total })}</p>
        )}
        {failed && (
          <p className="text-sm text-destructive">{i18n.t("auto.couldnTMoveYourData_70438", "Couldn't move your data. Check your connection and try again.")}</p>
        )}
        <AlertDialogFooter className="gap-2">
          <Button variant="ghost" disabled={!!busy} onClick={() => run('skip')}>
            {busy === 'skip' ? i18n.t("auto.opening_b1b85", "Opening…") : i18n.t("auto.useAccountDataOnly_55762", "Use account data only")}
          </Button>
          <Button disabled={!!busy} onClick={() => run('move')}>
            {busy === 'move' ? i18n.t("auto.moving_09701", "Moving…") : i18n.t("auto.moveToMyAccount_a2af8", "Move to my account")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
