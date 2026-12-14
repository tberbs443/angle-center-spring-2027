// Public Apps Script endpoint. Returns only email list counts (no addresses).
const emailListEndpoint = 'https://script.google.com/macros/s/AKfycbxCmYjzUpzVpP8aS-2O61iVO_OPd3rJM5bZVG9de2lX6TOxdQ-pADAGUqxzh7btN_xsbw/exec';

async function refreshEmailListCount() {
  try {
    const url = new URL(emailListEndpoint);
    url.searchParams.set('refresh', Date.now());
    const response = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) return;
    const data = await response.json();
    if (!Number.isSafeInteger(data.unique) || data.unique < 0) return;

    for (const el of document.querySelectorAll('[data-email-unique]')) {
      el.textContent = String(data.unique);
    }
    if (Array.isArray(data.lists) && data.lists.length) {
      const summary = data.lists
        .map(l => `${l.count} ${String(l.name || '').replace(/\s*email\s*list$/i, '').toLowerCase()}`)
        .join(' · ');
      for (const el of document.querySelectorAll('[data-email-breakdown]')) {
        el.textContent = summary + ' · Google Sheets';
      }
    }
  } catch {
    // Keep last snapshot numbers on error.
  }
}

if (emailListEndpoint && document.querySelector('[data-email-unique]')) {
  refreshEmailListCount();
  setInterval(refreshEmailListCount, 60000);
}
