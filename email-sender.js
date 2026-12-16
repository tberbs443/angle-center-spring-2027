(() => {
  'use strict';
  const endpoint = 'https://script.google.com/macros/s/AKfycbxCmYjzUpzVpP8aS-2O61iVO_OPd3rJM5bZVG9de2lX6TOxdQ-pADAGUqxzh7btN_xsbw/exec';
  const KEY_STORAGE = 'angle-email-send-key-v1';
  const $ = id => document.getElementById(id);

  let availableLists = [];
  let selectedLists = [];
  let selectedCount = 0;
  let currentCampaignCode = '';

  function ensureCampaignCode() {
    if (currentCampaignCode) return currentCampaignCode;
    const slug = ($('email-subject').value.trim() || 'campaign')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'campaign';
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.random().toString(36).slice(2, 6);
    currentCampaignCode = `email-${stamp}-${slug}-${rand}`.slice(0, 64);
    return currentCampaignCode;
  }

  const templates = {
    'spark-tank': {
      subject: 'Pitch your idea at Spark Tank 2027 (Into the Deep)',
      body: `Hey everyone,

Spark Tank: Into the Deep is coming up on Wednesday, April 14, 2027—and we’re already building our lineup of student founders.

You don’t need a finished company to sign up. If you have an idea you want to test, drop your name on the interest form (takes 30 seconds):
https://tberbs443.github.io/angle-center-spring-2027/spark-tank.html

We’ll have info sessions early next semester, 1-on-1 coaching with Marc and our mentors, and up to 10 finalists pitching live in the Cleary.

Best,
Teo & The Angle Center Team`
    },
    'info-session': {
      subject: 'Spark Tank Info Session — come hear how it works (+ pizza)',
      body: `Hey!

You filled out the Spark Tank interest form—come to our info session to see how the 10-minute video pitch works, meet Marc and the team, and grab some pizza.

When: [Day, Date & Time]
Where: [Room / Upstairs Boardroom]

No pressure to have everything figured out yet. Bring your questions and we’ll help you shape your pitch.

See you there,
Teo & The Angle Center Team`
    },
    'pop-up': {
      subject: 'Want a table at the next Angle Center Pop-Up?',
      body: `Hey!

We’re hosting our next campus pop-up market on [Date, Time] at [Location] and looking for student vendors.

If you sell clothing, art, food, services, or anything creative—reply to this email to grab a table.

Best,
Teo & The Angle Center Team`
    },
    'blank': { subject: '', body: '' }
  };

  function getKey() {
    return (localStorage.getItem(KEY_STORAGE) || '').trim();
  }

  function setStep(step) {
    $('step-1').hidden = step !== 1;
    $('step-2').hidden = step !== 2;
    $('step-3').hidden = step !== 3;
    if (step === 3) renderPreview();
  }

  async function loadMeta() {
    const key = getKey();
    const inputEl = $('send-key-input');
    const unlockBtn = $('key-form').querySelector('button[type="submit"]');
    if (!key) {
      $('key-status').textContent = 'Enter your Send Key once to unlock sending from this browser.';
      $('key-clear').hidden = true;
      if (inputEl) inputEl.hidden = false;
      if (unlockBtn) unlockBtn.hidden = false;
      return;
    }
    $('key-clear').hidden = false;
    $('key-status').textContent = 'Checking sender access…';
    try {
      const url = new URL(endpoint);
      url.searchParams.set('action', 'meta');
      url.searchParams.set('key', key);
      const res = await fetch(url, { cache: 'no-store', credentials: 'omit' });
      const data = await res.json();
      if (!data.ok) {
        localStorage.removeItem(KEY_STORAGE);
        $('key-clear').hidden = true;
        if (inputEl) inputEl.hidden = false;
        if (unlockBtn) unlockBtn.hidden = false;
        $('key-status').textContent = 'Invalid Send Key. Paste your Send Key and click Unlock.';
        return;
      }
      if (inputEl) inputEl.hidden = true;
      if (unlockBtn) unlockBtn.hidden = true;
      $('key-status').textContent = 'Unlocked for ' + ((data.aliases && data.aliases[0]) || data.user || 'tberbic@mail.endicott.edu') + ' (saved in this browser).';
      const dl = $('from-aliases');
      if (dl) {
        dl.replaceChildren();
        for (const alias of (data.aliases || [])) {
          const opt = document.createElement('option');
          opt.value = alias;
          dl.append(opt);
        }
      }
    } catch {
      $('key-status').textContent = 'Could not verify Send Key right now.';
    }
  }

  async function updateRecipientCount() {
    selectedLists = Array.from(document.querySelectorAll('input[name="email-list"]:checked')).map(i => i.value);
    $('to-step-2').disabled = selectedLists.length === 0;
    if (!selectedLists.length) {
      selectedCount = 0;
      $('recipient-count').textContent = '0 unique recipients selected';
      return;
    }
    $('recipient-count').textContent = 'Calculating unique recipients…';
    try {
      const url = new URL(endpoint);
      url.searchParams.set('action', 'count');
      url.searchParams.set('lists', selectedLists.join(','));
      const res = await fetch(url, { cache: 'no-store', credentials: 'omit' });
      const data = await res.json();
      selectedCount = Number(data.count || 0);
      $('recipient-count').textContent = selectedCount + ' unique recipients selected';
    } catch {
      $('recipient-count').textContent = selectedLists.length + ' list(s) selected';
    }
  }

  async function loadLists() {
    const wrap = $('list-choices');
    try {
      const url = new URL(endpoint);
      url.searchParams.set('refresh', Date.now());
      const res = await fetch(url, { cache: 'no-store', credentials: 'omit' });
      const data = await res.json();
      availableLists = [{ name: 'Test (Teo only)', count: 1 }, ...(data.lists || [])];
      wrap.replaceChildren();
      if (!availableLists.length) {
        wrap.textContent = 'No email lists found in the sheet.';
        return;
      }
      for (const item of availableLists) {
        const label = document.createElement('label');
        label.style.display = 'flex';
        label.style.alignItems = 'center';
        label.style.gap = '10px';
        label.style.padding = '10px 12px';
        label.style.border = '1px solid var(--line)';
        label.style.borderRadius = '8px';
        label.style.cursor = 'pointer';

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.name = 'email-list';
        cb.value = item.name;
        cb.addEventListener('change', updateRecipientCount);

        const text = document.createElement('span');
        text.style.fontWeight = '600';
        text.textContent = item.name;

        const count = document.createElement('span');
        count.className = 'pill';
        count.style.marginLeft = 'auto';
        count.textContent = item.count + ' emails';

        label.append(cb, text, count);
        wrap.append(label);
      }
    } catch {
      wrap.textContent = 'Could not load lists from Google Sheets.';
    }
  }

  function renderBodyPreview(container, raw) {
    container.replaceChildren();
    const lines = String(raw || '').split(/\r?\n/);
    const tokenRe = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|(https:\/\/[^\s<>()]+)/g;
    lines.forEach((line, idx) => {
      if (idx > 0) container.append(document.createElement('br'));
      let last = 0;
      let m;
      tokenRe.lastIndex = 0;
      while ((m = tokenRe.exec(line)) !== null) {
        if (m.index > last) container.append(document.createTextNode(line.slice(last, m.index)));
        const a = document.createElement('a');
        a.href = m[2] || m[3];
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = m[1] || m[3];
        container.append(a);
        last = tokenRe.lastIndex;
      }
      if (last < line.length) container.append(document.createTextNode(line.slice(last)));
    });
  }

  function renderPreview() {
    const fromVal = $('from-input').value.trim() || 'tberbic@mail.endicott.edu (default)';
    const replyVal = $('reply-to-input').value.trim() || 'Default';
    const ccVal = $('cc-input').value.trim();
    const extraBccVal = $('bcc-input').value.trim();
    $('prev-from').textContent = fromVal;
    $('prev-reply-to').textContent = replyVal;
    $('prev-cc').textContent = ccVal || 'None';
    $('prev-audience').textContent = selectedLists.join(', ') + ' (' + selectedCount + ' unique people)' + (extraBccVal ? ' + ' + extraBccVal : '');
    $('prev-subject').textContent = $('email-subject').value.trim();
    renderBodyPreview($('prev-body'), $('email-body').value.trim());
    $('send-live').textContent = 'Send to ' + selectedCount + ' people';
    $('send-status').textContent = '';
  }

  async function sendEmail(mode) {
    const key = getKey();
    if (!key) {
      $('send-status').textContent = 'Unlock with your Send Key at the top first.';
      return;
    }
    const subject = $('email-subject').value.trim();
    const body = $('email-body').value.trim();
    if (!subject || !body) {
      $('send-status').textContent = 'Subject and message are required.';
      return;
    }
    if (mode === 'send' && !confirm('Send "' + subject + '" to ' + selectedCount + ' unique recipients?')) {
      return;
    }

    $('send-test').disabled = true;
    $('send-live').disabled = true;
    $('send-status').textContent = mode === 'test' ? 'Sending test email…' : 'Sending campaign…';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          key,
          mode,
          lists: selectedLists,
          from: $('from-input').value.trim(),
          replyTo: $('reply-to-input').value.trim(),
          cc: $('cc-input').value.trim(),
          extraBcc: $('bcc-input').value.trim(),
          subject,
          body,
          campaignCode: ensureCampaignCode()
        })
      });
      const data = await res.json();
      if (!data.ok) {
        $('send-status').textContent = 'Error: ' + (data.error || 'Could not send.');
      } else if (mode === 'test') {
        $('send-status').textContent = 'Test email sent to ' + data.sentTo + '!';
      } else {
        $('send-status').textContent = 'Sent to ' + data.count + ' unique recipients and logged in Sent Campaigns!';
      }
    } catch {
      $('send-status').textContent = 'Network error while sending. Check Apps Script permissions.';
    } finally {
      $('send-test').disabled = false;
      $('send-live').disabled = false;
    }
  }

  $('key-form').onsubmit = e => {
    e.preventDefault();
    const val = $('send-key-input').value.trim();
    if (!val) return;
    localStorage.setItem(KEY_STORAGE, val);
    $('send-key-input').value = '';
    loadMeta();
  };

  $('key-clear').onclick = () => {
    localStorage.removeItem(KEY_STORAGE);
    loadMeta();
  };

  $('to-step-2').onclick = () => setStep(2);
  $('back-to-1').onclick = () => setStep(1);
  $('to-step-3').onclick = () => {
    if (!$('email-subject').value.trim() || !$('email-body').value.trim()) {
      $('ai-prompt-status').textContent = 'Please add a subject and message before previewing.';
      return;
    }
    $('ai-prompt-status').textContent = '';
    setStep(3);
  };
  $('back-to-2').onclick = () => setStep(2);

  for (const btn of document.querySelectorAll('[data-template]')) {
    btn.addEventListener('click', () => {
      const t = templates[btn.dataset.template];
      if (!t) return;
      $('email-subject').value = t.subject;
      $('email-body').value = t.body;
    });
  }

  $('copy-ai-prompt').onclick = async () => {
    const prompt = `Write a short, friendly email from The Angle Center for Entrepreneurship (Endicott College) to our ${selectedLists.join(' + ')} list(s) (${selectedCount} students). Goal: [describe what you want them to do]. Give me a punchy subject line and a concise body I can paste straight in.`;
    try {
      await navigator.clipboard.writeText(prompt);
      $('ai-prompt-status').textContent = 'Copied AI prompt to clipboard—paste it into a chat and paste the draft back here.';
    } catch {
      $('ai-prompt-status').textContent = prompt;
    }
  };

  $('insert-tracked-link').onclick = () => {
    const raw = $('track-url-input').value.trim();
    const label = ($('track-label-input').value.trim()) || raw;
    if (!raw || !/^https:\/\//i.test(raw)) {
      $('track-link-status').textContent = 'Enter a valid https:// URL to insert a tracked link.';
      return;
    }
    ensureCampaignCode();
    const md = `[${label}](${raw})`;
    const bodyEl = $('email-body');
    const sep = bodyEl.value && !bodyEl.value.endsWith('\n') ? '\n\n' : '';
    bodyEl.value = bodyEl.value + sep + md;
    $('track-link-status').textContent = 'Inserted clean link—tracking URL stays hidden when sent.';
  };

  $('send-test').onclick = () => sendEmail('test');
  $('send-live').onclick = () => sendEmail('send');

  loadMeta();
  loadLists();
})();
