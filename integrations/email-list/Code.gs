const EMAIL_SHEET_ID = '1v9VWYMrQ46ZTK9pbuXpitaRYeXFVCBcQh0EDW2AlOnQ';

function doGet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || EMAIL_SHEET_ID;
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheets = ss.getSheets();

  const uniqueEmails = new Set();
  const lists = [];
  let total = 0;

  for (const sheet of sheets) {
    const tabName = sheet.getName();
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
        total += colEmails.size;
      }
    }
  }

  return ContentService.createTextOutput(JSON.stringify({
    total,
    unique: uniqueEmails.size,
    lists
  })).setMimeType(ContentService.MimeType.JSON);
}
