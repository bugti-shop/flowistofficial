import json,re,glob,collections
D='.lovable/localization-tools'
def flat(d,p=''):
 o={}
 for k,v in d.items():
  kk=p+'.'+k if p else k
  if isinstance(v,dict):o.update(flat(v,kk))
  elif isinstance(v,str):o[kk]=v
 return o
en=flat(json.load(open('src/i18n/locales/en.json')))
def norm(s):return re.sub(r'[^a-z0-9]+','',s.lower())
ko=flat(json.load(open('src/i18n/locales/ko.json'))); lookup={norm(en[k]):v for k,v in ko.items() if k in en and v!=en[k]}
core=['src/pages/Settings.tsx','src/components/settings/SettingsDialogs.tsx','src/components/settings/AccentThemeDialog.tsx','src/components/NotesSettingsSheet.tsx','src/components/TasksSettingsSheet.tsx','src/components/TaskDetailPage.tsx','src/components/TaskInputSheet.tsx','src/components/TaskOptionsSheet.tsx','src/components/task/TaskPlanningRows.tsx','src/components/task/TaskGoalForm.tsx','src/components/habits/HabitInputSheet.tsx','src/components/habits/HabitWeekGrid.tsx','src/pages/todo/Habits.tsx','src/pages/todo/Progress.tsx','src/components/ProgressDetails.tsx','src/pages/Notebooks.tsx','src/pages/todo/EisenhowerMatrix.tsx','src/components/PremiumPaywall.tsx']
keys=set()
for f in core:
 
 if not __import__('os').path.exists(f):continue
 s=open(f).read();keys.update(re.findall(r'(?:i18n\.)?t\([\'\"]([^\'\"]+)',s))
need={k:en[k] for k in sorted(keys) if k in en and (k not in ko or ko[k]==en[k]) and norm(en[k]) not in lookup}
json.dump(need,open(D+'/core-pending.json','w'),ensure_ascii=False,indent=1)
print('core need',len(need))
for k,v in need.items():print(k,'=',v)
