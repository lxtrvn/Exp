// diagnostic-banner.js — Lightweight runtime error overlay for static exports
(function installDiagnosticBanner() {
  if (window.__puttyDiagnosticInstalled) return;
  window.__puttyDiagnosticInstalled = true;

  let bannerEl = null;
  let listEl = null;

  function ensureBanner() {
    if (bannerEl) return bannerEl;

    const host = document.body || document.documentElement;
    if (!host) return null;

    bannerEl = document.createElement('div');
    bannerEl.id = 'export-diagnostic-banner';
    bannerEl.setAttribute('role', 'alert');
    bannerEl.style.cssText = [
      'position:fixed',
      'inset:12px',
      'z-index:2147483647',
      'max-height:75vh',
      'overflow:auto',
      'padding:14px 16px',
      'border:1px solid #f87171',
      'border-radius:8px',
      'background:#18181b',
      'color:#f4f4f5',
      'font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
      'box-shadow:0 12px 32px rgba(0,0,0,0.65)',
    ].join(';');

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px;';

    const title = document.createElement('strong');
    title.textContent = 'Runtime Diagnostic (' + location.href + ')';
    title.style.color = '#fca5a5';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Dismiss';
    closeBtn.style.cssText = 'cursor:pointer;padding:2px 8px;border:1px solid #52525b;border-radius:4px;background:#27272a;color:#e4e4e7;';
    closeBtn.addEventListener('click', () => bannerEl.remove());

    listEl = document.createElement('div');
    listEl.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

    header.append(title, closeBtn);
    bannerEl.append(header, listEl);
    host.appendChild(bannerEl);
    return bannerEl;
  }

  function recordDiagnostic(kind, detail) {
    if (!ensureBanner() || !listEl) return;

    const entry = document.createElement('pre');
    entry.style.cssText = 'margin:0;padding:8px;border-radius:6px;background:#09090b;color:#fafafa;white-space:pre-wrap;word-break:break-word;';
    entry.textContent = '[' + kind + '] ' + detail;
    listEl.appendChild(entry);
  }

  window.addEventListener('error', (event) => {
    if (event.error) {
      const stack = event.error.stack || (event.error.name || 'Error') + ': ' + (event.error.message || event.message);
      recordDiagnostic('error', stack);
      return;
    }

    const loc = event.filename
      ? '\n  at ' + event.filename + ':' + (event.lineno || 0) + ':' + (event.colno || 0)
      : '';
    recordDiagnostic('error', (event.message || 'Script or resource error') + loc);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    if (reason instanceof Error) {
      recordDiagnostic('unhandledrejection', reason.stack || reason.name + ': ' + reason.message);
      return;
    }

    let formatted;
    try {
      formatted = typeof reason === 'string' ? reason : JSON.stringify(reason, null, 2);
    } catch {
      formatted = String(reason);
    }
    recordDiagnostic('unhandledrejection', formatted || 'Promise rejected without reason');
  });
})();
