(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.calendarConfig;
  if (!window.supabase || !cfg) {
    $('auth-status').textContent = 'Supabase configuration unavailable.';
    return;
  }

  const db = window.supabase.createClient(cfg.url, cfg.key);
  const baseGoUrl = new URL('go.html', location.href).href;

  function setAuthUI(session) {
    const signedIn = !!session;
    $('analytics-login').hidden = signedIn;
    $('analytics-logout').hidden = !signedIn;
    $('analytics-refresh').hidden = !signedIn;
    $('analytics-body').hidden = !signedIn;
    $('auth-status').textContent = signedIn
      ? 'Signed in as ' + session.user.email + ' · live QR scan data'
      : 'Sign in to view where students are scanning QR codes and create tracked QR links.';
  }

  function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function showPreview(code) {
    const trackedUrl = baseGoUrl + '?c=' + encodeURIComponent(code);
    const qrSrc = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(trackedUrl);
    $('qr-url-out').textContent = trackedUrl;
    $('qr-img').src = qrSrc;
    $('qr-img').hidden = false;
    $('qr-download').href = qrSrc;
    $('qr-download').download = 'angle-qr-' + code + '.png';
    $('qr-download').hidden = false;
  }

  async function loadAnalytics() {
    $('auth-status').textContent = 'Loading QR analytics…';
    try {
      const [linksRes, scansRes] = await Promise.all([
        db.from('qr_links').select('*').order('created_at', { ascending: false }),
        db.from('qr_scans').select('*').order('scanned_at', { ascending: false }).limit(1000)
      ]);
      if (linksRes.error) throw linksRes.error;
      if (scansRes.error) throw scansRes.error;

      const links = new Map((linksRes.data || []).map(l => [l.code, l]));
      const scans = scansRes.data || [];

      const total = scans.length;
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const last7d = scans.filter(s => new Date(s.scanned_at).getTime() >= weekAgo).length;

      const counts = new Map();
      for (const s of scans) {
        const cur = counts.get(s.code) || { code: s.code, count: 0, last: s.scanned_at };
        cur.count++;
        if (s.scanned_at > cur.last) cur.last = s.scanned_at;
        counts.set(s.code, cur);
      }
      for (const [code] of links) {
        if (!counts.has(code)) counts.set(code, { code, count: 0, last: '' });
      }

      const ranked = Array.from(counts.values()).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
      const scannedPlaces = ranked.filter(r => r.count > 0).length;

      $('stat-total').textContent = String(total);
      $('stat-7d').textContent = last7d + ' in the last 7 days';
      $('stat-places').textContent = String(scannedPlaces);

      if (ranked.length && ranked[0].count > 0) {
        const topMeta = links.get(ranked[0].code);
        $('stat-top').textContent = topMeta ? topMeta.label : ranked[0].code;
        $('stat-top-count').textContent = ranked[0].count + ' scans' + (topMeta && topMeta.location ? ' · ' + topMeta.location : '');
      } else {
        $('stat-top').textContent = '—';
        $('stat-top-count').textContent = 'No scans recorded yet';
      }

      const locBody = $('location-rows');
      locBody.replaceChildren();
      if (!ranked.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.style.color = 'var(--muted)';
        td.textContent = 'No placements or scans yet. Create your first tracked QR link below.';
        tr.append(td);
        locBody.append(tr);
      } else {
        for (const r of ranked) {
          const meta = links.get(r.code);
          const pct = total ? Math.round((r.count / total) * 100) : 0;
          const tr = document.createElement('tr');

          const tdName = document.createElement('td');
          const strong = document.createElement('strong');
          strong.textContent = meta ? meta.label : r.code;
          tdName.append(strong);
          if (meta) {
            const small = document.createElement('div');
            small.style.fontSize = '12px';
            small.style.color = 'var(--muted)';
            small.textContent = r.code;
            tdName.append(small);
          }

          const tdLoc = document.createElement('td');
          if (r.code.startsWith('email-')) {
            tdLoc.textContent = (meta && meta.location) ? meta.location + ' · Email Link' : 'Email Link';
          } else {
            tdLoc.textContent = (meta && meta.location) ? meta.location : 'QR Code';
          }

          const tdCount = document.createElement('td');
          tdCount.className = 'num';
          tdCount.textContent = String(r.count);

          const tdShare = document.createElement('td');
          tdShare.style.minWidth = '140px';
          const barWrap = document.createElement('div');
          barWrap.style.display = 'flex';
          barWrap.style.alignItems = 'center';
          barWrap.style.gap = '8px';
          const track = document.createElement('div');
          track.className = 'track';
          track.style.flex = '1';
          track.style.height = '10px';
          track.style.background = 'var(--track)';
          track.style.borderRadius = '999px';
          track.style.overflow = 'hidden';
          const fill = document.createElement('div');
          fill.style.width = pct + '%';
          fill.style.height = '100%';
          fill.style.background = 'var(--accent)';
          track.append(fill);
          const pctSpan = document.createElement('span');
          pctSpan.style.fontSize = '12px';
          pctSpan.style.color = 'var(--muted)';
          pctSpan.textContent = pct + '%';
          barWrap.append(track, pctSpan);
          tdShare.append(barWrap);

          const tdLast = document.createElement('td');
          tdLast.textContent = formatTime(r.last);

          tr.append(tdName, tdLoc, tdCount, tdShare, tdLast);
          tr.style.cursor = 'pointer';
          tr.title = 'Click to preview QR code for ' + r.code;
          tr.addEventListener('click', () => showPreview(r.code));
          locBody.append(tr);
        }
      }

      const recentBody = $('recent-rows');
      recentBody.replaceChildren();
      const recent = scans.slice(0, 25);
      if (!recent.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 4;
        td.style.color = 'var(--muted)';
        td.textContent = 'No scans recorded yet.';
        tr.append(td);
        recentBody.append(tr);
      } else {
        for (const s of recent) {
          const meta = links.get(s.code);
          const tr = document.createElement('tr');
          const tdTime = document.createElement('td');
          tdTime.textContent = formatTime(s.scanned_at);
          const tdPlace = document.createElement('td');
          tdPlace.textContent = meta ? meta.label + ' (' + s.code + ')' : s.code;
          const tdDevice = document.createElement('td');
          tdDevice.textContent = s.device_type || 'unknown';
          const tdDest = document.createElement('td');
          tdDest.style.wordBreak = 'break-all';
          tdDest.textContent = s.destination || '—';
          tr.append(tdTime, tdPlace, tdDevice, tdDest);
          recentBody.append(tr);
        }
      }

      const { data: { session } } = await db.auth.getSession();
      if (session) setAuthUI(session);
    } catch (err) {
      $('auth-status').textContent = 'Could not load QR analytics. Check your sign-in and permissions.';
    }
  }

  $('qr-form').onsubmit = async e => {
    e.preventDefault();
    const code = $('qr-code').value.trim();
    const label = $('qr-label').value.trim();
    const locationText = $('qr-location').value.trim();
    const destination = $('qr-dest').value.trim();
    const statusEl = $('qr-form-status');
    statusEl.textContent = 'Saving…';
    try {
      const { error } = await db.from('qr_links').upsert({
        code,
        label,
        location: locationText,
        destination
      }, { onConflict: 'code' });
      if (error) throw error;
      statusEl.textContent = 'Saved!';
      showPreview(code);
      loadAnalytics();
    } catch (err) {
      statusEl.textContent = 'Could not save placement.';
    }
  };

  $('analytics-login').onclick = () => $('login-dialog').showModal();
  $('login-cancel').onclick = () => $('login-dialog').close();
  $('analytics-refresh').onclick = () => loadAnalytics();

  $('login-form').onsubmit = async e => {
    e.preventDefault();
    $('login-send').disabled = true;
    try {
      const { error } = await db.auth.signInWithPassword({
        email: $('login-email').value.trim(),
        password: $('login-password').value
      });
      if (error) throw error;
      $('login-password').value = '';
      $('login-status').textContent = '';
      $('login-dialog').close();
    } catch (err) {
      $('login-status').textContent = 'Could not sign in. Check your email and password.';
    } finally {
      $('login-send').disabled = false;
    }
  };

  $('analytics-logout').onclick = async () => {
    await db.auth.signOut();
  };

  db.auth.onAuthStateChange((_event, session) => {
    setAuthUI(session);
    if (session) loadAnalytics();
  });
})();
