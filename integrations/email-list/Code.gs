const EMAIL_SHEET_ID = '1v9VWYMrQ46ZTK9pbuXpitaRYeXFVCBcQh0EDW2AlOnQ';

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readEmailLists() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || EMAIL_SHEET_ID;
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheets = ss.getSheets();

  const uniqueEmails = new Set();
  const lists = [];
  const byName = {};
  let total = 0;

  for (const sheet of sheets) {
    const tabName = sheet.getName();
    if (tabName === 'Sent Campaigns') continue;
    const rows = sheet.getDataRange().getDisplayValues();
    if (!rows.length) continue;

    const headers = rows[0] || [];
    const maxCols = Math.max(...rows.map(r => r.length));

    for (let c = 0; c < maxCols; c++) {
      const colEmails = new Set();
      for (let r = 0; r < rows.length; r++) {
        const val = String(rows[r][c] || '').trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          colEmails.add(val);
          uniqueEmails.add(val);
        }
      }
      if (colEmails.size > 0) {
        const header = String(headers[c] || '').trim();
        const name = header || (sheets.length > 1 ? tabName + ' (Col ' + (c + 1) + ')' : 'List ' + (c + 1));
        lists.push({ name, count: colEmails.size });
        byName[name] = Array.from(colEmails);
        total += colEmails.size;
      }
    }
  }

  return { ss, total, unique: uniqueEmails.size, lists, byName };
}

function getSelectedEmails(byName, selectedNames) {
  const set = new Set();
  for (const name of (selectedNames || [])) {
    if (name === 'Test (Teo only)') {
      const me = Session.getActiveUser().getEmail() || 'tberbic@mail.endicott.edu';
      set.add(me.toLowerCase());
      continue;
    }
    const arr = byName[name] || [];
    for (const email of arr) set.add(email);
  }
  return Array.from(set);
}

function isAuthorized(key) {
  const props = PropertiesService.getScriptProperties();
  let expected = props.getProperty('SEND_KEY');
  if (!expected && typeof setSendKey === 'function') {
    setSendKey();
    expected = props.getProperty('SEND_KEY');
  }
  return !!expected && key === expected;
}

function authorizeEmailSender() {
  if (typeof setSendKey === 'function') setSendKey();
  SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || EMAIL_SHEET_ID).getName();
  const aliases = GmailApp.getAliases();
  Logger.log('Authorized! Aliases: ' + JSON.stringify(aliases));
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = params.action || '';

  if (action === 'meta') {
    if (!isAuthorized(params.key || '')) {
      return jsonOut({ ok: false, error: 'Invalid send key.' });
    }
    let aliases = [];
    try { aliases = GmailApp.getAliases(); } catch (_) {}
    const user = Session.getActiveUser().getEmail();
    return jsonOut({ ok: true, user, aliases });
  }

  if (action === 'campaigns') {
    if (!isAuthorized(params.key || '')) {
      return jsonOut({ ok: false, error: 'Invalid send key.' });
    }
    const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || EMAIL_SHEET_ID;
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const logSheet = ss.getSheetByName('Sent Campaigns');
    if (!logSheet) return jsonOut({ ok: true, campaigns: [] });
    const rows = logSheet.getDataRange().getDisplayValues();
    const campaigns = rows.slice(1).filter(r => r[0] || r[4]).map(r => ({
      sentAt: r[0] || '',
      from: r[1] || '',
      lists: r[2] || '',
      recipients: Number(r[3] || 0),
      subject: r[4] || '',
      campaignCode: r[5] || ''
    })).reverse();
    return jsonOut({ ok: true, campaigns });
  }

  const data = readEmailLists();
  if (action === 'count') {
    const selected = String(params.lists || '').split(',').map(s => s.trim()).filter(Boolean);
    const recipients = getSelectedEmails(data.byName, selected);
    return jsonOut({ count: recipients.length });
  }

  return jsonOut({
    total: data.total,
    unique: data.unique,
    lists: data.lists
  });
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildTrackedEmail(rawBody, campaignCode) {
  const goBase = 'https://tberbs443.github.io/angle-center-spring-2027/go.html';
  const wrapUrl = (url) => {
    if (!campaignCode || url.indexOf(goBase) === 0) return url;
    return goBase + '?c=' + encodeURIComponent(campaignCode) + '&to=' + encodeURIComponent(url);
  };

  const plainBody = rawBody.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '$1 ($2)');

  const placeholders = [];
  let text = rawBody.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    const idx = placeholders.length;
    placeholders.push('<a href="' + escapeHtml(wrapUrl(url)) + '" style="color:#0b4f6c;text-decoration:underline;">' + escapeHtml(label) + '</a>');
    return '@@LINK_' + idx + '@@';
  });

  text = text.replace(/(https:\/\/[^\s<>()]+)/g, (url) => {
    const idx = placeholders.length;
    placeholders.push('<a href="' + escapeHtml(wrapUrl(url)) + '" style="color:#0b4f6c;text-decoration:underline;">' + escapeHtml(url) + '</a>');
    return '@@LINK_' + idx + '@@';
  });

  let html = escapeHtml(text).replace(/\r?\n/g, '<br>');
  html = html.replace(/@@LINK_(\d+)@@/g, (_m, i) => placeholders[Number(i)] || '');
  const htmlBody = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#111827;">' + html + '</div>';

  return { plainBody, htmlBody };
}

