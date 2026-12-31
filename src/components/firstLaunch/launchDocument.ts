import { ONBOARDING_TEXT, ONBOARDING_TEMPLATES } from './strings';
import { showAppleSignIn } from '@/lib/platformOffers';

const pattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const htmlText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const scriptText = (text: string) => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\s+/g, ' ');
const fill = (text: string, values: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_match, name) => values[name] ?? '');

/** Rewrites the bundled document's own wording before it runs, so typed and animated text is already translated. */
export function localizeLaunchHtml(html: string, translate: (text: string) => string, locale: string): string {
  let out = html;
  const template = (key: keyof typeof ONBOARDING_TEMPLATES) => { const text = translate(ONBOARDING_TEMPLATES[key]); return text && text !== ONBOARDING_TEMPLATES[key] ? text : null; };
  // The sentence around the app name is replaced whole, before its first word is matched as a button label.
  const allow = template('allow');
  if (allow) out = out.replace(/Allow\s*(<strong[^>]*>)Flowist(<\/strong>)\s*to send you notifications\?/, (_match, open, close) => htmlText(allow).replace('Flowist', `${open}Flowist${close}`));
  for (const text of [...ONBOARDING_TEXT].sort((a, b) => b.length - a.length)) {
    const translated = translate(text);
    if (!translated || translated === text) continue;
    const node = pattern(htmlText(text).replace(/&quot;/g, '"')).replace(/ /g, '\\s+');
    out = out.replace(new RegExp(`>(\\s*)${node}(\\s*)<`, 'g'), (_match, before, after) => `>${before}${htmlText(translated)}${after}<`);
    out = out.replace(new RegExp(`'${pattern(text.replace(/'/g, "\\'"))}'`, 'g'), () => `'${scriptText(translated)}'`);
    if (text.includes("'")) out = out.replace(new RegExp(`"${pattern(text)}"`, 'g'), () => `'${scriptText(translated)}'`);
    out = out.replace(new RegExp(`placeholder="${pattern(htmlText(text))}"`, 'g'), () => `placeholder="${htmlText(translated)}"`);
  }
  const counted = (key: 'flow' | 'welcome' | 'inboxDone' | 'inboxCount', script: string, values: Record<string, string>, node: RegExp, shown: Record<string, string>) => {
    const text = template(key); if (!text) return;
    out = out.split(script).join(fill(scriptText(text), values));
    out = out.replace(node, (_match, before, after) => `>${before}${htmlText(fill(text, shown))}${after}<`);
  };
  counted('flow', '${completedCount} of 3 done', { count: '${completedCount}' }, />(\s*)0 of 3 done(\s*)</, { count: '0' });
  counted('welcome', '${completed} of 4 done', { count: '${completed}' }, />(\s*)0 of 4 done(\s*)</, { count: '0' });
  counted('inboxDone', '${done} of ${count} done', { done: '${done}', count: '${count}' }, /(?!)()()/, {});
  counted('inboxCount', '${count} tasks', { count: '${count}' }, />(\s*)3 tasks(\s*)</, { count: '3' });
  const focusedOn = template('focusedOn');
  if (focusedOn) out = out.replace(/focused on\s*(<span id="doneTask"[^>]*><\/span>)/, (_match, task) => fill(htmlText(focusedOn), { task }));
  const headline = template('headline');
  if (headline) out = out.replace(/Clarity for your notes, tasks &amp;\s*<span[^>]*>focus\.<\/span>/, () => htmlText(headline));
  return out.split("'en-US'").join(`'${locale.replace(/[^A-Za-z-]/g, '')}'`);
}

