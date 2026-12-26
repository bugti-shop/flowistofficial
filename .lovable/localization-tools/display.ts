import ts from 'typescript';import fs from 'fs';import path from 'path';
function walk(d:string):string[]{return fs.readdirSync(d).flatMap(f=>{const p=path.join(d,f);return fs.statSync(p).isDirectory()?walk(p):[p];});}
const files=walk('src').filter(f=>f.endsWith('.tsx')&&!/\/(test|integrations|i18n)\//.test(f));
for(const f of files){let s=fs.readFileSync(f,'utf8');const old=s;
 s=s.replace(/import\s*\{([^}]+)\}\s*from\s*(['"])date-fns\2;?/g,(m,list)=>{const bits=list.split(',').map((a:string)=>a.trim());if(!bits.includes('format'))return m;const rest=bits.filter((a:string)=>a!=='format');return (rest.length?`import { ${rest.join(', ')} } from 'date-fns';\n`:'')+"import { format } from '@/i18n/dateFormat';";});
 if(s!==old)fs.writeFileSync(f,s);
}
// Selected app-owned dynamic labels, not user-authored names/text.
const replacements:Record<string,[string,string][]>={
 'src/components/settings/AccentThemeDialog.tsx':[['aria-label={name}','aria-label={displayText(name)}'],['>{name}{id','>{displayText(name)}{id']],
 'src/components/settings/SettingsDialogs.tsx':[['{theme.name}','{displayText(theme.name)}']],
 'src/components/task/TaskGoalForm.tsx':[['>{u}</SelectItem>','>{displayText(u)}</SelectItem>'],['{unit === \'Custom Unit\' ? custom : unit})','{unit === \'Custom Unit\' ? custom : displayText(unit)})']],
 'src/components/PremiumPaywall.tsx':[['{value}\n','{displayText(value)}\n'],['{slide.title}','{displayText(slide.title)}'],['{comment.title}','{displayText(comment.title)}'],['{comment.body}','{displayText(comment.body)}'],['{comment.tag}','{displayText(comment.tag)}']],
 'src/components/TaskDetailPage.tsx':[['{getStatusConfig(task.status || \'not_started\').label}','{displayText(getStatusConfig(task.status || \'not_started\').label)}'],['{getPriorityName(task.priority)}','{displayText(getPriorityName(task.priority))}'],['? getPriorityName(task.priority) :','? displayText(getPriorityName(task.priority)) :']],
 'src/components/habits/HabitInputSheet.tsx':[['placeholder={`e.g. ${hint.text}`}','placeholder={exampleHint(hint.text)}'],['liveRepeat.charAt(0).toUpperCase() + liveRepeat.slice(1)','displayText(liveRepeat.charAt(0).toUpperCase() + liveRepeat.slice(1))'],["|| 'Off'","|| displayText('Off')"],[": 'Off'",": displayText('Off')"],["${liveGoal.unit || 'Count'}","${displayText(liveGoal.unit || 'Count')}"]],
 'src/pages/todo/EisenhowerMatrix.tsx':[['{q.title}','{displayText(q.title)}'],['aria-label={q.title}','aria-label={displayText(q.title)}'],['{q.shortTitle}','{displayText(q.shortTitle)}'],['${q.title}','${displayText(q.title)}']],
 'src/components/task/TaskPlanningRows.tsx':[['{repeatLabel}','{displayText(repeatLabel)}']],
};
for(const[f,changes]of Object.entries(replacements)){let s=fs.readFileSync(f,'utf8'),old=s;for(const[a,b]of changes)s=s.split(a).join(b);if(s!==old){if(!/import.*displayText.*from ['"]@\/i18n\/displayText/.test(s))s="import { displayText, exampleHint } from '@/i18n/displayText';\n"+s;fs.writeFileSync(f,s);}}
