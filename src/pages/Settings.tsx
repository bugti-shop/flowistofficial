import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
import { BottomNavigation } from '@/components/BottomNavigation';
import { SectionHeaderRow } from '@/components/SectionHeaderRow';
import {
  ChevronRight,
  Search,
  Settings as SettingsIcon,
  Brush,
  Palette,
  Globe,
  Eye,
  StickyNote,
  ClipboardCheck,
  Calendar as CalendarIcon,
  Compass,
  Accessibility as AccessibilityIcon,
  Lock,
  Bell,
  Cloud,
  HelpCircle,
  Info,
  Star,
} from 'lucide-react';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { useSettingsPageState } from '@/hooks/useSettingsPageState';
import { SettingsDialogs } from '@/components/settings/SettingsDialogs';
import { SettingsSheets } from '@/components/settings/SettingsSheets';
import { FeedbackDialog } from '@/components/FeedbackDialog';
import { HeaderOffsetSheet } from '@/components/settings/HeaderOffsetSheet';
import { AccessibilityZoomSheet } from '@/components/settings/AccessibilityZoomSheet';
import { NotificationPermissionsDialog } from '@/components/settings/NotificationPermissionsDialog';
import { FeatureGuideModal } from '@/components/tours/FeatureGuideModal';
import { triggerTestAlarm } from '@/utils/testAlarm';
import { Capacitor } from '@capacitor/core';
import { openPlayStoreReview } from '@/utils/smartReviewPrompt';

const IS_IOS_APP = Capacitor.getPlatform() === 'ios';
import { AlarmClock } from 'lucide-react';
import TodoSettings from './todo/TodoSettings';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { AccentThemeDialog } from '@/components/settings/AccentThemeDialog';

type IconRow = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  onClick: () => void;
  keywords?: string[];
  dataTour?: string;
};

