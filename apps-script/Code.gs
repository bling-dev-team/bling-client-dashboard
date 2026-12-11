/**
 * Bling Client Dashboard: Fathom -> Google Sheets.
 * Run setup() once, then deploy as a Web app and paste the URL into a Fathom webhook.
 */
const CALLS = 'Calls', CLIENTS = 'Clients', PAYMENTS = 'Payments', DASH = 'Dashboard';
const CALL_HEADERS = ['Recording ID','Date','Title','Guest name','Client email','Type','Outcome','Summary','Action items','Fathom link','Duration (min)','Transcript'];
const CLIENT_HEADERS = ['Name','Email','Offer','Start date','End date','Contract value','Cash collected','Status','Calls','Notes'];
const PAYMENT_HEADERS = ['Date','Client email','Amount','Method','Note'];
const SALES_WORDS = /sales|discovery|strategy|intro|consult|booked/i;

function setup() {
  const ss = SpreadsheetApp.getActive();
  const calls = sheet_(ss, CALLS, CALL_HEADERS);
  const clients = sheet_(ss, CLIENTS, CLIENT_HEADERS);
  sheet_(ss, PAYMENTS, PAYMENT_HEADERS);

  dropdown_(calls, 'F2:F', ['Sales','Onboarding','Coaching','Check-in','Other']);
  dropdown_(calls, 'G2:G', ['Closed','Not closed','Follow up','No show','n/a']);
  calls.getRange('B2:B').setNumberFormat('yyyy-mm-dd hh:mm');
  calls.setColumnWidth(8, 360); calls.setColumnWidth(9, 280);
  calls.getRange('H2:I').setWrap(true);

  clients.getRange('D2:E').setNumberFormat('yyyy-mm-dd');
  clients.getRange('F2:G').setNumberFormat('$#,##0');
  clients.getRange('G2').setFormula('=ARRAYFORMULA(IF(B2:B="",,SUMIF(Payments!B:B,B2:B,Payments!C:C)))');
  clients.getRange('H2').setFormula('=ARRAYFORMULA(IF(B2:B="",,IF(E2:E="","Active",IF(E2:E<TODAY(),"Ended",IF(E2:E<=TODAY()+30,"Ending soon","Active")))))');
  clients.getRange('I2').setFormula('=ARRAYFORMULA(IF(B2:B="",,COUNTIF(Calls!E:E,B2:B)))');
  ss.getSheetByName(PAYMENTS).getRange('A2:A').setNumberFormat('yyyy-mm-dd');
  ss.getSheetByName(PAYMENTS).getRange('C2:C').setNumberFormat('$#,##0');

  buildDashboard_(ss);
  const blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);
}

function buildDashboard_(ss) {
  const d = ss.getSheetByName(DASH) || ss.insertSheet(DASH, 0);
  d.clear();
  const m = 'DATE(YEAR($B$1),MONTH($B$1),1)', n = 'EDATE(' + m + ',1)';
  const inMonth = 'Calls!B:B,">="&' + m + ',Calls!B:B,"<"&' + n;
  const rows = [
    ['Month', '=TODAY()'],
    ['', ''],
    ['SALES', ''],
    ['Sales calls', '=COUNTIFS(Calls!F:F,"Sales",' + inMonth + ')'],
    ['No shows', '=COUNTIFS(Calls!F:F,"Sales",Calls!G:G,"No show",' + inMonth + ')'],
    ['Shows', '=B4-B5'],
    ['Show rate', '=IFERROR(B6/B4,0)'],
    ['Closes', '=COUNTIFS(Calls!F:F,"Sales",Calls!G:G,"Closed",' + inMonth + ')'],
    ['Close rate (of shows)', '=IFERROR(B8/B6,0)'],
    ['', ''],
    ['CASH', ''],
    ['Cash collected this month', '=SUMIFS(Payments!C:C,Payments!A:A,">="&' + m + ',Payments!A:A,"<"&' + n + ')'],
    ['Cash collected all time', '=SUM(Payments!C:C)'],
    ['Contracted this month', '=SUMIFS(Clients!F:F,Clients!D:D,">="&' + m + ',Clients!D:D,"<"&' + n + ')'],
    ['', ''],
    ['CLIENTS', ''],
    ['Active clients', '=COUNTIF(Clients!H:H,"Active")+COUNTIF(Clients!H:H,"Ending soon")'],
    ['Ending in next 30 days', '=COUNTIF(Clients!H:H,"Ending soon")'],
    ['New clients this month', '=COUNTIFS(Clients!D:D,">="&' + m + ',Clients!D:D,"<"&' + n + ')'],
    ['Ended this month', '=COUNTIFS(Clients!E:E,">="&' + m + ',Clients!E:E,"<"&' + n + ',Clients!E:E,"<"&TODAY())'],
    ['Client calls this month', '=COUNTIFS(Calls!F:F,"<>Sales",' + inMonth + ')'],
  ];
  d.getRange(1, 1, rows.length, 2).setValues(rows);
  d.getRange('B1').setNumberFormat('mmmm yyyy');
  ['B7','B9'].forEach(c => d.getRange(c).setNumberFormat('0%'));
  ['B12','B13','B14'].forEach(c => d.getRange(c).setNumberFormat('$#,##0'));
  ['A3','A11','A16'].forEach(c => d.getRange(c).setFontWeight('bold'));
  d.getRange('A1:B1').setFontWeight('bold');
  d.getRange('C1').setValue('Change B1 to any date to see that month.').setFontColor('#888');
  d.setColumnWidth(1, 240); d.setColumnWidth(2, 160);
}

