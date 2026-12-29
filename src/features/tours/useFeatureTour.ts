/** Feature tutorials are removed. Keep inert API for legacy page callers. */
export const useTourBootstrap = () => {};
export const useFirstVisitTour = (_route: string, _tourId?: string) => {};
export const triggerEmptyStateTour = (_tourId: string) => {};
export const useFeatureTour = () => ({ seen: {}, hasSeen: (_id: string) => true, start: async (_id: string) => {}, queue: (_id: string) => {}, reset: async (_id: string) => {}, markSeen: async (_id: string) => {} });
export const notifyOnboardingMilestone = (_milestone: string) => {};