function parseEmailList(raw) {
  return String(raw || '')
    .split(/[,\s;]+/)
    .map(s => s.trim().toLowerCase())
    .filter(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

function doPost(e) {
  let payload;
  try {
    payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonOut({ ok: false, error: 'Invalid JSON payload.' });
  }

  if (!isAuthorized(payload.key || '')) {
    return jsonOut({ ok: false, error: 'Unauthorized: invalid send key.' });
  }

  if (payload.mode === 'sync_general') {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const candidateSet = new Set();
    const sources = [];

    for (const sid of (Array.isArray(payload.sheetIds) ? payload.sheetIds : [])) {
      try {
        const ext = SpreadsheetApp.openById(sid);
        let found = 0;
        for (const sh of ext.getSheets()) {
          const vals = sh.getDataRange().getDisplayValues();
          for (const row of vals) {
            for (const cell of row) {
              const v = String(cell || '').trim().toLowerCase();
              if (emailRe.test(v)) {
                candidateSet.add(v);
                found++;
              }
            }
          }
        }
        sources.push({ sheetId: sid, title: ext.getName(), found });
      } catch (err) {
        sources.push({ sheetId: sid, error: err && err.message ? err.message : String(err) });
      }
    }

    let pastedFound = 0;
    for (const raw of (Array.isArray(payload.emails) ? payload.emails : [])) {
      const v = String(raw || '').trim().toLowerCase();
      if (emailRe.test(v)) {
        candidateSet.add(v);
        pastedFound++;
      }
    }
    sources.push({ pasted: true, found: pastedFound });

    const targetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || EMAIL_SHEET_ID;
    const ss = SpreadsheetApp.openById(targetId);
    const sheet = ss.getSheets()[0];
    const lastRow = sheet.getLastRow();
    const headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getDisplayValues()[0];
    let colIdx = headers.findIndex(h => /general\s*email\s*list/i.test(String(h || '').trim()));
    if (colIdx < 0) colIdx = 0;
    const colNum = colIdx + 1;

    const colVals = lastRow > 0 ? sheet.getRange(1, colNum, lastRow, 1).getDisplayValues() : [];
    const existing = new Set();
    let lastNonEmptyRow = 1;
    for (let r = 0; r < colVals.length; r++) {
      const v = String(colVals[r][0] || '').trim().toLowerCase();
      if (v) lastNonEmptyRow = r + 1;
      if (emailRe.test(v)) existing.add(v);
    }

    const toAdd = [];
    for (const c of candidateSet) {
      if (!existing.has(c)) {
        existing.add(c);
        toAdd.push([c]);
      }
    }

    if (toAdd.length > 0) {
      sheet.getRange(lastNonEmptyRow + 1, colNum, toAdd.length, 1).setValues(toAdd);
    }

    return jsonOut({
      ok: true,
      beforeCount: existing.size - toAdd.length,
      addedCount: toAdd.length,
      afterCount: existing.size,
      totalCandidatesUnique: candidateSet.size,
      sources
    });
  }

  const mode = payload.mode === 'send' ? 'send' : 'test';
  const subject = String(payload.subject || '').trim();
  const body = String(payload.body || '').trim();
  const fromAlias = String(payload.from || '').trim();
  const replyTo = String(payload.replyTo || '').trim();
  const campaignCode = String(payload.campaignCode || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const selectedLists = Array.isArray(payload.lists) ? payload.lists : [];
  const ccEmails = parseEmailList(payload.cc);
  const extraBccEmails = parseEmailList(payload.extraBcc);

  if (!subject || !body) {
    return jsonOut({ ok: false, error: 'Subject and message body are required.' });
  }

  const rendered = buildTrackedEmail(body, campaignCode);
  const options = { name: 'The Angle Center', htmlBody: rendered.htmlBody };
  let aliases = [];
  try { aliases = GmailApp.getAliases(); } catch (_) {}
  if (fromAlias && aliases.includes(fromAlias)) {
    options.from = fromAlias;
  }
  options.replyTo = (replyTo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) ? replyTo : 'anglecenter@endicott.edu';

  let me = 'tberbic@mail.endicott.edu';
  try { me = Session.getActiveUser().getEmail() || me; } catch (_) {}
  try {
    if (mode === 'test') {
      GmailApp.sendEmail(me, '[TEST] ' + subject, rendered.plainBody, options);
      return jsonOut({ ok: true, mode: 'test', sentTo: me, from: options.from || me, count: 1 });
    }

    const data = readEmailLists();
    const listRecipients = getSelectedEmails(data.byName, selectedLists);
    const allBccSet = new Set(listRecipients);
    for (const b of extraBccEmails) allBccSet.add(b);
    const recipients = Array.from(allBccSet);
    if (!recipients.length) {
      return jsonOut({ ok: false, error: 'No recipients matched the selected lists.' });
    }

    // Send in BCC batches of 45 to stay well within Gmail per-message limits.
    const batchSize = 45;
    for (let i = 0; i < recipients.length; i += batchSize) {
      const batch = recipients.slice(i, i + batchSize);
      const batchOpts = Object.assign({}, options, { bcc: batch.join(',') });
      if (i === 0 && ccEmails.length) {
        batchOpts.cc = ccEmails.join(',');
      }
      GmailApp.sendEmail(me, subject, rendered.plainBody, batchOpts);
    }

    let logSheet = data.ss.getSheetByName('Sent Campaigns');
    if (!logSheet) {
      logSheet = data.ss.insertSheet('Sent Campaigns');
      logSheet.appendRow(['Sent At', 'From', 'Lists', 'Recipients', 'Subject', 'Campaign Code']);
    }
    logSheet.appendRow([
      new Date().toISOString(),
      options.from || me,
      selectedLists.join(', '),
      recipients.length,
      subject,
      campaignCode
    ]);

    return jsonOut({ ok: true, mode: 'send', from: options.from || me, count: recipients.length });
  } catch (err) {
    return jsonOut({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}
