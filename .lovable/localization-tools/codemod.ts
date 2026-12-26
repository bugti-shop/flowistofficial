import ts from 'typescript'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const root=process.cwd(), dir=root+'/.lovable/localization-tools';
const cfg=ts.readConfigFile(root+'/tsconfig.app.json',ts.sys.readFile); const config=ts.parseJsonConfigFileContent(cfg.config,ts.sys,root); const program=ts.createProgram(config.fileNames,config.options); const checker=program.getTypeChecker();
const catalog:Record<string,string>={}, report:string[]=[]; const apply=process.argv.includes('--apply');
const q=(s:string)=>JSON.stringify(s);
const key=(s:string)=>{const slug=s.replace(/\{\{.*?\}\}/g,'').replace(/[^A-Za-z0-9 ]/g,' ').trim().split(/\s+/).slice(0,5).map((x,i)=>i?x.charAt(0).toUpperCase()+x.slice(1).toLowerCase():x.toLowerCase()).join('').slice(0,40)||'text'; const k='auto.'+slug+'_'+crypto.createHash('sha1').update(s).digest('hex').slice(0,5); catalog[k]=s; return k;};
const ok=(s:string)=>/[A-Za-z]{2}/.test(s)&&! /^(Flowist|Flowist Pro|PKR|USD|AM|PM|OK|px|pt|PDF|PNG|JPG|JPEG|CSV|JSON|URL|ID|AI|XP|kg|km|ml|GitHub|Google|Apple|iOS|Android|WhatsApp|LinkedIn|Notion|Evernote|Todoist|TickTick)$/.test(s.trim())&&!/^[a-z0-9_\-./:#@]+$/.test(s.trim())&&!/^https?:/.test(s.trim());
const jsxText=(s:string)=>s.split('\n').map((l,i,a)=>{l=l.replace(/\t/g,' ');if(i)l=l.replace(/^ +/,'');if(i<a.length-1)l=l.replace(/ +$/,'');return l;}).filter(Boolean).join(' ');
const attrs=new Set(['placeholder','title','aria-label','alt','label','description','subtitle','helperText','emptyMessage','emptyText','tooltip','heading','message','confirmText','cancelText','confirmLabel','cancelLabel','hint','caption','actionLabel']);
const fn=(n:ts.Node):n is ts.FunctionLikeDeclaration=>ts.isFunctionDeclaration(n)||ts.isArrowFunction(n)||ts.isFunctionExpression(n);
function name(n:ts.Node){if(ts.isFunctionDeclaration(n)&&n.name)return n.name.text;let p=n.parent;while(p&&(ts.isCallExpression(p)||ts.isParenthesizedExpression(p)))p=p.parent;return p&&ts.isVariableDeclaration(p)?p.name.getText():'';}
let total=0;
for(const file of config.fileNames){if(!file.endsWith('.tsx')||/\/src\/(test|integrations|i18n|generated|components\/ui)\//.test(file)||/\/pages\/(dev\/|FetchArticleTest|AdminOnboarding|PrivacyPolicy|TermsAndConditions|Landing)/.test(file))continue;
 const sf=program.getSourceFile(file)!;const src=sf.text;const edits:{s:number,e:number,text:string}[]=[];const hooks=new Set<ts.FunctionLikeDeclaration>();let uses=false;
 function scope(n:ts.Node){let p:ts.Node|undefined=n.parent;let top:ts.FunctionLikeDeclaration|undefined;while(p){if(fn(p))top=p;p=p.parent;}if(top&&/^[A-Z]|^use[A-Z]/.test(name(top))&&top.body&&ts.isBlock(top.body)&&!top.body.getText().includes('useTranslation('))hooks.add(top);}
 function add(n:ts.Node,s:number,e:number,value:string,kind='expr',opts=''){if(!ok(value))return;const k=key(value);let t=`i18n.t(${q(k)}, ${q(value)}${opts?', { '+opts+' }':''})`;if(kind==='jsx')t='{'+t+'}';edits.push({s,e,text:t});uses=true;scope(n);total++;}
 function literals(e:ts.Expression){if(ts.isStringLiteral(e)||ts.isNoSubstitutionTemplateLiteral(e)){add(e,e.getStart(sf),e.end,e.text);}else if(ts.isConditionalExpression(e)){literals(e.whenTrue);literals(e.whenFalse);}else if(ts.isBinaryExpression(e)&&[ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(e.operatorToken.kind)){literals(e.right);} }
 function hasJsx(n:ts.Node){let f=false;const v=(x:ts.Node)=>{if(ts.isJsxElement(x)||ts.isJsxSelfClosingElement(x)||ts.isJsxFragment(x))f=true;else ts.forEachChild(x,v);};v(n);return f;}
 function stringish(e:ts.Expression){if(hasJsx(e))return false;const ty=checker.getTypeAtLocation(e);const pp=ty.isUnion()?ty.types:[ty];return pp.every(t=>(t.flags&(ts.TypeFlags.StringLike|ts.TypeFlags.NumberLike))!==0);}
 function visit(n:ts.Node){
  if(ts.isJsxElement(n)||ts.isJsxFragment(n)){const tag=ts.isJsxElement(n)?n.openingElement.tagName.getText():'';if(/^(script|style|pre|code|kbd|Trans)$/.test(tag))return;
   const kk=n.children.filter(k=>!(ts.isJsxText(k)&&!k.text.trim())&&!(ts.isJsxExpression(k)&&!k.expression));
   if(kk.length>1&&kk.some(k=>ts.isJsxText(k)&&ok(k.text))&&kk.some(k=>ts.isJsxExpression(k))&&kk.every(k=>ts.isJsxText(k)||(ts.isJsxExpression(k)&&k.expression&&stringish(k.expression)&&!ts.isStringLiteral(k.expression)&&!ts.isConditionalExpression(k.expression)&&!(ts.isCallExpression(k.expression)&&/\bt$/.test(k.expression.expression.getText()))))&&!kk.some(k=>ts.isJsxText(k)&&/&[a-z#0-9]+;/.test(k.text))){let val='',opts:string[]=[];let i=0;for(const k of kk){if(ts.isJsxText(k))val+=jsxText(k.text);else {const e=(k as ts.JsxExpression).expression!;const nm='v'+i++;val+='{{'+nm+'}}';opts.push(nm+': '+e.getText(sf));}}add(n,kk[0].pos,kk[kk.length-1].end,val.trim(),'jsx',opts.join(', '));if(ts.isJsxElement(n))visit(n.openingElement);return;}
  }
  if(ts.isJsxText(n)){if(ok(n.text)&&!/&[a-z#0-9]+;/.test(n.text)){const m=n.text.match(/^(\s*)([\s\S]*?)(\s*)$/)!;add(n,n.pos+m[1].length,n.end-m[3].length,jsxText(m[2]),'jsx');}return;}
  if(ts.isJsxAttribute(n)){if(attrs.has(n.name.getText())&&n.initializer){if(ts.isStringLiteral(n.initializer)){add(n,n.initializer.getStart(sf),n.initializer.end,n.initializer.text,'jsx');return;}if(ts.isJsxExpression(n.initializer)&&n.initializer.expression)literals(n.initializer.expression);} }
  if(ts.isJsxExpression(n)&&n.expression&&(ts.isJsxElement(n.parent)||ts.isJsxFragment(n.parent)))literals(n.expression);
  if(ts.isPropertyAssignment(n)&&['label','shortTitle','subtitle','free','pro'].includes(n.name.getText(sf).replace(/[\'"]/g,''))&&(ts.isStringLiteral(n.initializer)||ts.isNoSubstitutionTemplateLiteral(n.initializer))){
    let top=n.parent; while(top.parent&&!ts.isVariableDeclaration(top))top=top.parent;
    if(!ts.isVariableDeclaration(top)||!/DEFAULT_.*NAV|NAV_ITEMS/.test(top.name.getText(sf))){
      const v=n.initializer.text;if(ok(v)){
        let inFn=false,p:ts.Node|undefined=n.parent;while(p){if(fn(p))inFn=true;p=p.parent;}
        if(!inFn){const k=key(v);edits.push({s:n.getStart(sf),e:n.end,text:`get ${n.name.getText(sf)}() { return i18n.t(${q(k)}, ${q(v)}); }`});uses=true;total++;}
        else add(n.initializer,n.initializer.getStart(sf),n.initializer.end,v);
      }
    }
  }
  if(ts.isJsxExpression(n)&&n.expression&&ts.isTemplateExpression(n.expression)&&ts.isJsxAttribute(n.parent)&&attrs.has(n.parent.name.getText(sf))){const ex=n.expression;let value=ex.head.text;let opts:string[]=[];let i=0;for(const sp of ex.templateSpans){const nm='v'+i++;value+='{{'+nm+'}}'+sp.literal.text;opts.push(nm+': '+sp.expression.getText(sf));}if(ok(value))add(n,ex.getStart(sf),ex.end,value,'expr',opts.join(', '));}
  if(ts.isCallExpression(n)&&/^toast(\.(success|error|info|warning|message|loading))?$/.test(n.expression.getText(sf))){for(const a of n.arguments)if(ts.isStringLiteral(a)||ts.isNoSubstitutionTemplateLiteral(a)||ts.isConditionalExpression(a))literals(a);}
  ts.forEachChild(n,visit);
 }
 visit(sf);if(!uses)continue;
 for(const f of hooks){const b=f.body as ts.Block;edits.push({s:b.getStart(sf)+1,e:b.getStart(sf)+1,text:'\n  useTranslation();'});}
 edits.sort((a,b)=>a.s-b.s||b.e-a.e);let end=-1;const kept=edits.filter(e=>{if(e.s<end)return false;end=Math.max(end,e.e);return true;});let out=src;for(const e of kept.sort((a,b)=>b.s-a.s))out=out.slice(0,e.s)+e.text+out.slice(e.e);
 let imports='';if(!/import\s+i18n\b/.test(src))imports+="import i18n from '@/i18n';\n";
 if(hooks.size&&!/import\s*\{[^}]*\buseTranslation\b[^}]*\}\s*from\s*['"]react-i18next['"]/.test(src))imports+="import { useTranslation } from 'react-i18next';\n";
 const idx=out.search(/^import /m);out=out.slice(0,Math.max(0,idx))+imports+out.slice(Math.max(0,idx));if(apply)fs.writeFileSync(file,out);report.push(path.relative(root,file)+': '+kept.length);
}
fs.writeFileSync(dir+'/catalog.json',JSON.stringify(catalog,null,1));fs.writeFileSync(dir+'/report.txt',report.join('\n'));console.log(total,'edits',report.length,'files',Object.keys(catalog).length,'strings');
