function doGet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName('Form Responses 1');
  if (sheet.getRange('A1').getValue() !== 'Timestamp') {
    throw new Error('The response timestamp column could not be verified.');
  }

  const responseRows = sheet.getLastRow() - 1;
  const count = responseRows > 0
    ? sheet.getRange(2, 1, responseRows, 1).getValues().filter(([timestamp]) => timestamp !== '').length
    : 0;

  return ContentService.createTextOutput(JSON.stringify({ count }))
    .setMimeType(ContentService.MimeType.JSON);
}
