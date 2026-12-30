# Flow Points

- lib/flowPoints owns every point, level, goal and streak rule as pure functions over a per-day ledger; useFlowPoints derives that ledger from stored tasks and keeps the highest count seen per day in settings, so all entry points (widgets included) score without their own hooks and deleting a finished task never removes points.
- Goal celebrations use FlowGoalCelebration's own banner because ordinary toasts are suppressed app-wide.
