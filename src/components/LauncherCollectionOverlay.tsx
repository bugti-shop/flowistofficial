import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { LazyMotion, domAnimation } from 'framer-motion';
import type { Note, Folder } from '@/types/note';
import { clearNotesCache, loadNoteFromDB, loadNotesMetadataFromDB, saveNoteToDBSingle } from '@/utils/noteStorage';
import { getSetting } from '@/utils/settingsStorage';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { useHardwareBackButton } from '@/hooks/useHardwareBackButton';
import { signalCollectionWidgetChange } from '@/utils/widgetBridge';
import { toast } from 'sonner';

const NoteEditor = lazy(() => import('@/components/NoteEditor').then(m => ({ default: m.NoteEditor })));
const HabitNew = lazy(() => import('@/pages/todo/HabitNew'));
const HabitDetail = lazy(() => import('@/pages/todo/HabitDetail'));
const HabitSections = lazy(() => import('@/pages/todo/HabitSections'));

const CloseLauncher = ({ onClose }: { onClose: () => void }) => {
  useEffect(() => { onClose(); }, [onClose]);
  return null;
};
const HabitLauncherRoutes = ({ onClose, itemId, goalQuantity, habitDate }: { onClose: () => void; itemId?: string; goalQuantity?: boolean; habitDate?: string }) => {
  const navigate = useNavigate();
  const [initialized, setInitialized] = useState(false);
  useEffect(() => {
    navigate('/launcher-close', { replace: true });
    const query = goalQuantity ? `?quantity=1&date=${encodeURIComponent(habitDate || '')}` : '';
    navigate(itemId ? `/todo/habits/${encodeURIComponent(itemId)}${query}` : '/todo/habits/new');
    setInitialized(true);
  }, [itemId, goalQuantity, habitDate, navigate]);
  useHardwareBackButton({ onBack: () => navigate(-1), priority: 'navigation' });
  useEffect(() => {
    const changed = (event: Event) => {
      if (event instanceof CustomEvent && event.detail?.fromWidget) return;
      void signalCollectionWidgetChange().catch(() => {});
    };
    window.addEventListener('habitsUpdated', changed);
    return () => window.removeEventListener('habitsUpdated', changed);
  }, []);
  return initialized && <Routes>
    <Route path="/launcher-close" element={<CloseLauncher onClose={onClose} />} />
    <Route path="/todo/habits" element={<CloseLauncher onClose={onClose} />} />
    <Route path="/todo/habits/new" element={<HabitNew />} />
    <Route path="/todo/habits/sections" element={<HabitSections />} />
    <Route path="/todo/habits/:id" element={<HabitDetail />} />
  </Routes>;
};

export const LauncherCollectionOverlay = ({ kind, itemId, folderId, goalQuantity, habitDate, onClose }: {
  kind: 'notes' | 'habits'; itemId?: string; folderId?: string; goalQuantity?: boolean; habitDate?: string; onClose: () => void;
}) => {
  useTranslation();
  const [note, setNote] = useState<Note | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [targetFolder, setTargetFolder] = useState<string>();
  const { isPro, isNewFreeUser, softRequireCreate, softRequireMutate } = useSubscription();
  useHardwareBackButton({ enabled: kind === 'notes', priority: 'navigation', onBack: onClose });
  useEffect(() => {
    if (kind !== 'notes') return;
    let active = true;
    clearNotesCache();
    Promise.all([loadNotesMetadataFromDB(), getSetting<Folder[]>('folders', []),
      itemId ? loadNoteFromDB(itemId) : Promise.resolve(null)]).then(([list, folders, full]) => {
      if (!active) return;
      if (itemId && (!full || full.isHidden || full.isProtected || full.isDeleted)) { onClose(); return; }
      setNotes(list); setNote(full);
      setTargetFolder(folderId || folders.find(f => f.isDefault || f.name.toLowerCase() === 'inbox')?.id);
      setReady(true);
    }).catch(() => { toast.error(i18n.t("auto.couldNotOpenNote_09aff", "Could not open note")); onClose(); });
    return () => { active = false; };
  }, [kind, itemId, folderId, onClose]);
  const saveNote = async (value: Note): Promise<boolean> => {
    // Fresh metadata prevents another WebView's additions from bypassing the same app limits.
    clearNotesCache();
    const current = await loadNotesMetadataFromDB();
    const existing = current.find(n => n.id === value.id);
    if (!isPro && isNewFreeUser) {
      if (!existing && !softRequireCreate('notes', current.filter(n => !n.isDeleted).length)) return false;
      if (existing && !softRequireMutate()) return false;
    }
    if (value.folderId && (!existing || existing.folderId !== value.folderId)
      && current.filter(n => n.id !== value.id && !n.isDeleted && !n.isArchived && n.folderId === value.folderId).length >= 38) {
      toast.error(i18n.t("auto.folderIsFull38Notes_bdbb3", "Folder is full (38 notes max).")); return false;
    }
    try {
      await saveNoteToDBSingle(value);
      void signalCollectionWidgetChange().catch(() => {});
      return true;
    } catch { toast.error(i18n.t("auto.couldNotSaveNote_435bc", "Could not save note")); return false; }
  };
  return <Suspense fallback={null}>
    {kind === 'notes' ? ready && <NoteEditor note={note} isOpen onClose={onClose} onSave={saveNote}
      defaultType="regular" defaultFolderId={targetFolder} allNotes={notes} skipHistory />
      : <div className="fixed inset-0 overflow-y-auto text-foreground">
        <LazyMotion features={domAnimation}>
          <HabitLauncherRoutes onClose={onClose} itemId={itemId} goalQuantity={goalQuantity} habitDate={habitDate} />
        </LazyMotion>
      </div>}
  </Suspense>;
};