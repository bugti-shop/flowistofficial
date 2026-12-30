import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { TodoLayout } from './TodoLayout';
import { SafeComponent } from '@/components/ErrorBoundary';
import { FlowPointsCard } from '@/components/flow/FlowPointsCard';
import { useFirstVisitTour } from '@/features/tours/useFeatureTour';

const VirtualJourneyCard = lazy(() => import('@/components/VirtualJourneyCard').then(module => ({ default: module.VirtualJourneyCard })));

/** Progress holds exactly two things: Flow Points and the Virtual Journey. */
const Progress = () => {
  const { t } = useTranslation();
  useFirstVisitTour('/todo/progress');
  useEffect(() => {
    // Mark Progress tab visit for the onboarding checklist auto-check.
    import('@/utils/settingsStorage').then(({ setSetting }) => {
      setSetting('onboarding-visited-progress', true, { skipCloudSync: true }).catch(() => {});
      window.dispatchEvent(new Event('flowistOnboardingSignalChange'));
    });
  }, []);

  return (
    <TodoLayout title={t('nav.progress', 'Progress')}>
      <div className="container mx-auto px-1.5 sm:px-3 py-6 sm:py-8 space-y-5 sm:space-y-7 max-w-4xl">
        <SafeComponent fallback={null}><FlowPointsCard /></SafeComponent>
        <SafeComponent fallback={null}><Suspense fallback={null}><VirtualJourneyCard /></Suspense></SafeComponent>
      </div>
    </TodoLayout>
  );
};

export default Progress;
