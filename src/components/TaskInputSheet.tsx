import { displayText } from '@/i18n/displayText';
import i18n from '@/i18n';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { genId } from '@/utils/genId';
import { randomTaskPlaceholder, formatTaskPlaceholder, placeholderNeedsExtraLine } from '@/utils/randomTaskPlaceholder';
import { TaskGoalForm } from '@/components/task/TaskGoalForm';
import { validateTaskGoal } from '@/utils/taskGoal';
import { routeGroceryTask } from '@/lib/groceryTasks';
import { FOLDER_COLOR_PALETTE } from '@/utils/folderColorPalette';
import { useTranslation } from 'react-i18next';
import { TodoItem, Priority, RepeatType, Folder, VoiceRecording, LocationReminder, TaskAttachment } from '@/types/note';
import { TagManagementSheet } from '@/components/TagManagementSheet';

import { useGlobalTags } from '@/hooks/useGlobalTags';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

import { toast } from 'sonner';
import { useHardwareBackButton } from '@/hooks/useHardwareBackButton';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { saveTaskMedia, makeTaskMediaRef, deleteTaskMedia, parseTaskMediaRef } from '@/utils/taskMediaStorage';
import { TasksSettings } from './TasksSettingsSheet';
import { usePriorities } from '@/hooks/usePriorities';
import { useSubscription } from '@/contexts/SubscriptionContext';

// Ref for pending subtasks (sync access during task creation)
let pendingSubtasksRef: { current: TodoItem[] | undefined } = { current: undefined };

import {
  Calendar as CalendarIcon,
  Flag,
  FolderIcon,
  Image as ImageIcon,
  ArrowUp,
  Bell,
  Clock3,
  Plus,
  X,
  Play,
  Pause,
  Timer,
  CalendarCheck,
  Tag,
  CalendarClock,
  Settings2,
  ListTodo,
  FileText,
  MapPin,
  Sparkles,
  Paperclip,
  File,
  Trash2,
  Crown,
  Repeat,
  Target,
} from 'lucide-react';
import { EditActionsSheet, ActionItem, defaultActions } from './EditActionsSheet';
import { WaveformVisualizer } from './WaveformVisualizer';
import { VoiceTrimmer } from './VoiceTrimmer';
import { WaveformProgressBar } from './WaveformProgressBar';

import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from '@/i18n/dateFormat';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TaskDateTimePage, RepeatSettings } from './TaskDateTimePage';
import { parseNaturalLanguageTask, hasNaturalLanguagePatterns } from '@/utils/naturalLanguageParser';
import { supabase } from '@/integrations/supabase/client';
import { SafeComponent } from './ErrorBoundary';
import { ImageTaskExtractorSheet } from './ImageTaskExtractorSheet';
import { canUseAiFeature, recordAiUsage, getLimitReachedMessage } from '@/utils/aiUsageLimits';
import { acquireAiLock, getAiBusyMessage, releaseAllAiLocks } from '@/utils/aiConcurrencyLock';
import { stripHtml } from '@/lib/sanitize';
import { MentionDescriptionEditor } from './richtext/MentionDescriptionEditor';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface TaskSection {
  id: string;
  name: string;
  color: string;
  isCollapsed: boolean;
  order: number;
}

interface TaskInputSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTask: (task: Omit<TodoItem, 'id' | 'completed'>) => void | Promise<void>;
  folders: Folder[];
  selectedFolderId?: string | null;
  onCreateFolder: (name: string, color: string) => void;
  /** AI extractor: resolve or auto-create a folder by name; returns id. */
  onEnsureFolder?: (name: string) => string | null;
  /** AI extractor: resolve or auto-create a section by name; returns id. */
  onEnsureSection?: (name: string, folderId?: string | null, folderlessOnly?: boolean) => string | null;
  sections?: TaskSection[];
  selectedSectionId?: string | null;
  defaultDate?: Date; // New prop for calendar auto-assignment
  preventBackdropClose?: boolean;
  /** When true and the sheet opens, immediately launch the AI image scanner. */
  autoOpenScanner?: boolean;
  quadrantOptions?: { id: string; label: string }[];
  selectedQuadrant?: string;
  onQuadrantChange?: (id: string) => void;
}