/** Fathom webhook lands here. */
function doPost(e) {
  const secret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
  if (secret && (!e.parameter || e.parameter.key !== secret)) return out_({ ok: false, error: 'Unauthorized' });
  const p = JSON.parse(e.postData.contents || '{}');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return out_(addCall_(p)); } finally { lock.releaseLock(); }
}

function addCall_(p) {
  const sh = SpreadsheetApp.getActive().getSheetByName(CALLS);
  const id = String(p.recording_id || p.id || p.share_url || p.url || '');
  if (id && sh.getLastRow() > 1) {
    const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat().map(String);
    if (ids.includes(id)) return { ok: true, skipped: 'duplicate' };
  }
  const invitees = p.calendar_invitees || p.invitees || [];
  const guest = invitees.find(i => i.is_external) || invitees.find(i => !i.is_host) || {};
  const title = p.meeting_title || p.title || '';
  const start = p.recording_start_time || p.scheduled_start_time || p.created_at;
  const end = p.recording_end_time || p.scheduled_end_time;
  const mins = start && end ? Math.round((new Date(end) - new Date(start)) / 60000) : '';
  const summary = (p.default_summary && (p.default_summary.markdown_formatted || p.default_summary.text)) || p.summary || '';
  const actions = (p.action_items || []).map(a => '- ' + (a.description || a.text || a)).join('\n');
  const transcript = Array.isArray(p.transcript)
    ? p.transcript.map(t => ((t.speaker && (t.speaker.display_name || t.speaker.name)) || '') + ': ' + t.text).join('\n')
    : (p.transcript || '');
  const type = guest.email && SALES_WORDS.test(title) ? 'Sales' : '';
  sh.appendRow([id, start ? new Date(start) : new Date(), title, guest.name || '', (guest.email || '').toLowerCase(),
    type, '', summary.slice(0, 45000), actions.slice(0, 45000), p.share_url || p.url || '', mins, transcript.slice(0, 45000)]);
  return { ok: true };
}

function testInsert() {
  addCall_({ recording_id: 'test-' + Date.now(), meeting_title: 'Discovery call: Jane x You',
    scheduled_start_time: new Date().toISOString(), calendar_invitees: [{ name: 'Jane Test', email: 'jane@example.com', is_external: true }],
    default_summary: { markdown_formatted: 'Jane wants 10k/mo. Budget ok. Wants to start next week.' },
    action_items: [{ description: 'Send contract' }], share_url: 'https://fathom.video/' });
}

function sheet_(ss, name, headers) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#111').setFontColor('#d4af37');
  sh.setFrozenRows(1);
  return sh;
}
function dropdown_(sh, a1, list) {
  sh.getRange(a1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build());
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
