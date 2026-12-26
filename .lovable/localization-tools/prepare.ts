import ts from 'typescript';import fs from 'fs';import path from 'path';import crypto from 'crypto';
const dir=process.cwd()+'/.lovable/localization-tools';let cat:Record<string,string>=JSON.parse(fs.readFileSync(dir+'/catalog.json','utf8'));
const key=(s:string)=>{const k='auto.text_'+crypto.createHash('sha1').update(s).digest('hex').slice(0,10);cat[k]=s;return k;};
function walk(dir:string):string[]{return fs.readdirSync(dir).flatMap(f=>{const p=path.join(dir,f);return fs.statSync(p).isDirectory()?walk(p):[p];});}
const files=walk('src').filter(f=>/\.tsx?$/.test(f)&&! /\/(test|integrations|generated|i18n)\//.test(f));
for(const f of files){const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true,f.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 function v(n:ts.Node){if(ts.isCallExpression(n)&&/^(t|i18n.t)$/.test(n.expression.getText(sf))){const [k,d]=n.arguments;if(k&&ts.isStringLiteral(k)){if(d&&ts.isStringLiteral(d))cat[k.text]=d.text;else if(d&&ts.isObjectLiteralExpression(d)){const p=d.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(sf)==='defaultValue');if(p&&ts.isPropertyAssignment(p)&&ts.isStringLiteral(p.initializer))cat[k.text]=p.initializer.text;}}}ts.forEachChild(n,v);}v(sf);
}
// Display-only catalog: constant labels remain canonical in storage/parsing.
for(const f of files){if(!f.endsWith('tsx')||/\/pages\/(Landing|PrivacyPolicy|TermsAndConditions|FetchArticleTest|AdminOnboarding|dev)/.test(f)||/\/components\/ui/.test(f))continue;const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function v(n:ts.Node){if(ts.isPropertyAssignment(n)&&['label','title','shortTitle','subtitle','description','body','tag','name'].includes(n.name.getText(sf))&&(ts.isStringLiteral(n.initializer)||ts.isNoSubstitutionTemplateLiteral(n.initializer))){const s=n.initializer.text;if(/[A-Za-z]/.test(s)&&/^[A-Z@]|\s/.test(s)&&!s.includes('http'))key(s);}ts.forEachChild(n,v);}v(sf);
}
// Preserve original hints/semantics; translate only when displayed.
for(const f of ['src/utils/randomTaskPlaceholder.ts','src/utils/habitExamples.ts','src/utils/shortGoalExamples.ts','src/utils/goalUnits.ts','src/utils/accentThemes.ts']){const s=fs.readFileSync(f,'utf8');const sf=ts.createSourceFile(f,s,ts.ScriptTarget.Latest,true);function v(n:ts.Node){if(ts.isStringLiteral(n)&&/[A-Za-z]/.test(n.text)&&(/^[A-Z]/.test(n.text)||/\s/.test(n.text))&&!/\b(import|export|px|hsl)\b|[#{}]/.test(n.text)&&n.text.length>2)key(n.text);ts.forEachChild(n,v);}v(sf);}
const extras=['e.g. {{example}}','Do Now','Urgent & Important','Not Urgent & Important','Urgent & Unimportant','Not Urgent & Unimportant','All Tasks','Notebooks','Habits','Matrix','Countdown','None','Never','No goal','Daily','Weekly','Monthly','Yearly','Every {{count}} days','Custom','Default','Light','Dark','System','Automatic','Aim for {{quantity}} {{period}}','a day','a week','Every day','{{count}} days a week'];for(const s of extras)key(s);
function flat(d:any,p=''):Record<string,string>{let o:Record<string,string>={};for(const [k,v]of Object.entries(d)){const kk=p?p+'.'+k:k;if(v&&typeof v==='object'&&!Array.isArray(v))Object.assign(o,flat(v,kk));else if(typeof v==='string')o[kk]=v;}return o;}
function put(d:any,k:string,v:string){const p=k.split('.');let x=d;for(const a of p.slice(0,-1))x=x[a]??={};x[p[p.length-1]]=v;}
const enPath='src/i18n/locales/en.json';const enObj=JSON.parse(fs.readFileSync(enPath,'utf8'));const en=flat(enObj);for(const[k,v]of Object.entries(cat))if(!en[k]){en[k]=v;put(enObj,k,v);}fs.writeFileSync(enPath,JSON.stringify(enObj,null,2)+'\n');
const display:Record<string,string>={};for(const[k,v]of Object.entries(en))if(!display[v])display[v]=k;for(const[k,v]of Object.entries(cat))if(!display[v])display[v]=k;
// Common aliases for navigation used by dynamically constructed keys.
for(const [k,s]of Object.entries({'nav.notebooks':'Notebooks','nav.habits':'Habits','nav.matrix':'Matrix','nav.countdown':'Countdown'})){if(!en[k]){en[k]=s;put(enObj,k,s);}}
fs.writeFileSync(enPath,JSON.stringify(enObj,null,2)+'\n');fs.writeFileSync('src/i18n/displayKeys.json',JSON.stringify(display,null,2)+'\n');
for(const lng of ['es','pt','id','ja','ko','de','fr']){const p=`src/i18n/locales/${lng}.json`;const obj=JSON.parse(fs.readFileSync(p,'utf8'));const loc=flat(obj);const translated:Record<string,string>={};for(const[k,v]of Object.entries(loc))if(en[k]&&v!==en[k])translated[en[k]]=v;
 const pending:Record<string,string>={};for(const[k,v]of Object.entries(en)){if(loc[k]&&loc[k]!==v)continue;if(translated[v]){put(obj,k,translated[v]);continue;}if(!/[A-Za-z]/.test(v)||/^(Flowist|Pro|Premium|iPhone|iPad|Android|Windows|Georgia|Google Drive|Google|Apple|PDF|PNG|JPEG|CSV|JSON|URL|ID|AI|XP|PKR|USD|OK|AM|PM)$/.test(v)){if(!loc[k])put(obj,k,v);continue;}if(!loc[k]||cat[k]||v.length>5)pending[k]=v;}
 fs.writeFileSync(p,JSON.stringify(obj,null,2)+'\n');fs.writeFileSync(dir+`/pending-${lng}.json`,JSON.stringify(pending,null,1));console.log(lng,Object.keys(pending).length,Object.values(pending).join('').length,'chars');}
fs.writeFileSync(dir+'/allCatalog.json',JSON.stringify(cat,null,1));
