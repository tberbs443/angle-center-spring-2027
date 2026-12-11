/* Website → Endicott Google Calendar. Run installAngleCalendarSync once as Teo. */
const ANGLE_CALENDAR = 'tberbic@mail.endicott.edu';
const ANGLE_SITE = 'https://tberbs443.github.io/angle-center-spring-2027/spring-calendar.html';
const ANGLE_EXISTING = {
  '100': 'f413bfcf4e684b4fbf9ce3016b2d4d95',
  'activations': 'd66e98fa2d1d4bbd8d52e5ecfd7eb236',
  'spark': 'a4b2adf9249a457dbbf6d244d4e8dc43'
};
function installAngleCalendarSync() {
  if (!PropertiesService.getScriptProperties().getProperty('ANGLE_SYNC_URL') && typeof angleConfigure === 'function') {
    angleConfigure();
  }
  syncAngleCalendar(); // Verify access and perform first sync before installing the timer.
  const triggers = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncAngleCalendar');
  if (!triggers.length) ScriptApp.newTrigger('syncAngleCalendar').timeBased().everyMinutes(5).create();
  console.log('Angle Center calendar sync installed. It runs about every five minutes.');
}
function syncAngleCalendar() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const endpoint = props.getProperty('ANGLE_SYNC_URL');
    const key = props.getProperty('ANGLE_SYNC_KEY');
    const anon = props.getProperty('ANGLE_PUBLIC_KEY');
    if (!endpoint || !key || !anon) throw new Error('Calendar sync configuration is missing.');
    const response = UrlFetchApp.fetch(endpoint, {
      method: 'post', contentType: 'application/json',
      headers: { apikey: anon, Authorization: 'Bearer ' + anon },
      payload: JSON.stringify({ sync_key: key }), muteHttpExceptions: true
    });
    if (response.getResponseCode() !== 200) throw new Error('Could not read the saved website calendar.');
    const plan = JSON.parse(response.getContentText());
    if (!plan || !Array.isArray(plan.events) || plan.events.length > 300 || !Number.isSafeInteger(plan.revision)) throw new Error('Invalid calendar data.');
    // Validate the complete response before changing Google Calendar.
    const ids = new Set();
    for (const e of plan.events) {
      if (!e || typeof e.id !== 'string' || ids.has(e.id) || typeof e.title !== 'string' || !e.title.trim() || typeof e.notes !== 'string' || typeof e.date !== 'string' || (e.date && !angleValidDate(e.date))) throw new Error('Invalid event data.');
      ids.add(e.id);
    }
    let map = JSON.parse(props.getProperty('ANGLE_EVENT_MAP') || JSON.stringify(ANGLE_EXISTING));
    // Persist event IDs before insertion so retries do not create duplicates.
    for (const e of plan.events) {
      let googleId = map[e.id] || angleGoogleId();
      let old = angleGoogle('get', googleId);
      if (old?.status === 'cancelled') { old = null; googleId = angleGoogleId(); }
      if (old && !(old.description || '').split('\n').includes('Angle Center event ID: ' + e.id)) throw new Error('An event identity did not match; no unrelated event was changed.');
      if (!e.date) {
        if (old) angleGoogle('delete', googleId);
        delete map[e.id];
      } else {
        const end = new Date(e.date + 'T12:00:00Z'); end.setUTCDate(end.getUTCDate() + 1);
        const body = {
          id: googleId,
          summary: (e.id === 'spark' ? '' : '[Tentative] ') + e.title,
          description: 'Angle Center event ID: ' + e.id + '\nManaged by the Angle Center website. Change dates on the website.\n' + e.notes + '\nTime TBD; all-day planning hold.\n' + ANGLE_SITE,
          start: { date: e.date }, end: { date: end.toISOString().slice(0, 10) },
          transparency: 'transparent', reminders: { useDefault: false },
          extendedProperties: { private: { angleEventId: e.id, angleSemester: 'spring-2027' } }
        };
        if (!old) { map[e.id] = googleId; props.setProperty('ANGLE_EVENT_MAP', JSON.stringify(map)); angleGoogle('post', '', body); }
        else if (old.start?.date !== body.start.date || old.end?.date !== body.end.date || old.summary !== body.summary || old.description !== body.description) {
          const patch = Object.assign({}, body); delete patch.id; angleGoogle('patch', googleId, patch);
        }
        map[e.id] = googleId;
      }
      props.setProperty('ANGLE_EVENT_MAP', JSON.stringify(map));
    }
    // Only remove previously managed events that were removed from the website.
    for (const id of Object.keys(map)) if (!ids.has(id)) {
      const old = angleGoogle('get', map[id]);
      if (old && old.status !== 'cancelled' && (old.description || '').split('\n').includes('Angle Center event ID: ' + id)) angleGoogle('delete', map[id]);
      delete map[id]; props.setProperty('ANGLE_EVENT_MAP', JSON.stringify(map));
    }
    props.setProperty('ANGLE_LAST_SYNC', new Date().toISOString());
    props.setProperty('ANGLE_LAST_REVISION', String(plan.revision));
    console.log('Calendar synced at revision ' + plan.revision);
  } finally { lock.releaseLock(); }
}
function angleGoogle(method, id, body) {
  try {
    if (method === 'get') return Calendar.Events.get(ANGLE_CALENDAR, id);
    if (method === 'post') return Calendar.Events.insert(body, ANGLE_CALENDAR, { sendUpdates: 'none' });
    if (method === 'patch') return Calendar.Events.patch(body, ANGLE_CALENDAR, id, { sendUpdates: 'none' });
    if (method === 'delete') {
      Calendar.Events.remove(ANGLE_CALENDAR, id, { sendUpdates: 'none' });
      return null;
    }
    throw new Error('Unsupported Calendar method: ' + method);
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    if (method === 'get' && /\b410\b|Resource has been deleted/i.test(msg)) return { status: 'cancelled' };
    if ((method === 'get' || method === 'delete') && /\b(404|410)\b|Not Found|Resource has been deleted/i.test(msg)) return null;
    throw new Error('Google Calendar request failed: ' + msg);
  }
}
function angleGoogleId() { return 'ac' + Utilities.getUuid().replace(/-/g, ''); }
function angleValidDate(date) {
  return /^2027-0[1-4]-\d{2}$/.test(date) && !isNaN(new Date(date+'T12:00:00Z')) && new Date(date+'T12:00:00Z').toISOString().slice(0,10) === date;
}
