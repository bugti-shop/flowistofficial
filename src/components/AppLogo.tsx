import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { memo, type CSSProperties } from 'react';
import { useAccentTheme } from '@/hooks/useAccentTheme';
import { useDarkMode } from '@/hooks/useDarkMode';
import { themeLogoUrl } from '@/utils/themeLogo';

export const useThemedLogo = () => {
  const { accentTheme } = useAccentTheme();
  const { isDarkMode } = useDarkMode();
  return themeLogoUrl(accentTheme, isDarkMode);
};

interface AppLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'header';
  style?: CSSProperties;
}

// Centralized, memoized logo component with proper HTML attribute casing
// Uses native img attributes to avoid React fetchPriority warnings
const AppLogoInner = ({ className, size = 'md', style }: AppLogoProps) => {
  useTranslation();
  const appLogo = useThemedLogo();
  const sizeClass = size === 'header'
    ? 'h-10 w-10 min-h-10 min-w-10 object-contain'
    : size === 'sm' 
    ? 'h-6 w-6 sm:h-7 sm:w-7' 
    : size === 'lg' 
      ? 'h-8 w-8 sm:h-9 sm:w-9'
      : 'h-7 w-7 sm:h-8 sm:w-8';

  return (
    <img
      src={appLogo}
      style={style}
      alt={i18n.t("auto.flowistAppLogo_d9b28", "Flowist app logo")}
      className={className || `${sizeClass} flex-shrink-0`}
      loading="eager"
      decoding="async"
      // Use lowercase to avoid React DOM warning
      // @ts-ignore - React types use fetchPriority but DOM expects fetchpriority
      fetchpriority="high"
    />
  );
};

export const AppLogo = memo(AppLogoInner);
