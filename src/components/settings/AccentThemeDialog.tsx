import { displayText, exampleHint } from '@/i18n/displayText';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { Check, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ACCENT_THEMES, DEFAULT_ACCENT } from '@/utils/accentThemes';
import { useAccentTheme } from '@/hooks/useAccentTheme';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { isAvailableAccent } from '@/utils/freeFeatures';
import { unlockFlowReward, useFlowPoints } from '@/hooks/useFlowPoints';
import { PremiumCrown } from '@/components/PremiumCrown';

export function AccentThemeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  useTranslation();
  const { accentTheme, setAccentTheme } = useAccentTheme();
  const { isPro, requireProFeature } = useSubscription();
  const { rewardAccents, picksLeft, ready } = useFlowPoints();
  const available = (id: string) => isAvailableAccent(id, ready ? rewardAccents : []);
  const canPick = ready && !isPro && picksLeft > 0;
  const choose = async (id: (typeof ACCENT_THEMES)[number][0]) => {
    if (isPro || available(id)) { setAccentTheme(id); return; }
    // A reached level still has its color choice: the tapped color becomes theirs for good.
    if (canPick && await unlockFlowReward(id)) { setAccentTheme(id); return; }
    if (requireProFeature('accent_themes')) setAccentTheme(id);
  };
  const [iconError, setIconError] = useState('');
  useEffect(() => {
    const failed = (event: Event) => setIconError((event as CustomEvent<string>).detail);
    window.addEventListener('launcherIconError', failed);
    return () => window.removeEventListener('launcherIconError', failed);
  }, []);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-xl max-h-[85dvh] flex flex-col gap-4 overflow-hidden"
      onPointerDownOutside={event => { if (document.querySelector('[data-flowist-paywall="open"]')) event.preventDefault(); }}
      onInteractOutside={event => { if (document.querySelector('[data-flowist-paywall="open"]')) event.preventDefault(); }}>
      <DialogHeader className="shrink-0"><DialogTitle>{i18n.t("auto.theme_a797e", "Theme")}</DialogTitle></DialogHeader>
      {canPick && <p className="shrink-0 rounded-lg bg-primary/10 px-3 py-2 text-[13px] font-medium leading-snug text-foreground" data-testid="flow-pick-banner">{i18n.t('flow.pickBanner', 'Tap any color to unlock it forever. Colors you can unlock: {{count}}', { count: picksLeft })}</p>}
      {iconError && <p role="alert" className="text-sm text-destructive">{iconError}</p>}
      <Button variant="outline" className="shrink-0 justify-between" onClick={() => setAccentTheme(DEFAULT_ACCENT)}>
        <span className="flex items-center gap-2"><RotateCcw />{i18n.t("auto.defaultCrimsonRed_aa6ae", "Default · Crimson Red")}</span>
        {accentTheme === DEFAULT_ACCENT && <Check />}
      </Button>
      <div className="overflow-y-auto min-h-0 grid grid-cols-2 sm:grid-cols-3 gap-2 p-1" aria-label={i18n.t("auto.themeColors_4035d", "Theme colors")}>
        {ACCENT_THEMES.map(([id, name]) => <Button key={id} variant="outline"
          aria-label={displayText(name)} aria-pressed={accentTheme === id} onClick={() => { void choose(id); }}
          className={cn('theme-color-card h-auto min-h-28 flex-col gap-3 whitespace-normal p-3 rounded-lg text-center', accentTheme === id && 'border-primary ring-2 ring-primary/20')}>
          <span className={`accent-swatch accent-swatch-${id} relative block h-10 w-10 shrink-0 rounded-full`}>
            {!isPro && !canPick && !available(id) && <PremiumCrown size={14} className="absolute -right-2 -top-1" />}
            {accentTheme === id && <Check className="absolute inset-0 m-auto text-primary-foreground" />}
          </span>
          <span className="text-xs font-medium leading-4 break-words">{displayText(name)}{id === DEFAULT_ACCENT && <span className="block text-muted-foreground text-[11px]">{i18n.t("auto.default_808d7", "Default")}</span>}</span>
          {ready && rewardAccents.includes(id) && <span className="text-[11px] text-primary">{i18n.t('flow.rewardEarned', 'Earned forever')}</span>}
        </Button>)}
      </div>
    </DialogContent>
  </Dialog>;
}