/** Trusted, bundled design document run in a scripts-only sandbox. No CDN runtime. */
export function buildLaunchDocument(source: string, step: 'welcome' | 'focus', translate: (text: string) => string, canGoBack = true, locale = 'en-US'): string {
  const html = localizeLaunchHtml(source, translate, locale);
  const bridge = `<script>(() => {
    const sendLaunch = (action, detail) => parent.postMessage({type:'flowist-first-launch',action,detail}, '*');

    // Sign-in buttons run the real sign-in in the host app.
    const authButtons=document.querySelectorAll('#screenAuthWelcome footer button');
    ['google','apple','offline'].forEach((action,index) => { authButtons[index].onclick=()=>sendLaunch(action); });
    const google=authButtons[0];
    // The owner asked for a red Google button; Google's own four-color mark stays unchanged on a white disc.
    google.style.cssText='background:#db252d;color:#fff;font-weight:600;border:0';
    google.querySelector('svg').outerHTML='<span aria-hidden="true" style="display:grid;place-items:center;width:28px;height:28px;border-radius:999px;background:#fff;flex-shrink:0"><svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.53-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg></span>';
    authButtons[1].style.cssText='background:#fff;border-color:#18181B';
    ${showAppleSignIn() ? '' : 'authButtons[1].hidden=true; authButtons[1].style.display="none";'}

    // "Skip for now" on every step before notifications jumps straight to the notification screen.
    window.skipToNotifications=()=>openNotifications();
    const addSkip=(row) => {
      if (!row) return;
      const skip=document.createElement('button');
      skip.type='button'; skip.textContent=${JSON.stringify(translate('Skip for now'))};
      skip.setAttribute('onclick','skipToNotifications()');
      skip.style.cssText='height:44px;padding:0 2px;background:none;border:0;color:#6B7280;font-weight:600;font-size:13.5px;white-space:nowrap;cursor:pointer;flex-shrink:0';
      row.appendChild(skip);
    };
    const welcomeBack=document.querySelector('#screenWelcome [aria-label="Back"]');
    if (welcomeBack) {
      const row=document.createElement('div');
      row.style.cssText='display:flex;align-items:center;justify-content:space-between;width:100%;margin-bottom:16px;flex-shrink:0';
      welcomeBack.replaceWith(row); welcomeBack.style.marginBottom='0'; row.appendChild(welcomeBack); addSkip(row);
    }
    ['#screenGoal header','#screenQuickTasks header > div','#topHeader > div'].forEach((selector) => addSkip(document.querySelector(selector)));

    // The system notification prompt opens only after Allow is pressed here.
    let permissionReply=null;
    window.FlowistNative={ requestNotificationPermission: () => new Promise((resolve) => { permissionReply=resolve; sendLaunch('notifications'); }) };
    window.addEventListener('message', (event) => {
      if (event.source!==parent || event.data?.type!=='flowist-first-launch-reply') return;
      if (permissionReply) { permissionReply(event.data.result); permissionReply=null; }
    });

    // Adding a task opens the app's real task sheet in the host; the task it saves is shown here.
    window.openTaskInputSheet=()=>sendLaunch('task-sheet');
    PRIORITY_META.none={ label:'', color:'#9CA3AF', ringBg:'#F3F4F6', badgeBg:'transparent', badgeText:'transparent' };
    window.addEventListener('message', (event) => {
      if (event.source!==parent || event.data?.type!=='flowist-first-launch-task') return;
      quickTaskInput.value=String(event.data.title||'');
      selectedTaskPriority=PRIORITY_META[event.data.priority] ? event.data.priority : 'none';
      submitQuickTask({ preventDefault(){} });
      quickTaskList.firstElementChild?.setAttribute('data-id', String(event.data.id||''));
      selectedTaskPriority='high';
      // The notification screen names the person's own task.
      if (event.data.reminder) document.querySelector('#screenNotifications .thought-bubble p').textContent=String(event.data.reminder);
    });

    // Tasks ticked during onboarding are handed to the real task list.
    window.addEventListener('flowist:onboarding-complete', (event) => {
      const tasks=Array.from(document.querySelectorAll('#quickTaskList button[data-priority]'), (button) => ({
        id: button.getAttribute('data-id'),
        title: button.querySelector('.qt-label').textContent.trim(),
        priority: button.getAttribute('data-priority'),
        completed: button.getAttribute('data-completed')==='true',
      })).reverse();
      sendLaunch('complete', { goal: event.detail.goal, notificationChoice: event.detail.notificationChoice, tasks });
    });

    // Each screen seen, the time spent on it and each button pressed is reported; typed text never is.
    const SCREENS=['screenAuthWelcome','screenWelcome','screenGoal','screenQuickTasks','screenBowl','screenNotifications'];
    let currentScreen=null, screenSince=Date.now();
    const scanScreens=() => {
      const next=SCREENS.find((id) => id!==currentScreen && !document.getElementById(id)?.classList.contains('hidden'));
      if (!next) return;
      const now=Date.now();
      sendLaunch('track', { event:'screen', screen:next, previous:currentScreen, ms:now-screenSince });
      currentScreen=next; screenSince=now;
    };
    const screenWatch=new MutationObserver(scanScreens);
    SCREENS.forEach((id) => { const el=document.getElementById(id); if (el) screenWatch.observe(el, { attributes:true, attributeFilter:['class'] }); });
    document.addEventListener('click', (event) => {
      const el=event.target instanceof Element ? event.target.closest('[onclick]') : null;
      if (!el || el.closest('#screenAuthWelcome footer')) return;
      sendLaunch('track', { event:'click', screen:currentScreen, name:(el.getAttribute('onclick')||'').replace(/\\(event\\)|\\(this[^)]*\\)|\\(\\)/g,'').slice(0,80), ms:Date.now()-screenSince });
    }, true);

    ${step === 'focus' ? `
    window.goBackFromWelcomeToAuth=()=>sendLaunch('back');
    ${canGoBack ? '' : `document.querySelector('#screenWelcome [aria-label="Back"]').style.visibility='hidden';`}
    onboardingStarted=true;
    screenAuthWelcome.classList.add('hidden');
    document.body.style.touchAction='none';
    onboardingShell.classList.remove('hidden','opacity-0');
    onboardingShell.classList.add('opacity-100');
    startWelcomeSequence();
    ` : ''}
    scanScreens();
  })();</script>`;
  const at = html.lastIndexOf('</body>');
  return html.slice(0, at) + bridge + html.slice(at);
}
