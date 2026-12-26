/**
 * Smart Review Prompt Dialog
 * Shows after milestone celebrations at peak happiness moments.
 */

import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useState, useEffect, useCallback } from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { Star, X, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { triggerHaptic } from '@/utils/haptics';
import {
  shouldShowReviewPrompt,
  recordPromptShown,
  recordRated,
  recordRemindLater,
  recordOptOut,
  shouldShowDueReminder,
  openPlayStoreReview,
} from '@/utils/smartReviewPrompt';

export const SmartReviewPrompt = () => {
  useTranslation();
  const [visible, setVisible] = useState(false);
  const [milestone, setMilestone] = useState<number>(0);

  useEffect(() => {
    const handler = async (e: CustomEvent<{ milestone: number }>) => {
      const m = e.detail.milestone;
      const show = await shouldShowReviewPrompt(m);
      if (show) {
        setMilestone(m);
        // Delay so it appears AFTER the milestone celebration closes
        setTimeout(() => {
          setVisible(true);
          recordPromptShown();
        }, 1500);
      }
    };

    // A "Remind me later" reminder that has come due shows shortly after opening the app.
    const dueTimer = setTimeout(async () => {
      if (await shouldShowDueReminder()) {
        setMilestone(0);
        setVisible(true);
        recordPromptShown();
      }
    }, 4000);

    window.addEventListener('reviewPromptCheck', handler as EventListener);
    return () => {
      clearTimeout(dueTimer);
      window.removeEventListener('reviewPromptCheck', handler as EventListener);
    };
  }, []);

  const handleRate = useCallback(async () => {
    triggerHaptic('medium').catch(() => {});
    await recordRated();
    await openPlayStoreReview();
    setVisible(false);
  }, []);

  const handleLater = useCallback(async () => {
    await recordRemindLater();
    setVisible(false);
  }, []);

  const handleNever = useCallback(async () => {
    await recordOptOut();
    setVisible(false);
  }, []);

  if (!visible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm px-6"
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 30 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 30 }}
          transition={{ type: 'spring', stiffness: 200, damping: 20 }}
          className="bg-background rounded-2xl p-6 w-full max-w-sm shadow-2xl relative overflow-hidden"
        >
          {/* Decorative glow */}
          <div className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute -bottom-16 -left-16 w-32 h-32 rounded-full bg-primary/10 blur-3xl" />

          {/* Close */}
          <button
            onClick={handleLater}
            className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>

          {/* Content */}
          <div className="relative z-10 flex flex-col items-center text-center">
            {/* Stars animation */}
            <motion.div
              className="flex gap-1 mb-3"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', delay: 0.1 }}
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.08 }}
                >
                  <Star className="h-7 w-7 fill-primary text-primary" />
                </motion.div>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Heart className="h-5 w-5 text-destructive fill-destructive mx-auto mb-2" />
              <h3 className="text-lg font-bold text-foreground mb-1">
                {i18n.t("auto.lovingFlowist_8bd3a", "Loving Flowist?")}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                {milestone > 0 ? (
                  <>{i18n.t("auto.youJustHitA_3d6de", "You just hit a")} <span className="font-semibold text-foreground">{i18n.t("auto.dayStreak_f3c3d", "{{v0}}-day streak.", { v0: milestone })}</span>{' '}</>
                ) : null}
                {i18n.t("auto.ifYouHaveAMinute_9455a", "If you have a minute, would you share an honest review? Good or critical, your feedback helps other people decide and helps us improve.")}
              </p>
            </motion.div>

            <motion.div
              className="w-full space-y-2.5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
            >
              <Button
                onClick={handleRate}
                className="w-full gap-2"
                size="lg"
              >
                <Star className="h-4 w-4" />
                {i18n.t("auto.writeAReview_d2684", "Write a review")}
              </Button>

              <button
                onClick={handleLater}
                className="w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                {i18n.t("auto.remindMeLater_bebc1", "Remind me later")}
              </button>
              <button
                onClick={handleNever}
                className="w-full py-1 text-xs text-muted-foreground/80 hover:text-foreground transition-colors"
              >
                {i18n.t("auto.donTAskAgain_00c77", "Don't ask again")}
              </button>
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
