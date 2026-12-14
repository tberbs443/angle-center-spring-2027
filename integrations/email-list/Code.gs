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

  const mode = payload.mode === 'send' ? 'send' : 'test';
  const subject = String(payload.subject || '').trim();
  const body = String(payload.body || '').trim();
  const fromAlias = String(payload.from || '').trim();
  const replyTo = String(payload.replyTo || '').trim();
  const campaignCode = String(payload.campaignCode || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const selectedLists = Array.isArray(payload.lists) ? payload.lists : [];

  if (!subject || !body) {
    return jsonOut({ ok: false, error: 'Subject and message body are required.' });
  }

  const options = { name: 'The Angle Center' };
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
      GmailApp.sendEmail(me, '[TEST] ' + subject, body, options);
      return jsonOut({ ok: true, mode: 'test', sentTo: me, from: options.from || me, count: 1 });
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
    const recipients = getSelectedEmails(data.byName, selectedLists);
    if (!recipients.length) {
      return jsonOut({ ok: false, error: 'No recipients matched the selected lists.' });
    }

    // Send in BCC batches of 45 to stay well within Gmail per-message limits.
    const batchSize = 45;
    for (let i = 0; i < recipients.length; i += batchSize) {
      const batch = recipients.slice(i, i + batchSize);
      const batchOpts = Object.assign({}, options, { bcc: batch.join(',') });
      GmailApp.sendEmail(me, subject, body, batchOpts);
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
