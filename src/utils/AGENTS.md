# Task visibility

- Calendar task rendering uses calendarTaskList for date-first ordering without excluding other dates or unscheduled tasks; all views mutate individual stored tasks so unrelated records survive concurrent edits.

- taskExecution owns editable offline micro-step suggestions and completion-transition detection; reuse existing subtasks and never turn timer expiry into task completion.