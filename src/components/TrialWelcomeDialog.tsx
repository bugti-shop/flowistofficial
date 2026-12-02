import { Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
export function TrialWelcomeDialog({ open, expiresAt, onClose }: { open: boolean; expiresAt?: string; onClose: () => void }) {
  return <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
    <DialogContent className="z-[100001] max-w-sm rounded-lg" onPointerDownOutside={e => e.preventDefault()}>
      <DialogHeader>
        <Gift className="mb-3 h-9 w-9 text-primary" />
        <DialogTitle>Congratulations! Your 3-day Premium access is unlocked.</DialogTitle>
        <DialogDescription className="pt-3 leading-relaxed">
          Enjoy Flowist Pro free for 3 days. No credit card or account required. You will not be charged automatically.
          {expiresAt && <span className="mt-2 block">Your access ends on {new Date(expiresAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}.</span>}
          <span className="mt-2 block">Afterward, you can continue on the Free plan or choose a paid plan. This trial is available once per installation and account.</span>
        </DialogDescription>
      </DialogHeader>
      <Button onClick={onClose}>Start exploring</Button>
    </DialogContent>
  </Dialog>;
}
