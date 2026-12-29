/** Feature tutorials have been removed. Legacy callers cannot mount any overlay. */
export const __getActiveDriverInstance = () => null;
export const TourManager = {
  activeId: (): string | null => null,
  startTour: async (_tourId: string, _options?: { force?: boolean; auto?: boolean; chain?: boolean; forced?: boolean }) => {},
  queueTour: (_tourId: string) => {},
};
