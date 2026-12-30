# Flow Points

- lib/flowPoints owns every point, level, goal and streak rule as pure functions over a per-day ledger; useFlowPoints derives that ledger from stored tasks and keeps the highest count seen per day in settings, so all entry points (widgets included) score without their own hooks and deleting a finished task never removes points.
- Goal celebrations use FlowGoalCelebration's own banner because ordinary toasts are suppressed app-wide.
- flowRewards maps one existing accent to each Flow level; persist the highest earned score in account settings and recover historical peaks from the ledger so penalties never revoke colors. Theme selection checks those rewards without granting Pro.
- Habit check-ins, notes, focus sessions and one-time first-use bonuses enter the same ledger through deriveFlowLedger's activity argument; first-use days live in their own never-shrinking setting so deleting the item cannot repay or remove a bonus.