export const TaskInputSheet = ({ isOpen, onClose: rawOnClose, onAddTask, folders, selectedFolderId, onCreateFolder, onEnsureFolder, onEnsureSection, sections = [], selectedSectionId, defaultDate, preventBackdropClose = false, autoOpenScanner = false, quadrantOptions, selectedQuadrant, onQuadrantChange }: TaskInputSheetProps) => {
  const [randomPlaceholder, setRandomPlaceholder] = useState(() => randomTaskPlaceholder());
  useEffect(() => {
    if (isOpen) setRandomPlaceholder(previous => randomTaskPlaceholder(previous));
  }, [isOpen]);
  const placeholderHint = formatTaskPlaceholder(randomPlaceholder);
  const placeholderIsLong = placeholderNeedsExtraLine(placeholderHint);
  const { t } = useTranslation();

  // Keep the sheet open across consecutive task adds. After handleSend fires
  // we ignore any onClose() call for a short window — this suppresses
  // spurious closes from focus/blur, keyboard resize, tour milestones or
  // any external re-render side-effect. Genuine user closes (backdrop tap,
  // swipe-down, hardware back, X button) still work outside this window.
  const justAddedAtRef = useRef(0);
  const sendingRef = useRef(false);
  const [isSending, setIsSending] = useState(false);
  const onClose = useCallback(() => {
    if (Date.now() - justAddedAtRef.current < 600) return;
    rawOnClose();
  }, [rawOnClose]);





  // Swipe-down to close
  const swipeStartY = useRef<number | null>(null);
  const swipeCurrentY = useRef<number>(0);

  
  const handleSwipeTouchStart = useCallback((e: React.TouchEvent) => {
    swipeStartY.current = e.touches[0].clientY;
    swipeCurrentY.current = 0;
  }, []);
  
  const handleSwipeTouchMove = useCallback((e: React.TouchEvent) => {
    if (swipeStartY.current === null) return;
    const delta = e.touches[0].clientY - swipeStartY.current;
    if (delta > 0) {
      swipeCurrentY.current = delta;
    }
  }, []);
  
  const handleSwipeTouchEnd = useCallback(() => {
    if (swipeCurrentY.current > 80) {
      onClose();
    }
    swipeStartY.current = null;
    swipeCurrentY.current = 0;
  }, [onClose]);
  
  // Keyboard height detection.
  // On Android native the WebView resizes (adjustResize) when keyboard opens,
  // so the sheet at bottom:0 already sits above the keyboard — don't double-lift.
  const keyboardHeight = useKeyboardHeight();
  const isAndroidNative = typeof document !== 'undefined' && document.body.classList.contains('android-app');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);
  const shouldLiftForKeyboard = keyboardHeight > 0 && !isAndroidNative;
  
  // Load custom priorities
  const { priorities, getPriorityColor, getPriorityName } = usePriorities();
  
  // Hardware back button support - use 'sheet' priority to close sheet before navigation
  useHardwareBackButton({
    onBack: onClose,
    enabled: isOpen,
    priority: 'sheet',
  });

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const closeForTour = () => onClose();
    window.addEventListener('flowist-tour:close-overlays', closeForTour);
    window.addEventListener('flowist-tour:close-task-overlays', closeForTour);
    return () => {
      window.removeEventListener('flowist-tour:close-overlays', closeForTour);
      window.removeEventListener('flowist-tour:close-task-overlays', closeForTour);
    };
  }, [isOpen, onClose]);

  const { requireFeature, isRecurringSubscriber, isPro, isLocalTrial, isAdminBypass, isRevenueCatTrial, requireCapacity } = useSubscription();
  const isPaidTrial = isRevenueCatTrial;
  const isOnTrial = isLocalTrial || isPaidTrial;
  const isPaidPro = isPro && !isOnTrial;
  // Unlimited AI for: paid Pro, admin (BUGTI), and any trial with a card on file
  // (Android/iOS native RevenueCat trial).
  const hasUnlimitedAi = isPaidPro || isAdminBypass || isPaidTrial;
  const [taskText, setTaskText] = useState('');
  const [goal, setGoal] = useState<TodoItem['goal']>();
  const [goalOverridden, setGoalOverridden] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [priority, setPriority] = useState<Priority>('none');
  const [dueDate, setDueDate] = useState<Date | undefined>();
  const [reminderTime, setReminderTime] = useState<Date | undefined>();
  const [repeatType, setRepeatType] = useState<RepeatType>('none');
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [folderId, setFolderId] = useState<string | undefined>();
  const [sectionId, setSectionId] = useState<string | undefined>();
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [showDateTimePage, setShowDateTimePage] = useState(false);
  const [showPriorityMenu, setShowPriorityMenu] = useState(false);
  const [showFolderDialog, setShowFolderDialog] = useState(false);
  const [showSectionPopover, setShowSectionPopover] = useState(false);
  const [repeatSettings, setRepeatSettings] = useState<RepeatSettings | undefined>();
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedColor, setSelectedColor] = useState('#db252d');
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [showTagSheet, setShowTagSheet] = useState(false);
  const [deadline, setDeadline] = useState<Date | undefined>();
  const [deadlineReminderTime, setDeadlineReminderTime] = useState<Date | undefined>();
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>();
  const [dateValidationError, setDateValidationError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const descriptionPreview = useMemo(() => stripHtml(description).replace(/\s+/g, ' ').trim(), [description]);

  const [showDescriptionInput, setShowDescriptionInput] = useState(false);
  const [showLocationInput, setShowLocationInput] = useState(false);
  const [showEditActions, setShowEditActions] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [actionItems, setActionItems] = useState<ActionItem[]>(defaultActions);
  const [tasksSettings, setTasksSettings] = useState<TasksSettings | null>(null);
  const { tags: globalTags, resolveTagIds, invalidateCache: refreshGlobalTags } = useGlobalTags();
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [estimatedHours, setEstimatedHours] = useState<number | undefined>();
  
  // Load saved actions, tags, and task settings from IndexedDB
  useEffect(() => {
    const loadSavedData = async () => {
      const savedActions = await getSetting<ActionItem[] | null>('taskInputActions', null);
      // 'reminder' and 'urgent' actions were removed; strip them from any saved layout
      if (savedActions) setActionItems(savedActions.filter(a => a.id !== 'reminder' && a.id !== 'urgent'));
      const savedTasksSettings = await getSetting<TasksSettings | null>('tasksSettings', null);
      if (savedTasksSettings) setTasksSettings(savedTasksSettings);
    };
    loadSavedData();
    
    // Listen for settings changes
    const handleSettingsChange = (e: CustomEvent<TasksSettings>) => {
      setTasksSettings(e.detail);
    };
    window.addEventListener('tasksSettingsChanged', handleSettingsChange as EventListener);
    return () => window.removeEventListener('tasksSettingsChanged', handleSettingsChange as EventListener);
  }, []);
  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const recordingTimeRef = useRef(0); // Track actual duration
  const [voiceRecording, setVoiceRecording] = useState<VoiceRecording | undefined>();
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [playbackCurrentTime, setPlaybackCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showTrimmer, setShowTrimmer] = useState(false);
  const PLAYBACK_SPEEDS = [0.5, 1, 1.5, 2];
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [audioData, setAudioData] = useState<Float32Array | null>(null);
  const animationFrameRef = useRef<number>();
  
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const focusTaskInput = useCallback(() => {
    const focusNow = () => inputRef.current?.focus({ preventScroll: true });
    focusNow();
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(focusNow);
    window.setTimeout(focusNow, 60);
    window.setTimeout(focusNow, 180);
  }, []);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    focusTaskInput();
  }, [isOpen, focusTaskInput]);

  // The composer grows with the typed text. A long rotating example gets the
  // extra line it needs up front, so the hint sits lower instead of clipping.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 54)}px`;
  }, [taskText, placeholderIsLong, isOpen]);





  // AI vision: scan tasks from a paper / sticky-note image (Pro-gated)
  const [showImageExtractor, setShowImageExtractor] = useState(false);
  const [isOpeningScanner, setIsOpeningScanner] = useState(false);
  const openScannerLockRef = useRef(false);
  const openImageExtractor = async () => {
    // Guard against rapid re-taps while the camera is initialising.
    if (openScannerLockRef.current || showImageExtractor) return;
    openScannerLockRef.current = true;
    setIsOpeningScanner(true);
    try {
      // AI features guard: sign-in only. Subscription/trial state must NEVER
      // block AI — daily-usage cap in aiUsageLimits.ts handles free-tier abuse.
      const { ensureSignedInForAi } = await import('@/utils/aiAccessGuard');
      if (!(await ensureSignedInForAi({ intent: 'scan-tasks' }))) return;
      setShowImageExtractor(true);
    } finally {
      setIsOpeningScanner(false);
      setTimeout(() => { openScannerLockRef.current = false; }, 600);
    }
  };

  const handleExtractedTasksAdd = async (
    tasks: Array<Omit<TodoItem, 'id' | 'completed'>>,
  ) => {
    for (const task of tasks) await onAddTask(await routeGroceryTask(task, sections, onEnsureSection));
    setShowImageExtractor(false);
    onClose();
  };

  // Auto-open the AI image scanner when requested (e.g. resuming after sign-in).
  const autoOpenFiredRef = useRef(false);
  useEffect(() => {
    if (!isOpen) { autoOpenFiredRef.current = false; return; }
    if (!autoOpenScanner || autoOpenFiredRef.current) return;
    autoOpenFiredRef.current = true;
    const id = setTimeout(() => { openImageExtractor(); }, 120);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoOpenScanner]);

  // Hard-reset the child extractor sheet whenever the parent sheet closes.
  // Without this the `showImageExtractor` boolean can survive across
  // open/close cycles — so the next tap on "+" pops the scanner back up on
  // its own, which is exactly the bug the user hit.
  useEffect(() => {
    if (isOpen) return;
    setShowImageExtractor(false);
    setIsOpeningScanner(false);
    openScannerLockRef.current = false;
  }, [isOpen]);

  const folderColors = FOLDER_COLOR_PALETTE;


  // Natural language parsing - real-time preview
  const parsedTask = useMemo(() => {
    if (!taskText.trim()) return null;
    return parseNaturalLanguageTask(taskText);
  }, [taskText]);

  const hasNLPPatterns = useMemo(() => {
    return hasNaturalLanguagePatterns(taskText);
  }, [taskText]);

  const handleSaveActions = async (actions: ActionItem[]) => {
    setActionItems(actions);
    await setSetting('taskInputActions', actions);
    toast.success(t('toasts.actionsUpdated'));
  };

  const isActionEnabled = (id: string) => actionItems.find(a => a.id === id)?.enabled ?? true;
  const getActionOrder = () => actionItems.filter(a => a.enabled).map(a => a.id);

  useEffect(() => {
    if (!isOpen) {
      // Force-release any in-flight AI lock so the app never stays "busy"
      // if the user closed the sheet mid-request.
      releaseAllAiLocks();
      setTaskText('');
      setGoal(undefined);
      setGoalOverridden(false);
      setShowGoalForm(false);
      setPriority('none');
      setDueDate(undefined);
      setReminderTime(undefined);
      setRepeatType('none');
      setRepeatDays([]);
      setFolderId(undefined);
      setSectionId(undefined);
      setImageUrl(undefined);
      setSelectedTagIds([]);
      setShowTagSheet(false);
      setDeadline(undefined);
      setDeadlineReminderTime(undefined);
      setDescription('');
      setLocation('');
      setShowDescriptionInput(false);
      setShowMoreActions(false);
      setAttachments([]);
      setVoiceRecording(undefined);
      setIsRecording(false);
      setRecordingTime(0);
      recordingTimeRef.current = 0;
      setIsPlaying(false);
      setPlaybackProgress(0);
      setPlaybackCurrentTime(0);
      setShowTrimmer(false);
      if (timerRef.current) clearInterval(timerRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    } else {
      // Apply default settings when sheet opens
      if (tasksSettings) {
        // Apply default priority
        if (tasksSettings.defaultPriority && tasksSettings.defaultPriority !== 'none') {
          setPriority(tasksSettings.defaultPriority);
        }
        // Apply default due date
        if (tasksSettings.defaultDueDate && tasksSettings.defaultDueDate !== 'none') {
          const today = new Date();
          if (tasksSettings.defaultDueDate === 'today') {
            setDueDate(today);
          } else if (tasksSettings.defaultDueDate === 'tomorrow') {
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            setDueDate(tomorrow);
          }
        }
      }
      // Override with explicit defaultDate if provided (for calendar)
      if (defaultDate) {
        setDueDate(defaultDate);
      }
    }
  }, [isOpen, defaultDate, tasksSettings]);

  useEffect(() => {
    setSectionId(selectedSectionId ?? undefined);
  }, [isOpen, selectedSectionId]);

  useEffect(() => {
    setFolderId(selectedFolderId ?? undefined);
  }, [isOpen, selectedFolderId]);

  const handleSend = async (e?: React.MouseEvent) => {
    // Prevent event from bubbling up and closing the sheet
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    
    if (sendingRef.current || (!taskText.trim() && !voiceRecording)) return;

    // Use natural language parsing to extract date/time/priority/repeat/location/tags/folder from text
    const parsed = taskText.trim() ? parseNaturalLanguageTask(taskText) : null;
    
    // Use parsed values if available, otherwise use manually set values
    const finalText = parsed?.text || (voiceRecording ? 'Voice Task' : '');
    const finalDueDate = parsed?.dueDate || dueDate;
    const finalDeadline = parsed?.deadline || deadline;
    const finalPriority = parsed?.priority ?? (priority !== 'none' ? priority : undefined);
    const finalRepeatType = repeatType !== 'none' ? repeatType : parsed?.repeatType;
    const finalDescription = description.trim() || parsed?.description;
    const finalEstimatedHours = estimatedHours || parsed?.estimatedHours;
    const finalRepeatDays = repeatType === 'custom' && repeatDays.length > 0 ? repeatDays : parsed?.repeatDays;
    const finalLocation = location.trim() || parsed?.location;
    const finalReminderTime = reminderTime || deadlineReminderTime || parsed?.reminderTime;
    
    // Use selected global tags
    const finalTagIds = [...selectedTagIds];
    
    // Resolve folder name to folder ID
    let finalFolderId = folderId ?? selectedFolderId ?? undefined;
    const parsedFolderName = parsed?.folderName;
    if (parsedFolderName && !folderId) {
      const matchedFolder = folders.find(f => 
        f.name.toLowerCase().includes(parsedFolderName.toLowerCase())
      );
      if (matchedFolder) {
        finalFolderId = matchedFolder.id;
      }
    }

    // Check for pending subtasks from template (use ref to avoid async issues)
    const subtasks = pendingSubtasksRef.current;
    pendingSubtasksRef.current = undefined;

    // ---- Validation: the three dates are independent but must be coherent ----
    // Rule: scheduledDate <= deadline, and dueDate <= deadline (deadline is hard).
    if (finalDeadline) {
      if (scheduledDate && scheduledDate.getTime() > finalDeadline.getTime()) {
        setDateValidationError(t('taskInput.errors.scheduledAfterDeadline', { defaultValue: 'Scheduled date must be on or before the deadline.' }));
        return;
      }
      if (finalDueDate && new Date(finalDueDate).getTime() > finalDeadline.getTime()) {
        setDateValidationError(t('taskInput.errors.dueAfterDeadline', { defaultValue: 'Due date cannot be later than the deadline.' }));
        return;
      }
    }
    setDateValidationError(null);

    const taskDraft: Omit<TodoItem, 'id' | 'completed'> = {
      text: finalText,
      goal: validateTaskGoal(goalOverridden ? goal : parsed?.goal),
      priority: finalPriority,
      dueDate: finalDueDate,
      scheduledDate,
      deadline: finalDeadline,
      reminderTime: finalReminderTime,
      repeatType: finalRepeatType,
      repeatDays: finalRepeatDays,
      advancedRepeat: parsed?.advancedRepeat,
      folderId: finalFolderId,
      sectionId,
      imageUrl,
      tagIds: finalTagIds.length > 0 ? finalTagIds : undefined,
      voiceRecording,
      description: finalDescription || undefined,
      location: finalLocation,
      subtasks: subtasks,
      // Removed: attachments, estimatedHours (Effort Estimation) — no longer saved on tasks.
      assigneeId,
    };

    // Add task first — mark the "just added" window so any incidental
    // onClose() triggered by focus/keyboard/re-render is ignored and the
    // sheet stays open for the user's next task.
    justAddedAtRef.current = Date.now();
    sendingRef.current = true;
    setIsSending(true);
    try {
      const mainTask = await routeGroceryTask(taskDraft, sections, onEnsureSection);
      await onAddTask(mainTask);
    } catch {
      sendingRef.current = false;
      setIsSending(false);
      pendingSubtasksRef.current = subtasks;
      return; // Preserve input so a failed local write can be retried.
    }
    sendingRef.current = false;
    setIsSending(false);

    
    // Reset fields using setTimeout for native batching (prevents jerk/flicker)
    setTimeout(() => {
      setTaskText('');
      setGoal(undefined);
      setGoalOverridden(false);
      setShowGoalForm(false);
      setRandomPlaceholder(previous => randomTaskPlaceholder(previous));
      setPriority(tasksSettings?.defaultPriority || 'none');
      // Preserve calendar-selected date across multiple adds so users can
      // keep adding tasks to the same date without re-picking it each time.
      setDueDate(
        defaultDate
          ? defaultDate
          : tasksSettings?.defaultDueDate === 'today'
            ? new Date()
            : tasksSettings?.defaultDueDate === 'tomorrow'
              ? new Date(Date.now() + 86400000)
              : undefined
      );
      setReminderTime(undefined);
      setRepeatType('none');
      setRepeatDays([]);
      setRepeatSettings(undefined);
      setImageUrl(undefined);
      setSelectedTagIds([]);
      setDeadline(undefined);
      setDeadlineReminderTime(undefined);
      setScheduledDate(undefined);
      setDateValidationError(null);
      setDescription('');
      setLocation('');
      setFolderId(selectedFolderId ?? undefined);
      setSectionId(selectedSectionId ?? undefined);
      setShowDescriptionInput(false);
      setShowMoreActions(false);
      setAttachments([]);
      setEstimatedHours(undefined);
      setVoiceRecording(undefined);
      focusTaskInput();
    }, 0);
  };


  // Voice recording functions
  const formatRecordingTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };



  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      // Set up audio analysis for waveform
      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Start analyzing audio
      const analyzeAudio = () => {
        if (!analyserRef.current) return;
        const dataArray = new Float32Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getFloatTimeDomainData(dataArray);
        setAudioData(new Float32Array(dataArray));
        animationFrameRef.current = requestAnimationFrame(analyzeAudio);
      };
      analyzeAudio();

      mediaRecorder.ondataavailable = (e) => {
        chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        // Stop audio analysis
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        if (audioContextRef.current) {
          audioContextRef.current.close();
          audioContextRef.current = null;
        }
        setAudioData(null);

        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const audioBase64 = reader.result as string;
          // Use ref value for accurate duration (state may be stale in callback)
          const recording: VoiceRecording = {
            id: genId(),
            audioUrl: audioBase64,
            duration: recordingTimeRef.current,
            timestamp: new Date(),
          };
          setVoiceRecording(recording);
          stream.getTracks().forEach(track => track.stop());
          setRecordingTime(0);
          recordingTimeRef.current = 0;
          toast.success(t('toasts.voiceRecordingSaved'));
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorder.start();
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        recordingTimeRef.current += 1;
        setRecordingTime(recordingTimeRef.current);
      }, 1000);

      try {
        await Haptics.impact({ style: ImpactStyle.Heavy });
      } catch {}
    } catch (error) {
      toast.error(t('errors.microphoneFailed'));
      console.error(error);
    }
  };

  const stopRecording = async () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      try {
        await Haptics.impact({ style: ImpactStyle.Heavy });
      } catch {}
    }
  };

  const playVoiceRecording = () => {
    if (!voiceRecording) return;
    
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
      setPlaybackProgress(0);
      setPlaybackCurrentTime(0);
      return;
    }

    const audio = new Audio(voiceRecording.audioUrl);
    audio.playbackRate = playbackSpeed;
    audioRef.current = audio;
    
    audio.ontimeupdate = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setPlaybackProgress((audio.currentTime / audio.duration) * 100);
        setPlaybackCurrentTime(audio.currentTime);
      }
    };
    
    audio.onloadedmetadata = () => {
      // Update duration from actual audio metadata if available
      if (audio.duration && !isNaN(audio.duration) && voiceRecording.duration === 0) {
        setVoiceRecording(prev => prev ? { ...prev, duration: Math.round(audio.duration) } : prev);
      }
    };
    
    audio.onended = () => {
      setIsPlaying(false);
      setPlaybackProgress(0);
      setPlaybackCurrentTime(0);
      audioRef.current = null;
    };
    
    audio.play();
    setIsPlaying(true);
  };

  const cyclePlaybackSpeed = () => {
    const currentIndex = PLAYBACK_SPEEDS.indexOf(playbackSpeed);
    const nextIndex = (currentIndex + 1) % PLAYBACK_SPEEDS.length;
    const newSpeed = PLAYBACK_SPEEDS[nextIndex];
    setPlaybackSpeed(newSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !voiceRecording) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = clickX / rect.width;
    const duration = audioRef.current.duration || voiceRecording.duration;
    if (duration && !isNaN(duration)) {
      audioRef.current.currentTime = percentage * duration;
      setPlaybackProgress(percentage * 100);
      setPlaybackCurrentTime(percentage * duration);
    }
  };

  const removeVoiceRecording = () => {
    setVoiceRecording(undefined);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
  };

  const handleDateTimeSave = (data: {
    selectedDate?: Date;
    selectedTime?: { hour: number; minute: number; period: 'AM' | 'PM' };
    reminder?: string;
    repeatSettings?: RepeatSettings;
  }) => {
    // Combine date with time
    let finalDate: Date | undefined;
    if (data.selectedDate) {
      finalDate = new Date(data.selectedDate);
      if (data.selectedTime) {
        let hour = data.selectedTime.hour;
        // Convert 12-hour to 24-hour format
        if (data.selectedTime.period === 'PM' && hour !== 12) {
          hour += 12;
        } else if (data.selectedTime.period === 'AM' && hour === 12) {
          hour = 0;
        }
        finalDate.setHours(hour, data.selectedTime.minute, 0, 0);
      }
    }
    
    setDueDate(finalDate);
    
    // Set reminder time based on reminder option
    if (data.reminder && data.reminder !== 'none' && finalDate) {
      const reminderDate = new Date(finalDate);
      switch (data.reminder) {
        case 'instant':
          // Reminder at the exact task time
          break;
        case '5min':
          reminderDate.setMinutes(reminderDate.getMinutes() - 5);
          break;
        case '10min':
          reminderDate.setMinutes(reminderDate.getMinutes() - 10);
          break;
        case '15min':
          reminderDate.setMinutes(reminderDate.getMinutes() - 15);
          break;
        case '30min':
          reminderDate.setMinutes(reminderDate.getMinutes() - 30);
          break;
        case '1hour':
          reminderDate.setHours(reminderDate.getHours() - 1);
          break;
        case '2hours':
          reminderDate.setHours(reminderDate.getHours() - 2);
          break;
        case '1day':
          reminderDate.setDate(reminderDate.getDate() - 1);
          break;
      }
      setReminderTime(reminderDate);
    } else {
      setReminderTime(undefined);
    }
    
    // Set repeat settings
    if (data.repeatSettings) {
      setRepeatSettings(data.repeatSettings);
      // Map to legacy repeatType for compatibility
      switch (data.repeatSettings.frequency) {
        case 'daily':
          setRepeatType('daily');
          break;
        case 'weekly':
          setRepeatType('weekly');
          setRepeatDays(data.repeatSettings.weeklyDays || []);
          break;
        case 'monthly':
          setRepeatType('monthly');
          break;
        default:
          setRepeatType('none');
      }
    } else {
      setRepeatSettings(undefined);
      setRepeatType('none');
      setRepeatDays([]);
    }
    
    setShowDateTimePage(false);
    toast.success(t('toasts.dateTimeSaved'));
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;

    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {}
    onCreateFolder(newFolderName.trim(), selectedColor);
    setNewFolderName('');
    setSelectedColor('#db252d');
    setShowFolderDialog(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImageUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // File attachment upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Free plan: capacity gate (1 attachment per calendar day)
    const { getAttachmentsAddedToday, incrementAttachmentsAddedToday } = await import('@/utils/attachmentDailyCounter');
    if (!requireCapacity('attachmentsPerDay', getAttachmentsAddedToday())) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    let added = 0;
    for (const file of Array.from(files)) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = reader.result as string;
        const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        // Save to IndexedDB
        await saveTaskMedia('file', id, dataUrl);

        const attachment: TaskAttachment = {
          id,
          name: file.name,
          type: file.type,
          size: file.size,
          ref: makeTaskMediaRef('file', id),
        };

        setAttachments(prev => [...prev, attachment]);
        added += 1;
        incrementAttachmentsAddedToday(1);
      };
      reader.readAsDataURL(file);
    }

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = async (attachmentId: string) => {
    
    const attachment = attachments.find(a => a.id === attachmentId);
    if (attachment) {
      const parsed = parseTaskMediaRef(attachment.ref);
      if (parsed) {
        await deleteTaskMedia(parsed.kind, parsed.id);
      }
    }
    setAttachments(prev => prev.filter(a => a.id !== attachmentId));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const resolvedSelectedTags = resolveTagIds(selectedTagIds);
  const detectedTaskPreview = parsedTask;
  // Manual picks win; otherwise reflect what the text parser detected ("remind me ...", "deadline ...").
  // (reminder action removed — reminder time is set via the Reminder date action)

  const liveDeadline = deadline || parsedTask?.deadline;
  const liveGoal = goalOverridden ? goal : parsedTask?.goal;
  const liveReminder = reminderTime || parsedTask?.reminderTime || dueDate || parsedTask?.dueDate;
  const livePriority = parsedTask?.priority ?? priority;
  const liveRepeat = repeatSettings?.frequency || (repeatType !== 'none' ? repeatType : parsedTask?.repeatType);
  const formatComposerDate = (date: Date) => {
    const today = new Date();
    const dateLabel = date.toDateString() === today.toDateString() ? t('common.today', 'Today') : format(date, 'MMM d');
    return `${dateLabel} ${format(date, 'h:mm a')}`;
  };

  if (!isOpen) return null;

  return (
    <>
      {showGoalForm && <TaskGoalForm open={showGoalForm} onOpenChange={setShowGoalForm} goal={liveGoal} onSave={value => { setGoal(value); setGoalOverridden(true); }} />}
      <div
        className="fixed inset-0 bg-foreground/20 lg:bg-foreground/40 z-[60] task-sheet-backdrop"
        onClick={preventBackdropClose ? undefined : onClose}
      />

      <div
        className={`fixed left-3 right-3 lg:left-1/2 lg:right-auto lg:w-[min(720px,92vw)] bg-card z-[70] rounded-3xl pointer-events-auto overflow-y-auto task-composer${showMoreActions ? ' task-composer--more-open' : ''}`}
        style={{
          bottom: isDesktop ? 'auto' : (shouldLiftForKeyboard ? `${keyboardHeight + 10}px` : 'max(var(--safe-bottom, 0px), 12px)'),
          top: isDesktop ? '50%' : undefined,
          maxHeight: isDesktop ? '85vh' : (isAndroidNative ? '60vh' : (shouldLiftForKeyboard ? `calc(100vh - ${keyboardHeight + 20}px)` : '80vh')),
          transform: isDesktop ? 'translate(-50%, -50%)' : undefined,
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleSwipeTouchStart}
        onTouchMove={handleSwipeTouchMove}
        onTouchEnd={handleSwipeTouchEnd}
      >
        <div className="task-composer-body">
          {quadrantOptions && onQuadrantChange && (
            <Select value={selectedQuadrant} onValueChange={onQuadrantChange}>
              <SelectTrigger className="mb-3" aria-label={i18n.t("auto.quadrant_acf7e", "Quadrant")}><SelectValue placeholder={i18n.t("auto.chooseQuadrant_5d515", "Choose quadrant")} /></SelectTrigger>
              <SelectContent className="z-[90]">
                {quadrantOptions.map(option => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-start task-composer-title">
            <textarea
              data-tour="task-input-sheet-input"
              ref={inputRef}
              rows={1}
              aria-label={t('tasks.addTask')}
              placeholder={placeholderHint}
              value={taskText}
              onChange={(e) => {
                setTaskText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSend();
                }
              }}
              className="flex-1 min-w-0 resize-none overflow-hidden border-0 bg-transparent p-0 text-[16.5px] leading-6 task-composer-input shadow-none outline-none focus:outline-none focus-visible:ring-0 placeholder:text-muted-foreground/75 placeholder:font-medium"
              autoFocus
            />

          </div>

          {taskText.trim() && (() => {
            const p = parsedTask;
            const items: string[] = [];
            if (p?.reminderTime) items.push(`🔔 ${formatComposerDate(new Date(p.reminderTime))}`);
            else if (p?.dueDate) items.push(`📅 ${formatComposerDate(new Date(p.dueDate))}`);
            if (p?.deadline) items.push(`⏰ ${t('taskInput.deadline', 'Deadline')} ${formatComposerDate(new Date(p.deadline))}`);
            if (p?.priority && p.priority !== 'none') items.push(`🚩 ${p.priority}`);
            if (p?.repeatType && p.repeatType !== 'none') items.push(`🔁 ${p.repeatType}`);
            if (p?.folderName) items.push(`📁 ${p.folderName}`);
            if (p?.location) items.push(`📍 ${p.location}`);
            if (liveGoal) items.push(`🎯 ${liveGoal.period === 'daily' ? 'Daily ' : ''}${liveGoal.target} ${liveGoal.unit ?? 'Count'}`);
            return <div className="task-composer-detected" aria-live="polite">
              {items.length ? items.map(i => <span key={i}>{i}</span>) : <span className="is-none">{t('taskInput.nothingDetected', 'Nothing detected')}</span>}
            </div>;
          })()}

          {/* Action items (Reminder, Deadline, Repeat, Priority, details, tags, folder, …) live inside the + panel below. */}

          <div className="task-composer-footer">
            <Button variant="outline" size="icon" className="task-composer-plus" aria-label={t('taskInput.moreOptions', 'More task options')} aria-expanded={showMoreActions} onClick={() => setShowMoreActions(value => !value)}><Plus /></Button>
            <Button variant="ghost" className="task-composer-send" disabled={isSending || (!taskText.trim() && !voiceRecording)} onMouseDown={e => e.preventDefault()} onClick={handleSend} aria-label={t('common.send', 'Send')}>
              <ArrowUp />
            </Button>
          </div>

          {voiceRecording && !showTrimmer && (
            <div className="px-4 py-3 bg-primary/10 rounded-lg flex items-center gap-3 mb-4 border border-primary/20">
              <button
                onClick={playVoiceRecording}
                className="w-10 h-10 rounded-full bg-primary flex items-center justify-center flex-shrink-0 hover:opacity-90 transition-opacity"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 text-primary-foreground" />
                ) : (
                  <Play className="h-5 w-5 text-primary-foreground ml-0.5" />
                )}
              </button>
              <div className="flex-1 flex flex-col gap-1">
                {/* Waveform progress bar */}
                <WaveformProgressBar
                  audioUrl={voiceRecording.audioUrl}
                  progress={playbackProgress}
                  duration={voiceRecording.duration}
                  isPlaying={isPlaying}
                  onSeek={(percent) => {
                    if (audioRef.current && voiceRecording) {
                      const duration = audioRef.current.duration || voiceRecording.duration;
                      if (duration && !isNaN(duration)) {
                        audioRef.current.currentTime = (percent / 100) * duration;
                        setPlaybackProgress(percent);
                        setPlaybackCurrentTime((percent / 100) * duration);
                      }
                    }
                  }}
                  height={20}
                />
                {/* Time display */}
                <div className="flex items-center justify-between">
                  <p className="text-xs text-primary font-medium">
                    {isPlaying ? formatRecordingTime(Math.round(playbackCurrentTime)) : '0:00'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatRecordingTime(voiceRecording.duration)}
                  </p>
                </div>
              </div>
              <button
                onClick={cyclePlaybackSpeed}
                className="px-2 py-1 text-xs font-semibold rounded-md bg-muted hover:bg-muted/80 transition-colors min-w-[40px]"
              >
                {playbackSpeed}x
              </button>
              <button
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current = null;
                  }
                  setIsPlaying(false);
                  setShowTrimmer(true);
                }}
                className="p-2 hover:bg-muted rounded-full transition-colors"
                title={t('taskInput.trimRecording')}
              >
                <Settings2 className="h-4 w-4 text-muted-foreground" />
              </button>
              <button
                onClick={removeVoiceRecording}
                className="p-2 hover:bg-destructive/10 rounded-full transition-colors"
              >
                <X className="h-4 w-4 text-destructive" />
              </button>
            </div>
          )}
          
          {/* Voice Trimmer */}
          {voiceRecording && showTrimmer && (
            <div className="mb-4">
              <VoiceTrimmer
                audioUrl={voiceRecording.audioUrl}
                duration={voiceRecording.duration}
                onSave={(trimmedUrl, newDuration) => {
                  setVoiceRecording({
                    ...voiceRecording,
                    audioUrl: trimmedUrl,
                    duration: newDuration,
                  });
                  setShowTrimmer(false);
                  toast.success(t('toasts.recordingTrimmed'));
                }}
                onCancel={() => setShowTrimmer(false)}
              />
            </div>
          )}

          {/* Scheduled-date indicator (when you plan to work on it) */}
          {scheduledDate && (
            <div className="px-4 py-2 bg-violet-50 dark:bg-violet-950/20 rounded-lg flex items-center gap-2 mb-4">
              <CalendarIcon className="h-4 w-4 text-violet-500" />
              <span className="text-sm text-violet-700 dark:text-violet-300 font-medium">
                {t('taskInput.scheduledLabel', { defaultValue: 'Scheduled', date: '' })}: {format(scheduledDate, 'MMM d, h:mm a')}
              </span>
              <button
                onClick={() => setScheduledDate(undefined)}
                className="ml-auto"
                aria-label={i18n.t("auto.clearScheduledDate_2bb51", "Clear scheduled date")}
              >
                <X className="h-4 w-4 text-violet-500 hover:text-violet-700" />
              </button>
            </div>
          )}

          {/* Date validation error */}
          {dateValidationError && (
            <div className="px-4 py-2 bg-destructive/10 text-destructive text-sm rounded-lg mb-4" role="alert">
              {dateValidationError}
            </div>
          )}

          {/* Tags display */}
          {resolvedSelectedTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {resolvedSelectedTags.map((tag) => (
                <span 
                  key={tag.id} 
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-full border text-white"
                  style={{ 
                    backgroundColor: `hsl(${tag.color})`,
                    borderColor: `hsl(${tag.color} / 0.4)`,
                  }}
                >
                  {tag.icon && <span>{tag.icon}</span>}
                  <Tag className="h-3 w-3" />
                  {tag.name}
                  <button onClick={() => setSelectedTagIds(selectedTagIds.filter(id => id !== tag.id))}>
                    <X className="h-3 w-3 hover:opacity-70" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Description indicator */}
          {descriptionPreview && (
            <div className="px-4 py-2 bg-cyan-50 dark:bg-cyan-950/20 rounded-lg flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-cyan-500" />
              <span className="text-sm text-cyan-700 dark:text-cyan-300 font-medium truncate flex-1">
                {descriptionPreview.length > 50 ? descriptionPreview.substring(0, 50) + '...' : descriptionPreview}
              </span>
              <button
                onClick={() => {
                  setDescription('');
                }}
                className="ml-auto"
              >
                <X className="h-4 w-4 text-cyan-500 hover:text-cyan-700" />
              </button>
            </div>
          )}

          {/* Urgent indicator removed — urgent action no longer exists */}

          <div className="task-composer-more" hidden={!showMoreActions}>
            <Button variant="outline" className="task-composer-chip" aria-label={i18n.t("auto.goal_9fe00", "Goal")} onClick={() => { setShowMoreActions(false); setShowGoalForm(true); }}>
              <Target /><span>{liveGoal ? `${liveGoal.target} ${liveGoal.unit ?? 'Count'}` : i18n.t("auto.goal_9fe00", "Goal")}</span>
            </Button>
            <div className="relative min-w-0">
              <Button variant="outline" className="task-composer-chip" tabIndex={-1} aria-hidden="true">
                <Bell /><span>{liveReminder ? formatComposerDate(liveReminder) : t('taskInput.reminder', 'Reminder')}</span>
              </Button>
              <input type="datetime-local" aria-label={t('taskInput.reminder', 'Reminder')}
                className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                value={liveReminder ? format(liveReminder, "yyyy-MM-dd'T'HH:mm") : ''}
                onChange={e => { const picked = new Date(e.target.value); if (isNaN(picked.getTime())) return; setDueDate(picked); setReminderTime(picked); }} />
            </div>
            <div className="relative min-w-0">
              <Button variant="outline" className="task-composer-chip" tabIndex={-1} aria-hidden="true">
                <Clock3 /><span>{liveDeadline ? formatComposerDate(liveDeadline) : t('taskInput.noDeadline', 'No deadline')}</span>
              </Button>
              <input type="datetime-local" aria-label={t('taskInput.deadline', 'Deadline')}
                className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                value={liveDeadline ? format(liveDeadline, "yyyy-MM-dd'T'HH:mm") : ''}
                onClick={e => { if (!requireFeature('deadline')) e.preventDefault(); }}
                onChange={e => { const picked = new Date(e.target.value); if (!isNaN(picked.getTime())) setDeadline(picked); }} />
            </div>
            <Button variant="outline" className="task-composer-chip" aria-label={t('editActions.repeat', 'Repeat')} onClick={() => setShowDateTimePage(true)}>
              <Repeat /><span>{liveRepeat ? t(`dateTime.frequency.${liveRepeat}`, liveRepeat) : t('taskInput.never', 'Never')}</span>
            </Button>
            <Popover open={showPriorityMenu} onOpenChange={setShowPriorityMenu}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="task-composer-chip" aria-label={t('taskInput.priority', 'Priority')}>
                  <Flag className={cn(livePriority === 'none' ? 'text-warning fill-warning' : livePriority === 'high' ? 'text-destructive fill-destructive' : livePriority === 'medium' ? 'text-warning fill-warning' : 'text-info fill-info')} />
                  <span>{livePriority === 'none' ? t('common.none', 'None') : displayText(getPriorityName(livePriority))}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="task-composer-flat w-48 p-2 z-[100]" align="end">
                {priorities.map(p => <Button key={p.id} variant="ghost" className="w-full justify-start" onClick={() => { setPriority(p.id); setShowPriorityMenu(false); }}>
                  <Flag style={{ color: p.color }} />{p.name}
                </Button>)}
              </PopoverContent>
            </Popover>
            <Popover open={showDescriptionInput} onOpenChange={setShowDescriptionInput}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="task-composer-chip" aria-label={t('taskInput.addDetails', 'Add details')}>
                  <ListTodo /><span>{t('taskInput.addDetails', 'Add details')}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="task-composer-flat w-72 p-3 z-[100]" align="start">
                <MentionDescriptionEditor value={description} onChange={setDescription} placeholder={t('taskInput.addMoreDetails')} minHeight={96} />
                <Button variant="ghost" className="w-full mt-3" onClick={() => setShowDescriptionInput(false)}>{t('common.done')}</Button>
              </PopoverContent>
            </Popover>
            {/* Render action buttons in the order defined by actionItems */}
            {actionItems.filter(a => a.enabled && !['date', 'deadline', 'repeat', 'priority', 'description'].includes(a.id)).map((action) => {
              if (action.id === 'tags') {
                return (
                  <button
                    key={action.id}
                    onClick={() => setShowTagSheet(true)}
                    className={cn(
                      "relative flex items-center gap-1.5 px-3 py-2 rounded-md border transition-all whitespace-nowrap",
                      selectedTagIds.length > 0 ? "border-teal-500 bg-teal-50 dark:bg-teal-950/30" : "border-border bg-card hover:bg-muted"
                    )}
                  >
                    {selectedTagIds.length > 0 && <span className="absolute -top-1 -right-1 w-2 h-2 bg-teal-500 rounded-full" />}
                    <Tag className={cn("h-4 w-4 flex-shrink-0", selectedTagIds.length > 0 ? "text-teal-500" : "text-muted-foreground")} />
                    <span className={cn("text-sm whitespace-nowrap", selectedTagIds.length > 0 ? "text-teal-600 dark:text-teal-400" : "text-muted-foreground")}>
                      {selectedTagIds.length > 0 ? `${selectedTagIds.length} ${t('taskInput.tags')}` : t('taskInput.tags')}
                    </span>
                  </button>
                );
              }

              if (action.id === 'section') {
                return (
                  <Popover key={action.id} open={showSectionPopover} onOpenChange={setShowSectionPopover}>
                    <PopoverTrigger asChild>
                      <button
                        className={cn(
                          "relative flex items-center gap-1.5 px-3 py-2 rounded-md border transition-all whitespace-nowrap",
                          sectionId ? "border-violet-500 bg-violet-50 dark:bg-violet-950/30" : "border-border bg-card hover:bg-muted"
                        )}
                      >
                        {sectionId && <span className="absolute -top-1 -right-1 w-2 h-2 bg-violet-500 rounded-full" />}
                        <ListTodo className={cn("h-4 w-4 flex-shrink-0", sectionId ? "text-violet-500" : "text-muted-foreground")} />
                        <span className={cn("text-sm whitespace-nowrap", sectionId ? "text-violet-600 dark:text-violet-400" : "text-muted-foreground")}>
                          {sectionId ? sections.find(s => s.id === sectionId)?.name || t('taskInput.section') : t('taskInput.section')}
                        </span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="task-composer-flat w-56 p-2 bg-popover z-[100]" align="start">
                      <div className="space-y-1">
                        {sections.map((section) => (
                          <Button
                            key={section.id}
                            variant={sectionId === section.id ? "secondary" : "ghost"}
                            size="sm"
                            className="w-full justify-start"
                            onClick={() => { setSectionId(section.id); setShowSectionPopover(false); }}
                          >
                            <div className="w-3 h-3 rounded-sm mr-2" style={{ backgroundColor: section.color }} />
                            {section.name}
                          </Button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                );
              }

              if (action.id === 'folder') {
                return (
                  <button
                    key={action.id}
                    className={cn(
                      "relative flex items-center gap-1.5 px-3 py-2 rounded-md border transition-all whitespace-nowrap",
                      folderId ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30" : "border-border bg-card hover:bg-muted"
                    )}
                    onClick={() => setShowFolderDialog(true)}
                  >
                    {folderId && <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-500 rounded-full" />}
                    <FolderIcon className={cn("h-4 w-4 flex-shrink-0", folderId ? "text-amber-500" : "text-muted-foreground")} />
                    <span className={cn("text-sm whitespace-nowrap", folderId ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                      {folderId ? folders.find(f => f.id === folderId)?.name || t('taskInput.folder') : t('taskInput.folder')}
                    </span>
                  </button>
                );
              }



              if (action.id === 'image') {
                return (
                  <button
                    key={action.id}
                    className={cn(
                      "relative flex items-center gap-1.5 px-3 py-2 rounded-md border transition-all whitespace-nowrap",
                      imageUrl ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-border bg-card hover:bg-muted"
                    )}
                    onClick={() => imageInputRef.current?.click()}
                  >
                    {imageUrl && <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full" />}
                    <ImageIcon className={cn("h-4 w-4 flex-shrink-0", imageUrl ? "text-emerald-500" : "text-muted-foreground")} />
                    <span className={cn("text-sm whitespace-nowrap", imageUrl ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
                      {imageUrl ? t('taskInput.imageAdded') : t('taskInput.image')}
                    </span>
                  </button>
                );
              }

              if (action.id === 'attachment') {
                return (
                  <Popover key={action.id}>
                    <PopoverTrigger asChild>
                      <button
                        className={cn(
                          "relative flex items-center gap-1.5 px-3 py-2 rounded-md border transition-all whitespace-nowrap",
                          attachments.length > 0 ? "border-sky-500 bg-sky-50 dark:bg-sky-950/30" : "border-border bg-card hover:bg-muted"
                        )}
                      >
                        {attachments.length > 0 && <span className="absolute -top-1 -right-1 w-2 h-2 bg-sky-500 rounded-full" />}
                        <Paperclip className={cn("h-4 w-4 flex-shrink-0", attachments.length > 0 ? "text-sky-500" : "text-muted-foreground")} />
                        <span className={cn("text-sm whitespace-nowrap", attachments.length > 0 ? "text-sky-600 dark:text-sky-400" : "text-muted-foreground")}>
                          {attachments.length > 0 ? `${attachments.length} ${t('taskInput.filesAdded', 'Files')}` : t('taskInput.attachment', 'Files')}
                        </span>
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="task-composer-flat w-72 p-3 bg-popover z-[100]" align="start">
                      <div className="space-y-3">
                        <p className="text-sm font-medium">{t('taskInput.attachments', 'File Attachments')}</p>
                        
                        {/* List attached files */}
                        {attachments.length > 0 && (
                          <div className="space-y-2 max-h-32 overflow-y-auto">
                            {attachments.map((att) => (
                              <div key={att.id} className="flex items-center gap-2 p-2 rounded-md bg-muted/50">
                                <File className="h-4 w-4 text-sky-500 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium truncate">{att.name}</p>
                                  <p className="text-xs text-muted-foreground">{formatFileSize(att.size)}</p>
                                </div>
                                <button
                                  onClick={() => handleRemoveAttachment(att.id)}
                                  className="p-1 hover:bg-destructive/10 rounded"
                                >
                                  <X className="h-3 w-3 text-destructive" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="w-full" 
                          onClick={() => { if (!requireFeature('file_attachments')) return; fileInputRef.current?.click(); }}
                        >
                          <Paperclip className="h-4 w-4 mr-2" />
                          {t('taskInput.addFiles', 'Add Files')}
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                );
              }

              // 'urgent' action removed

              return null;
            })}




            {/* Edit Actions Button - always last */}
            <button
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-md border border-border bg-card hover:bg-muted transition-all whitespace-nowrap"
              onClick={() => setShowEditActions(true)}
            >
              <Settings2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="text-sm text-muted-foreground whitespace-nowrap">{t('taskInput.editActions')}</span>
            </button>


            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageUpload}
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>
        </div>
      </div>

      <div className="task-composer-aux">
      <Dialog open={showFolderDialog} onOpenChange={setShowFolderDialog}>
        <DialogContent className="task-composer-flat max-w-md" style={{ zIndex: document.body.classList.contains('onboarding-active') ? 400 : 100 }}>
          <DialogHeader>
            <DialogTitle>{t('taskInput.selectOrCreateFolder')}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {folders.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{t('taskInput.selectFolder')}:</p>
                <div className="space-y-1">
                  <Button variant="ghost" className="w-full justify-start" onClick={() => { setFolderId(undefined); setShowFolderDialog(false); }}>
                    <FolderIcon className="h-4 w-4 mr-2" />{t('taskInput.allTasks')}
                  </Button>
                  {folders.map((folder) => (
                    <Button
                      key={folder.id}
                      variant={folderId === folder.id ? "secondary" : "ghost"}
                      className="w-full justify-start"
                      onClick={() => { setFolderId(folder.id); setShowFolderDialog(false); }}
                    >
                      <div className="w-4 h-4 rounded mr-2" style={{ backgroundColor: folder.color }} />
                      {folder.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <Separator />
            <div className="space-y-3">
              <p className="text-sm font-medium">{t('taskInput.createNewFolder')}:</p>
              <Input
                placeholder={t('taskInput.folderName')}
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleCreateFolder(); }}
              />
              <div>
                <p className="text-sm text-muted-foreground mb-2">{t('taskInput.folderColor')}</p>
                <div className="flex gap-2">
                  {folderColors.map((color) => (
                    <button
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      className={cn("w-10 h-10 rounded-full transition-all", selectedColor === color && "ring-2 ring-primary ring-offset-2")}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
              <Button onClick={handleCreateFolder} className="w-full" disabled={!newFolderName.trim()}>
                {t('notesMenu.createFolder')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* TaskDateTimePage - Full page date/time/repeat picker */}
      <TaskDateTimePage
        isOpen={showDateTimePage}
        onClose={() => setShowDateTimePage(false)}
        onSave={handleDateTimeSave}
        initialDate={dueDate}
        initialRepeatSettings={repeatSettings}
        repeatOnly
      />

      {/* Edit Actions Sheet */}
      <EditActionsSheet
        isOpen={showEditActions}
        onClose={() => setShowEditActions(false)}
        actions={actionItems}
        onSave={handleSaveActions}
      />

      {/* Tag Management Sheet (Global Tags) */}
      <TagManagementSheet
        open={showTagSheet}
        onOpenChange={(open) => {
          setShowTagSheet(open);
          if (!open) refreshGlobalTags();
        }}
        selectionMode
        selectedTagIds={selectedTagIds}
        onSelectionChange={setSelectedTagIds}
      />


      {/* AI vision: Scan tasks from a paper / sticky-note image */}
      <SafeComponent fallback={null}>
        <ImageTaskExtractorSheet
          isOpen={showImageExtractor}
          onClose={() => setShowImageExtractor(false)}
          onAddTasks={handleExtractedTasksAdd}
          folders={folders}
          sections={sections}
          currentFolderId={folderId ?? selectedFolderId ?? null}
          currentSectionId={sectionId ?? selectedSectionId ?? null}
          onEnsureFolder={onEnsureFolder}
          onEnsureSection={onEnsureSection}
        />
      </SafeComponent>
      </div>
    </>
  );
};
