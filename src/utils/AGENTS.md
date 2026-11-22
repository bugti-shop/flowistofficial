# Task visibility

- Calendar task rendering uses calendarTaskList for date-first ordering without excluding other dates or unscheduled tasks; all views mutate individual stored tasks so unrelated records survive concurrent edits.

- taskExecution owns editable offline micro-step suggestions and completion-transition detection; reuse existing subtasks and never turn timer expiry into task completion.
- Task quadrant is stored separately from priority (quadrant falls back to priority); taskPinNotification reconciles ongoing pinned-task notifications from stored tasks on tasksUpdated/resume so completion or deletion anywhere removes them.
- taskAccountability owns deadline badge/early-alert/aging rules; alerts report real remaining time, and sectionBlur anchors independent selection sessions without locking Notes or inventing completions.
