(() => {
  'use strict';
  const endpoint = 'https://script.google.com/macros/s/AKfycbxCmYjzUpzVpP8aS-2O61iVO_OPd3rJM5bZVG9de2lX6TOxdQ-pADAGUqxzh7btN_xsbw/exec';
  const KEY_STORAGE = 'angle-email-send-key-v1';
  const $ = id => document.getElementById(id);

  function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  async function loadClickCounts() {
    const counts = new Map();
    const cfg = window.calendarConfig;
    if (!window.supabase || !cfg) return { counts, signedIn: false };
    try {
      const db = window.supabase.createClient(cfg.url, cfg.key);
      const { data: { session } } = await db.auth.getSession();
      if (!session) return { counts, signedIn: false };
      const { data, error } = await db.from('qr_scans').select('code').like('code', 'email-%').limit(2000);
      if (error || !data) return { counts, signedIn: true };
      for (const row of data) {
        counts.set(row.code, (counts.get(row.code) || 0) + 1);
      }
      return { counts, signedIn: true };
    } catch {
      return { counts, signedIn: false };
    }
  }

  async function loadCampaigns() {
    const key = localStorage.getItem(KEY_STORAGE) || '';
    const tbody = $('campaigns-rows');
    if (!key) {
      $('campaigns-status').textContent = 'Unlock Email Sender first (in this browser) to view past campaigns.';
      tbody.replaceChildren();
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.style.color = 'var(--muted)';
      td.textContent = 'Open Email Sender and enter your Send Key once.';
      tr.append(td);
      tbody.append(tr);
      return;
    }

    $('campaigns-status').textContent = 'Loading sent campaigns…';
    try {
      const url = new URL(endpoint);
      url.searchParams.set('action', 'campaigns');
      url.searchParams.set('key', key);
      url.searchParams.set('t', Date.now());
      const [campRes, clicksInfo] = await Promise.all([
        fetch(url, { cache: 'no-store', credentials: 'omit' }).then(r => r.json()),
        loadClickCounts()
      ]);

      if (!campRes.ok) {
        $('campaigns-status').textContent = campRes.error || 'Could not load campaigns.';
        return;
      }

      const list = campRes.campaigns || [];
      $('campaigns-status').textContent = list.length
        ? list.length + ' sent campaign' + (list.length === 1 ? '' : 's') + (clicksInfo.signedIn ? ' · click tracking active' : ' · sign in on Analytics to see click counts')
        : 'No campaigns sent yet.';

      tbody.replaceChildren();
      if (!list.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.style.color = 'var(--muted)';
        td.textContent = 'No campaigns sent yet.';
        tr.append(td);
        tbody.append(tr);
        return;
      }

      for (const c of list) {
        const tr = document.createElement('tr');
        const tdTime = document.createElement('td');
        tdTime.textContent = formatTime(c.sentAt);
        const tdSub = document.createElement('td');
        const strong = document.createElement('strong');
        strong.textContent = c.subject || '—';
        tdSub.append(strong);
        const tdLists = document.createElement('td');
        tdLists.textContent = c.lists || '—';
        const tdFrom = document.createElement('td');
        tdFrom.textContent = c.from || '—';
        const tdRec = document.createElement('td');
        tdRec.className = 'num';
        tdRec.textContent = String(c.recipients || 0);
        const tdClicks = document.createElement('td');
        tdClicks.className = 'num';
        if (!c.campaignCode) {
          tdClicks.textContent = '—';
        } else if (!clicksInfo.signedIn) {
          tdClicks.textContent = 'Sign in on Analytics';
          tdClicks.style.color = 'var(--muted)';
        } else {
          tdClicks.textContent = String(clicksInfo.counts.get(c.campaignCode) || 0);
        }
        tr.append(tdTime, tdSub, tdLists, tdFrom, tdRec, tdClicks);
        tbody.append(tr);
      }
    } catch {
      $('campaigns-status').textContent = 'Could not load sent campaigns right now.';
    }
  }

  $('campaigns-refresh').onclick = loadCampaigns;
  loadCampaigns();
})();
