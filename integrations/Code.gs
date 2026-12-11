function doGet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  const range = "'Form Responses 1'!A:A";
  const rows = Sheets.Spreadsheets.Values.get(spreadsheetId, range).values || [];
  if (rows[0]?.[0] !== 'Timestamp') {
    throw new Error('The response timestamp column could not be verified.');
  }

  const count = rows.slice(1).filter(([timestamp]) => timestamp !== undefined && timestamp !== '').length;
  return ContentService.createTextOutput(JSON.stringify({ count }))
    .setMimeType(ContentService.MimeType.JSON);
}
