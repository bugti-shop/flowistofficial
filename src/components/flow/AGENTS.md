# Flow Points

- lib/flowPoints owns every point, level, goal and streak rule as pure functions over a per-day ledger; useFlowPoints derives that ledger from stored tasks and keeps the highest count seen per day in settings, so all entry points (widgets included) score without their own hooks and deleting a finished task never removes points.
- Goal celebrations use FlowGoalCelebration's own banner because ordinary toasts are suppressed app-wide.
- flowRewards gives one self-chosen accent per level reached: the never-shrinking peak score sets how many choices exist and the picked accents live in their own account setting, so penalties never revoke a color and a tap spends a choice only when one is unused. Theme selection checks those picks without granting Pro.
- Habit check-ins, notes, focus sessions and one-time first-use bonuses enter the same ledger through deriveFlowLedger's activity argument; first-use days live in their own never-shrinking setting so deleting the item cannot repay or remove a bonus.
