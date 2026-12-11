function doGet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')
    || (SpreadsheetApp.getActiveSpreadsheet() && SpreadsheetApp.getActiveSpreadsheet().getId());
  if (!spreadsheetId) {
    throw new Error('SPREADSHEET_ID is missing. Add it under Project Settings → Script Properties.');
  }

  const range = "'Form Responses 1'!A:Z";
  const rows = Sheets.Spreadsheets.Values.get(spreadsheetId, range).values || [];
  const headers = (rows[0] || []).map(h => String(h || '').trim());
  if (headers[0] !== 'Timestamp') {
    throw new Error('The response timestamp column could not be verified.');
  }

  const findCol = (patterns) => headers.findIndex(h => patterns.some(p => p.test(h)));
  const nameCol = findCol([/^(full\s*)?name$/i, /student\s*name/i, /^who/i]);
  const yearCol = findCol([/year/i, /class/i, /major/i]);
  const ideaCol = findCol([/idea/i, /business/i, /pitch/i, /venture/i, /concept/i, /description/i]);

  const dataRows = rows.slice(1).filter(r => r[0] !== undefined && r[0] !== '');
  const signups = dataRows.map(r => ({
    timestamp: String(r[0] || '').trim(),
    name: nameCol >= 0 ? String(r[nameCol] || '').trim() : '',
    year: yearCol >= 0 ? String(r[yearCol] || '').trim() : '',
    idea: ideaCol >= 0 ? String(r[ideaCol] || '').trim() : ''
  })).reverse();

  return ContentService.createTextOutput(JSON.stringify({ count: dataRows.length, signups }))
    .setMimeType(ContentService.MimeType.JSON);
}
