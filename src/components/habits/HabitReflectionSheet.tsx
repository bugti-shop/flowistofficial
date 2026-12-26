import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string; // YYYY-MM-DD
  initialNote?: string;
  readOnly?: boolean;
  onSave?: (note: string) => void;
}

/**
 * Daily reflection / note sheet for a single habit's check-in.
 * Persists the note onto the day's HabitCompletionRecord.
 */
export const HabitReflectionSheet = ({
  open,
  onOpenChange,
  date,
  initialNote,
  readOnly,
  onSave,
}: Props) => {
  useTranslation();
  const [text, setText] = useState(initialNote ?? '');
  useEffect(() => { setText(initialNote ?? ''); }, [initialNote, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle>{i18n.t("auto.reflection_62ae6", "Reflection — {{v0}}", { v0: date })}</DialogTitle>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={i18n.t("auto.howDidItGoWhat_253c1", "How did it go? What did you notice?")}
          rows={6}
          readOnly={readOnly}
          className="resize-none"
          autoFocus={!readOnly}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-primary">
            {readOnly ? i18n.t("auto.close_bbfa7", "Close") : i18n.t("auto.cancel_77dfd", "Cancel")}
          </Button>
          {!readOnly && (
            <Button
              onClick={() => {
                onSave?.(text.trim());
                onOpenChange(false);
              }}
            >
              {i18n.t("auto.save_efc00", "Save")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
