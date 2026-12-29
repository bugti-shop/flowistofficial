/** Trusted, bundled design documents run in a scripts-only sandbox. No CDN runtime. */
export function buildLaunchDocument(html: string, css: string, step: 'welcome' | 'focus', translate: (text: string) => string): string {
  let document = html
    .replace(/<script src="https:\/\/cdn.tailwindcss.com"><\/script>/g, '')
    .replace(/<script>\s*tailwind.config[\s\S]*?<\/script>/g, '')
;
  const translated = new Map<string, string>();
  for (const match of document.matchAll(/>([^<>]+)</g)) {
    const text = match[1].trim().replace(/\s+/g, ' ').replace(/&amp;/g, '&');
    if (text && /[a-zA-Z]/.test(text) && !/[{};]/.test(text)) translated.set(text, translate(text));
  }
  const translationMap = JSON.stringify(Object.fromEntries(translated)).replace(/</g, '\\u003c');
  const bridge = `<script>
    const sendLaunch = (action) => parent.postMessage({type:'flowist-first-launch',action}, '*');
    const translations = ${translationMap};
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) { const n=walker.currentNode; if(['SCRIPT','STYLE'].includes(n.parentElement.tagName)) continue; const key=n.textContent.trim().replace(/\\s+/g,' '); if(translations[key]) n.textContent=translations[key]; }
    ${step === 'welcome' ? `
    document.querySelectorAll('footer button').forEach((button,index) => {
      const actions=['google','apple','offline','terms','privacy'];
      button.onclick=()=>sendLaunch(actions[index]);
    });
    const progress=document.getElementById('flowProgressText');
    const countTemplate=${JSON.stringify(translate('{{count}} of 3 done'))};
    const updateCount=()=>{ const count=document.querySelectorAll('[data-completed="true"]').length; const text=countTemplate.replace('{{count}}',count); if(progress.textContent!==text)progress.textContent=text; };
    new MutationObserver(updateCount).observe(progress,{childList:true});updateCount();
    const google=document.querySelector('footer button');
    google.style.cssText='background:#F2F2F2;color:#1F1F1F;font-weight:500;font-size:14px;gap:10px';
    google.querySelector('svg').outerHTML='<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.53-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';
    const apple=document.querySelectorAll('footer button')[1];
    apple.style.background='#fff';apple.style.borderColor='#18181B';apple.querySelector('svg').remove();
    apple.querySelector('span').textContent=${JSON.stringify(translate('Continue with Apple'))};
    ` : `
    const done=document.createElement('button');
    done.type='button';done.textContent=${JSON.stringify(translate('Start using Flowist'))};
    done.style.cssText='width:100%;height:48px;border-radius:9999px;background:#E31E24;color:white;font:700 15px Inter,sans-serif';
    done.onclick=()=>sendLaunch('done');
    const footer=document.querySelector('#meadowFooter > div');
    footer.style.flexDirection='column';footer.appendChild(done);
    `}
    </script>`;
  return document.replace('</head>', `<style>${css}\nbody{font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif} .font-display{font-family:'Plus Jakarta Sans',Inter,sans-serif}</style></head>`).replace('</body>', `${bridge}</body>`);
}
