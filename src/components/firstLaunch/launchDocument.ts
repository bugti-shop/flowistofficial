/** Trusted, bundled design document run in a scripts-only sandbox. No CDN runtime. */
export function buildLaunchDocument(html: string, step: 'welcome' | 'focus', translate: (text: string) => string, canGoBack = true): string {
  const translated = new Map<string, string>();
  const body = html.slice(html.indexOf('<body'), html.lastIndexOf('<script>'));
  for (const match of body.matchAll(/>([^<>]+)</g)) {
    const text = match[1].trim().replace(/\s+/g, ' ').replace(/&amp;/g, '&');
    if (text && /[a-zA-Z]/.test(text) && !/[{};]/.test(text)) translated.set(text, translate(text));
  }
  const translationMap = JSON.stringify(Object.fromEntries(translated)).replace(/</g, '\\u003c');
  const bridge = `<script>(() => {
    const sendLaunch = (action, detail) => parent.postMessage({type:'flowist-first-launch',action,detail}, '*');
    const translations = ${translationMap};
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) { const n=walker.currentNode; if(['SCRIPT','STYLE'].includes(n.parentElement.tagName)) continue; const key=n.textContent.trim().replace(/\\s+/g,' '); if(translations[key] && translations[key]!==key) n.textContent=translations[key]; }

    // Sign-in buttons run the real sign-in in the host app.
    const authButtons=document.querySelectorAll('#screenAuthWelcome footer button');
    ['google','apple','offline'].forEach((action,index) => { authButtons[index].onclick=()=>sendLaunch(action); });
    const google=authButtons[0];
    google.style.cssText='background:#F2F2F2;color:#1F1F1F;font-weight:500';
    google.querySelector('svg').outerHTML='<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.53-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';
    authButtons[1].style.cssText='background:#fff;border-color:#18181B';

    // The system notification prompt opens only after Allow is pressed here.
    let permissionReply=null;
    window.FlowistNative={ requestNotificationPermission: () => new Promise((resolve) => { permissionReply=resolve; sendLaunch('notifications'); }) };
    window.addEventListener('message', (event) => {
      if (event.source!==parent || event.data?.type!=='flowist-first-launch-reply') return;
      if (permissionReply) { permissionReply(event.data.result); permissionReply=null; }
    });

    // The sandbox blocks form submission, so Add and Enter call the handler directly.
    const taskForm=document.getElementById('quickTaskForm');
    const addTask=(event)=>{ event.preventDefault(); submitQuickTask(event); };
    taskForm.querySelector('[type="submit"]').addEventListener('click', addTask);
    taskForm.querySelector('input').addEventListener('keydown', (event)=>{ if(event.key==='Enter') addTask(event); });

    // Tasks typed during onboarding are handed to the real task list.
    window.addEventListener('flowist:onboarding-complete', (event) => {
      const tasks=Array.from(document.querySelectorAll('#quickTaskList button[data-priority]'), (button) => ({
        title: button.querySelector('.qt-label').textContent.trim(),
        priority: button.getAttribute('data-priority'),
        completed: button.getAttribute('data-completed')==='true',
      })).reverse();
      sendLaunch('complete', { goal: event.detail.goal, notificationChoice: event.detail.notificationChoice, tasks });
    });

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
  })();</script>`;
  const at = html.lastIndexOf('</body>');
  return html.slice(0, at) + bridge + html.slice(at);
}