const Settings = () => {
  useTranslation();
  const state = useSettingsPageState();
  const { t, navigate, isProSub, requireFeature, isBackingUp } = state;
  const { openPaywall } = useSubscription();
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  const [showHeaderOffsetSheet, setShowHeaderOffsetSheet] = useState(false);
  const [showAccessibilityZoomSheet, setShowAccessibilityZoomSheet] = useState(false);
  const [showNotificationPermissions, setShowNotificationPermissions] = useState(false);
  const [showFeatureGuide, setShowFeatureGuide] = useState(false);
  const [query, setQuery] = useState('');
  const [showTodoSettings, setShowTodoSettings] = useState(false);
  const [showAccentTheme, setShowAccentTheme] = useState(false);

  const groups: { rows: IconRow[] }[] = useMemo(() => [
    {
      rows: [
        { label: i18n.t("auto.general_9239e", "General"), icon: SettingsIcon, color: '#8E8E93', onClick: () => setShowHeaderOffsetSheet(true), keywords: ['header', 'offset', 'layout'] },
        { label: i18n.t("auto.appearance_41def", "Appearance"), icon: Brush, color: '#AF52DE', onClick: () => state.setShowThemeDialog(true), keywords: ['theme', 'dark', 'light', 'color', 'colour', 'mode'] },
        { label: i18n.t("auto.theme_a797e", "Theme"), icon: Palette, color: 'hsl(var(--primary))', onClick: () => setShowAccentTheme(true), keywords: ['accent', 'colors', 'colours', 'default', 'brown', 'red'] },
        { label: i18n.t("auto.language_89b86", "Language"), icon: Globe, color: '#007AFF', onClick: () => state.setShowLanguageDialog(true), keywords: ['locale', 'translate', 'region'] },
        { label: i18n.t("auto.noteTypeVisibility_be4b4", "Note Type Visibility"), icon: Eye, color: '#5AC8CE', dataTour: 'settings-note-type-visibility', onClick: () => { if (requireFeature('notes_type_visibility')) state.setShowNoteTypeVisibilitySheet(true); }, keywords: ['notes', 'show', 'hide', 'sticky', 'sketch', 'voice'] },
        { label: i18n.t("auto.notesSettings_cc5a6", "Notes Settings"), icon: StickyNote, color: '#FF9500', onClick: () => { if (requireFeature('notes_settings')) state.setShowNotesSettingsSheet(true); }, keywords: ['editor', 'font'] },
      ],
    },
    {
      rows: [
        { label: i18n.t("auto.taskDefaultsDisplay_17ece", "Task Defaults & Display"), icon: ClipboardCheck, color: '#34C759', onClick: () => state.setShowTasksSettingsSheet(true), keywords: ['todo', 'priority', 'defaults', 'display'] },
        { label: i18n.t("auto.calendar_adab5", "Calendar"), icon: CalendarIcon, color: '#FF3B30', onClick: () => navigate('/calendar'), keywords: ['schedule', 'date', 'events'] },
        { label: i18n.t("auto.customizeNavigation_99178", "Customize Navigation"), icon: Compass, color: '#5856D6', onClick: () => state.setShowCustomizeNavigationSheet(true), keywords: ['bottom', 'tabs', 'nav', 'menu'] },
      ],
    },
    {
      rows: [
        { label: i18n.t("auto.accessibility_d6600", "Accessibility"), icon: AccessibilityIcon, color: '#FF2D92', onClick: () => setShowAccessibilityZoomSheet(true), keywords: ['zoom', 'font size', 'text size'] },
        { label: i18n.t("auto.appLock_155f0", "App Lock"), icon: Lock, color: '#FF3B30', dataTour: 'settings-security', onClick: () => { if (requireFeature('app_lock')) state.setShowAppLockSettingsSheet(true); }, keywords: ['security', 'passcode', 'pin', 'biometric', 'face', 'touch'] },
        { label: IS_IOS_APP ? 'Notifications' : 'Notifications & Alarms', icon: Bell, color: '#FFCC00', onClick: () => setShowNotificationPermissions(true), keywords: ['alerts', 'reminders', 'push', 'permissions', 'alarm'] },
        ...(IS_IOS_APP ? [] : [{ label: i18n.t("auto.testAlarm_6b9df", "Test Alarm"), icon: AlarmClock, color: '#FF3B30', onClick: () => { triggerTestAlarm(); }, keywords: ['alarm', 'preview', 'full screen'] }]),
      ],
    },
    {
      rows: [
        { label: i18n.t("auto.backup_dd969", "Backup"), icon: Cloud, color: '#32ADE6', onClick: () => { if (requireFeature('backup')) state.handleBackupData(); }, keywords: ['export', 'save', 'drive', 'restore', 'cloud'] },
        { label: i18n.t("auto.featureGuide_d453f", "Feature Guide"), icon: HelpCircle, color: '#34C759', onClick: () => setShowFeatureGuide(true), keywords: ['tutorial', 'tour', 'walkthrough', 'guide', 'help'] },
        { label: i18n.t("auto.helpSupport_2746e", "Help & Support"), icon: HelpCircle, color: '#34C759', onClick: () => setShowFeedbackDialog(true), keywords: ['feedback', 'contact', 'faq'] },
        { label: i18n.t("auto.rateFlowist_58c4c", "Rate Flowist"), icon: Star, color: 'hsl(var(--primary))', onClick: () => { void openPlayStoreReview(); }, keywords: ['google', 'play', 'store', 'review', 'rating', 'stars'] },
        { label: i18n.t("auto.about_6b21f", "About"), icon: Info, color: '#48484A', onClick: () => state.setShowTermsDialog(true), keywords: ['version', 'terms', 'legal', 'privacy'] },
      ],
    },
  ], [state, requireFeature, navigate]);

  const q = query.trim().toLowerCase();
  const matches = (r: IconRow) => {
    if (!q) return true;
    if (r.label.toLowerCase().includes(q)) return true;
    return (r.keywords || []).some((k) => k.toLowerCase().includes(q));
  };
  const filteredGroups = q
    ? groups
        .map((g) => ({ rows: g.rows.filter(matches) }))
        .filter((g) => g.rows.length > 0)
    : groups;

  return (
    <div className="min-h-screen min-h-screen-dynamic bg-[#F2F2F7] dark:bg-[#000000] pb-20">
      <div
        className="bg-white dark:bg-[#000000]"
        style={{
          paddingTop: 'var(--safe-top, 0px)',
          paddingLeft: 'var(--safe-left, 0px)',
          paddingRight: 'var(--safe-right, 0px)',
        }}
      >
        <SectionHeaderRow title={i18n.t("auto.settings_c7f73", "Settings")} />

        <div className="px-4 pb-1">
          <div className="flex items-center gap-2 bg-[#f1f4f9] dark:bg-[#1C1C1E] rounded-[10px] px-3 h-9">
            <Search className="h-[18px] w-[18px] text-[#8E8E93]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={i18n.t("auto.searchSettings_9a6f3", "Search settings")}
              className="flex-1 bg-transparent outline-none border-0 text-[17px] placeholder:text-[14px] placeholder:text-[#8E8E93] text-black dark:text-white"
            />
          </div>
        </div>
        <div className="px-4 pt-1.5">
          <div className="w-full h-[1.5px] bg-[#E5E5EA] dark:bg-[#2C2C2E]" />
        </div>
      </div>

      <main className="px-2 pt-4 space-y-6">
        {!isProSub && (
          <button
            onClick={() => openPaywall()}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-[14px] bg-white dark:bg-[#1C1C1E] shadow-sm"
          >
            <span className="text-[15px] font-medium text-[#007AFF]">
              {i18n.t("auto.upgradeToFlowistPro_1bcb9", "Upgrade to Flowist Pro")}
            </span>
            <ChevronRight className="h-[18px] w-[18px] text-[#C7C7CC]" />
          </button>
        )}

        {filteredGroups.length === 0 && (
          <div className="text-center py-10 text-[15px] text-[#8E8E93]">{i18n.t("auto.noSettingsMatch_19f50", "No settings match \"{{v0}}\"", { v0: query })}</div>
        )}
        {filteredGroups.map((group, gi) => (
          <div
            key={gi}
            className="bg-white dark:bg-[#1C1C1E] rounded-[14px] overflow-hidden"
          >
            {group.rows.map((row, ri) => {
              const Icon = row.icon;
              const isLast = ri === group.rows.length - 1;
              return (
                <div key={row.label} className="relative">
                  <button
                    onClick={row.onClick}
                    disabled={row.label === 'Backup' && isBackingUp}
                    data-tour={row.dataTour}
                    className="w-full flex items-center gap-3 pl-3 pr-4 py-[9px] active:bg-black/[0.04] dark:active:bg-white/[0.06] transition-colors disabled:opacity-60"
                  >
                    <span
                      className="flex items-center justify-center rounded-[8px] shrink-0"
                      style={{
                        width: 29,
                        height: 29,
                        background: row.color.startsWith('hsl(') ? row.color : `linear-gradient(180deg, ${row.color} 0%, ${row.color}E6 100%)`,
                        boxShadow: row.color.startsWith('hsl(') ? undefined : `0 1px 2px ${row.color}40, inset 0 1px 0 rgba(255,255,255,0.25)`,
                      }}
                    >
                      <Icon className="h-[16px] w-[16px] text-white drop-shadow-[0_0.5px_0_rgba(0,0,0,0.1)]" />
                    </span>
                    <span className="flex-1 min-w-0 flex items-center">
                      <span className="text-[14px] text-black dark:text-white text-left truncate">
                        {row.label}
                      </span>
                    </span>
                    <ChevronRight className="h-[18px] w-[18px] text-[#C7C7CC] shrink-0" />
                  </button>
                  {!isLast && (
                    <div className="absolute left-[52px] right-0 bottom-0 h-px bg-[#E5E5EA] dark:bg-[#38383A]" />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </main>

      <BottomNavigation />
      <AccentThemeDialog open={showAccentTheme} onOpenChange={setShowAccentTheme} />
      <Dialog open={showTodoSettings} onOpenChange={setShowTodoSettings}>
        <DialogContent className="w-full max-w-lg h-[90dvh] p-0 overflow-y-auto">
          <DialogTitle className="sr-only">{i18n.t("auto.toDoSettings_d431b", "To-do Settings")}</DialogTitle>
          <TodoSettings embedded />
        </DialogContent>
      </Dialog>

      <SettingsDialogs
        showDeleteDialog={state.showDeleteDialog}
        setShowDeleteDialog={state.setShowDeleteDialog}
        confirmDeleteData={state.confirmDeleteData}
        showDeleteAccountDialog={state.showDeleteAccountDialog}
        setShowDeleteAccountDialog={state.setShowDeleteAccountDialog}
        deleteAccountConfirmText={state.deleteAccountConfirmText}
        setDeleteAccountConfirmText={state.setDeleteAccountConfirmText}
        handleDeleteAccount={state.handleDeleteAccount}
        showRestoreDialog={state.showRestoreDialog}
        setShowRestoreDialog={state.setShowRestoreDialog}
        confirmRestoreData={state.confirmRestoreData}
        showTermsDialog={state.showTermsDialog}
        setShowTermsDialog={state.setShowTermsDialog}
        showPrivacyDialog={state.showPrivacyDialog}
        setShowPrivacyDialog={state.setShowPrivacyDialog}
        showHelpDialog={state.showHelpDialog}
        setShowHelpDialog={state.setShowHelpDialog}
        showThemeDialog={state.showThemeDialog}
        setShowThemeDialog={state.setShowThemeDialog}
        currentTheme={state.currentTheme}
        setTheme={state.setTheme}
        isProSub={state.isProSub}
        requireFeature={state.requireFeature}
        onOpenCustomTheme={() => { state.setShowThemeDialog(false); state.setShowCustomThemeSheet(true); }}
        showLanguageDialog={state.showLanguageDialog}
        setShowLanguageDialog={state.setShowLanguageDialog}
        handleLanguageChange={state.handleLanguageChange}
      />

      <SettingsSheets
        showNoteTypeVisibilitySheet={state.showNoteTypeVisibilitySheet}
        setShowNoteTypeVisibilitySheet={state.setShowNoteTypeVisibilitySheet}
        showNotesSettingsSheet={state.showNotesSettingsSheet}
        setShowNotesSettingsSheet={state.setShowNotesSettingsSheet}
        showTasksSettingsSheet={state.showTasksSettingsSheet}
        setShowTasksSettingsSheet={state.setShowTasksSettingsSheet}
        showCustomizeNavigationSheet={state.showCustomizeNavigationSheet}
        setShowCustomizeNavigationSheet={state.setShowCustomizeNavigationSheet}
        showWidgetSettingsSheet={state.showWidgetSettingsSheet}
        setShowWidgetSettingsSheet={state.setShowWidgetSettingsSheet}
        showAppLockSettingsSheet={state.showAppLockSettingsSheet}
        setShowAppLockSettingsSheet={state.setShowAppLockSettingsSheet}
        showAppLockSetup={state.showAppLockSetup}
        setShowAppLockSetup={state.setShowAppLockSetup}
        toolbarOrder={state.toolbarOrder}
        showBackupSuccessDialog={state.showBackupSuccessDialog}
        setShowBackupSuccessDialog={state.setShowBackupSuccessDialog}
        backupFilePath={state.backupFilePath}
        showImportSheet={state.showImportSheet}
        setShowImportSheet={state.setShowImportSheet}
        showCustomThemeSheet={state.showCustomThemeSheet}
        setShowCustomThemeSheet={state.setShowCustomThemeSheet}
        activeCustomThemeId={state.activeCustomThemeId}
        onCustomThemeSelect={state.handleCustomThemeSelect}
      />

      <FeedbackDialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog} />
      <HeaderOffsetSheet isOpen={showHeaderOffsetSheet} onClose={() => setShowHeaderOffsetSheet(false)} />
      <AccessibilityZoomSheet isOpen={showAccessibilityZoomSheet} onClose={() => setShowAccessibilityZoomSheet(false)} />
      <NotificationPermissionsDialog open={showNotificationPermissions} onOpenChange={setShowNotificationPermissions} />
      <FeatureGuideModal isOpen={showFeatureGuide} onClose={() => setShowFeatureGuide(false)} />
    </div>
  );
};

export default Settings;
