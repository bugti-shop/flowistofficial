import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Square } from 'lucide-react';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { playRingtone, stopRingtone, RingtoneType } from '@/utils/urgentRingtones';
import { getSetting } from '@/utils/settingsStorage';
import { Button } from '@/components/ui/button';
import { resolveAlarmTaskImage } from '@/utils/alarmTaskImage';
import { squareAlarmImage } from '@/utils/alarmImageCrop';
import alarmSound from '@/assets/flowist_alarm.wav';
import { Capacitor } from '@capacitor/core';

interface UrgentReminder {
  id: string;
  taskName: string;
  triggeredAt: Date;
  reminderTime?: string;
  scheduledAt?: string;
  canCompleteTask?: boolean;
  imageUrl?: string;
}

export const UrgentReminderOverlay = () => {
  useTranslation();
  const [reminder, setReminder] = useState<UrgentReminder | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  useEffect(() => {
    let cancelled = false;
    setImageUrl('');
    if (reminder?.imageUrl) {
      void squareAlarmImage(reminder.imageUrl).then(url => { if (!cancelled) setImageUrl(url); });
    } else if (reminder) {
      void resolveAlarmTaskImage(reminder.id).then(url => { if (!cancelled) setImageUrl(url); }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [reminder]);
  const startY = useRef<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ringRequest = useRef(0);

  const silence = useCallback(() => {
    ringRequest.current += 1;
    stopRingtone();
    if (audio.current) {
      audio.current.pause();
      audio.current.currentTime = 0;
      audio.current = null;
    }
  }, []);

  useEffect(() => {
    const handleUrgentReminder = (e: CustomEvent<UrgentReminder>) => {
      setReminder(e.detail);
      triggerUrgentHaptics();
      silence();
      const request = ringRequest.current;
      void getSetting<RingtoneType>('urgentRingtone', 'alarm').then(tone => {
        if (request !== ringRequest.current) return;
        if (tone !== 'alarm') {
          playRingtone(tone);
          return;
        }
        const ring = new Audio(alarmSound);
        ring.loop = true;
        audio.current = ring;
        void ring.play().catch(() => { /* Browsers may require a user gesture before audio can play. */ });
      });
    };

    window.addEventListener('urgentReminderTriggered', handleUrgentReminder as EventListener);

    // iPhone: show the Flowist alarm card when a task reminder arrives while
    // the app is open, or when the user opens the app from that reminder.
    const iosHandles: Array<{ remove: () => Promise<void> }> = [];
    if (Capacitor.getPlatform() === 'ios') {
      const fromNotification = (n: { title?: string; body?: string; extra?: Record<string, unknown> }) => {
        const extra = n.extra ?? {};
        const type = extra.type as string | undefined;
        if (type !== 'task' && type !== 'extra-reminder') return;
        const taskId = String(extra.taskId ?? '');
        window.dispatchEvent(new CustomEvent('urgentReminderTriggered', {
          detail: {
            id: type === 'task' ? taskId : `extra-${taskId}`,
            taskName: n.body || n.title || 'Reminder',
            triggeredAt: new Date(),
            scheduledAt: (extra.scheduledAt as string) || new Date().toISOString(),
            canCompleteTask: type === 'task',
          },
        }));
      };
      void import('@capacitor/local-notifications').then(({ LocalNotifications }) => {
        void LocalNotifications.addListener('localNotificationReceived', fromNotification).then(h => iosHandles.push(h));
        void LocalNotifications.addListener('localNotificationActionPerformed', a => fromNotification(a.notification)).then(h => iosHandles.push(h));
      });
    }

    return () => {
      window.removeEventListener('urgentReminderTriggered', handleUrgentReminder as EventListener);
      iosHandles.forEach(h => void h.remove());
      silence();
    };
  }, [silence]);

  const triggerUrgentHaptics = async () => {
    try {
      for (let i = 0; i < 3; i++) {
        await Haptics.impact({ style: ImpactStyle.Heavy });
        await new Promise(r => setTimeout(r, 100));
      }
    } catch {}
  };

  const dismiss = useCallback(() => {
    silence();
    Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    setReminder(null);
  }, [silence]);

  if (!reminder) return null;

  const scheduled = reminder.scheduledAt ? new Date(reminder.scheduledAt) : reminder.triggeredAt;
  const alarmDate = !Number.isNaN(scheduled.getTime()) ? scheduled : new Date();
  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(alarmDate);
  const timeLabel = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(alarmDate);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        role="dialog"
        aria-label={i18n.t("auto.alarm_25f8c", "Alarm")}
        onTouchStart={(e) => { startY.current = e.touches[0]?.clientY ?? null; }}
        onTouchEnd={(e) => {
          const endY = e.changedTouches[0]?.clientY;
          if (startY.current !== null && endY !== undefined && startY.current - endY > 80) dismiss();
          startY.current = null;
        }}
        className="alarm-screen fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto"
      >
        <div className="alarm-content flex min-h-0 w-full flex-col items-center text-center">
          <p className="alarm-date alarm-muted shrink-0">{dateLabel}</p>
          <p className="alarm-time alarm-muted shrink-0">{timeLabel}</p>
          <h2 className="alarm-title w-full shrink-0 break-words font-semibold">{reminder.taskName}</h2>
          <div className="alarm-image-frame flex w-full shrink-0 items-center justify-center">
            {imageUrl && <img src={imageUrl} alt={reminder.taskName} className="alarm-image" onError={() => setImageUrl('')} />}
          </div>
          <Button onClick={dismiss} className="alarm-stop h-[60px] shrink-0 rounded-full border-0 text-lg font-semibold shadow-none active:translate-y-0">
            <Square className="fill-current" /> {i18n.t("auto.stop_9e253", "Stop")}
          </Button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
