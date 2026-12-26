import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useResolvedTaskMedia } from '@/hooks/useResolvedTaskMedia';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ResolvedImageDialogProps {
  imageRef: string | null;
  onClose: () => void;
}

export const ResolvedImageDialog = ({ imageRef, onClose }: ResolvedImageDialogProps) => {
  useTranslation();
  const resolved = useResolvedTaskMedia(imageRef);

  return (
    <Dialog open={!!imageRef} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{i18n.t("auto.taskImage_bb583", "Task Image")}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-center">
          {resolved ? (
            <img
              src={resolved}
              alt={i18n.t("auto.taskAttachment_f9b80", "Task attachment")}
              className="max-w-full max-h-[70vh] object-contain rounded-lg"
            />
          ) : (
            <div className="h-48 flex items-center justify-center text-muted-foreground">{i18n.t("auto.loading_b04ba", "Loading...")}</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
