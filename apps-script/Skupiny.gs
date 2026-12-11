// =====================================================================
// Slow Slovak – SKUPINY (behy skupinových kurzov)
//
// Kurz = produkt (platobný odkaz v Stripe, priečinok s lekciami na Drive).
// Skupina = konkrétny beh kurzu (termíny, učiteľ, odkaz na hodinu, kapacita).
//
// Hárok „Skupiny“ (jeden riadok = jedna skupina):
//   ID skupiny | Kurz | Termíny lekcií | Rozvrh | Učiteľ | Odkaz na hodinu | Kapacita | Stav | Poznámka
//   - Kurz: sasi alebo b1 (kľúč kurzu)
//   - Termíny lekcií: "13.1.2027 18:00; 20.1.2027 18:00; ..." (čas Bratislava)
//   - Stav: otvorená = berie nových študentov, plná / uzavretá = neberie
//
// Hárok „Objednávky“ má navyše stĺpce:
//   H Skupina | I Odomknuté lekcie | J Info o hodinách
//
// Materiály: v priečinku kurzu (DRIVE_FOLDERS[kurz]) sú podpriečinky
// „Lekcia 1“, „Lekcia 2“… Lekcia N sa študentom skupiny sprístupní
// LESSON_UNLOCK_MINUTES_BEFORE minút pred začiatkom N-tej hodiny.
//
// Funkcia skupinyKontrola() beží každú hodinu (časový spúšťač):
//   - sprístupňuje lekcie podľa termínov,
//   - 24 h pred prvou hodinou pošle študentom termíny a odkaz na hodinu,
//   - študentom PLUS posiela úlohy a ponuku konzultácie (Plus.gs).
// =====================================================================

var GROUPS_SHEET_NAME = 'Skupiny';
var GROUPS_HEADER = ['ID skupiny', 'Kurz', 'Termíny lekcií', 'Rozvrh', 'Učiteľ',
                     'Odkaz na hodinu', 'Kapacita', 'Stav', 'Poznámka'];
var GROUP_STATUS_OPEN = 'otvorená';
var GROUP_STATUS_FULL = 'plná';
var LESSON_UNLOCK_MINUTES_BEFORE = 60;
var REMINDER_HOURS_BEFORE = 24;
var SK_TZ = 'Europe/Bratislava';

// stĺpce v hárku Objednávky (1 = A)
var ORD_COL_EMAIL = 3, ORD_COL_NAME = 4, ORD_COL_COURSE = 6;
var ORD_COL_GROUP = 8, ORD_COL_UNLOCKED = 9, ORD_COL_INFO = 10;
var ORDERS_EXTRA_HEADER = ['Skupina', 'Odomknuté lekcie', 'Info o hodinách'];

var SK_WEEKDAYS = ['', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota', 'nedeľa'];

// ---------- hárky ----------

function getGroupsSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(GROUPS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(GROUPS_SHEET_NAME);
    sheet.getRange(1, 1, 1, GROUPS_HEADER.length).setValues([GROUPS_HEADER]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    // termíny ako obyčajný text, aby ich tabuľka neprepisovala na dátumy
    sheet.getRange('C:C').setNumberFormat('@');
  }
  return sheet;
}

function ensureOrdersGroupColumns_(orders) {
  var head = orders.getRange(1, ORD_COL_GROUP, 1, ORDERS_EXTRA_HEADER.length).getValues()[0];
  if (head.join('') === '') {
    orders.getRange(1, ORD_COL_GROUP, 1, ORDERS_EXTRA_HEADER.length)
      .setValues([ORDERS_EXTRA_HEADER]).setFontWeight('bold');
  }
}

// Spusti raz ručne z editora: založí hárok Skupiny a nové stĺpce v Objednávkach.
function vytvorHarokSkupiny() {
  getGroupsSheet_();
  ensureOrdersGroupColumns_(getOrdersSheet_());
}

// ---------- čítanie skupín ----------

function parseLessonDates_(cell) {
  if (cell instanceof Date) return [cell];
  var out = [];
  var re = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2})[:.](\d{2})/g, m;
  while ((m = re.exec(String(cell || ''))) !== null) {
    out.push(Utilities.parseDate(m[1] + '.' + m[2] + '.' + m[3] + ' ' + m[4] + ':' + m[5],
                                 SK_TZ, 'd.M.yyyy H:mm'));
  }
  out.sort(function (a, b) { return a - b; });
  return out;
}

function readGroups_() {
  var sheet = getGroupsSheet_();
  var last = sheet.getLastRow();
  var groups = {};
  if (last < 2) return groups;
  var rows = sheet.getRange(2, 1, last - 1, GROUPS_HEADER.length).getValues();
  rows.forEach(function (r, i) {
    var id = String(r[0] || '').trim();
    if (!id) return;
    groups[id] = {
      id: id,
      row: i + 2,
      course: String(r[1] || '').trim().toLowerCase(),
      lessons: parseLessonDates_(r[2]),
      schedule: String(r[3] || '').trim(),
      teacher: String(r[4] || '').trim(),
      link: String(r[5] || '').trim(),
      capacity: Number(r[6]) || 0,
      status: String(r[7] || '').trim().toLowerCase()
    };
  });
  return groups;
}

function countMembers_(ordersValues) {
  var counts = {};
  ordersValues.forEach(function (r) {
    var g = String(r[ORD_COL_GROUP - 1] || '').trim();
    if (g) counts[g] = (counts[g] || 0) + 1;
  });
  return counts;
}

function readOrders_(orders) {
  var last = orders.getLastRow();
  if (last < 2) return [];
  return orders.getRange(2, 1, last - 1, ORD_COL_INFO).getValues();
}

// ---------- zaradenie pri kúpe ----------

// Vyberie otvorenú skupinu kurzu s voľným miestom (najskôr začínajúcu).
// Volá sa pod zámkom z handleFulfill_. Vráti skupinu alebo null.
function assignGroup_(courseKey, orders) {
  var groups = readGroups_();
  var counts = countMembers_(readOrders_(orders));
  var best = null;
  for (var id in groups) {
    var g = groups[id];
    if (g.course !== courseKey || g.status !== GROUP_STATUS_OPEN) continue;
    if (g.capacity && (counts[id] || 0) >= g.capacity) continue;
    var start = g.lessons.length ? g.lessons[0].getTime() : Infinity;
    if (!best || start < best.start) best = { g: g, start: start };
  }
  if (!best) return null;
  var chosen = best.g;
  if (chosen.capacity && (counts[chosen.id] || 0) + 1 >= chosen.capacity) {
    getGroupsSheet_().getRange(chosen.row, 8).setValue(GROUP_STATUS_FULL);
  }
  return chosen;
}

// Počet lekcií skupiny, ktoré už majú byť sprístupnené.
function lessonsDue_(g, now) {
  var n = 0, ms = LESSON_UNLOCK_MINUTES_BEFORE * 60000;
  g.lessons.forEach(function (d) { if (d.getTime() - ms <= now.getTime()) n++; });
  return n;
}

// ---------- Drive ----------

function lessonFolders_(courseKey, cache) {
  if (cache[courseKey]) return cache[courseKey];
  var map = {};
  var rootId = DRIVE_FOLDERS[courseKey];
  if (rootId) {
    var it = DriveApp.getFolderById(rootId).getFolders();
    while (it.hasNext()) {
      var f = it.next();
      var m = /lekcia\s*(\d+)/i.exec(f.getName());
      if (m) map[Number(m[1])] = f;
    }
  }
  cache[courseKey] = map;
  return map;
}

// Sprístupní lekcie from+1..to jednému študentovi. Vráti zoznam problémov.
function shareLessons_(courseKey, email, from, to, cache) {
  var problems = [];
  var folders = lessonFolders_(courseKey, cache);
  for (var k = from + 1; k <= to; k++) {
    var f = folders[k];
    if (!f) { problems.push('chýba priečinok „Lekcia ' + k + '“ v kurze ' + courseKey); continue; }
    try { f.addViewer(email); }
    catch (e) { problems.push(email + ' – Lekcia ' + k + ': ' + e); }
  }
  return problems;
}

// ---------- texty ----------

function formatLesson_(d) {
  return SK_WEEKDAYS[Number(Utilities.formatDate(d, SK_TZ, 'u'))] + ' ' +
         Utilities.formatDate(d, SK_TZ, 'd. M. yyyy') + ' o ' + Utilities.formatDate(d, SK_TZ, 'H:mm');
}

// Riadky e-mailu o skupine (termíny, učiteľ, odkaz).
function groupLines_(g) {
  var lines = [];
  if (g.lessons.length) {
    lines.push('📅 TERMÍNY LEKCIÍ:');
    g.lessons.forEach(function (d, i) { lines.push((i + 1) + '. ' + formatLesson_(d)); });
    lines.push('');
  } else if (g.schedule) {
    lines.push('📅 ROZVRH: ' + g.schedule);
    lines.push('');
  }
  if (g.teacher) { lines.push('👩‍🏫 Učí: ' + g.teacher); lines.push(''); }
  if (g.link) {
    lines.push('👉 PRIPOJENIE NA ONLINE HODINU (rovnaký odkaz na všetky lekcie):');
    lines.push(g.link);
  } else {
    lines.push('👉 Odkaz na online hodinu ti pošleme e-mailom pred prvou hodinou.');
  }
  lines.push('');
  lines.push('📚 Pracovné listy sa ti sprístupnia na Google Drive postupne, vždy k danej lekcii. ' +
             'O každej ti príde e-mail. Otvor ich v Google účte s touto e-mailovou adresou.');
  lines.push('');
  return lines;
}

// ---------- hodinová kontrola (časový spúšťač) ----------

function skupinyKontrola() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    var now = new Date();
    var orders = getOrdersSheet_();
    ensureOrdersGroupColumns_(orders);
    var values = readOrders_(orders);
    var groups = readGroups_();
    var cache = {}, problems = [], missingLink = {};

    values.forEach(function (r, i) {
      var g = groups[String(r[ORD_COL_GROUP - 1] || '').trim()];
      if (!g) return;
      var row = i + 2;
      var email = String(r[ORD_COL_EMAIL - 1] || '').trim();
      var name = String(r[ORD_COL_NAME - 1] || '').trim() || 'študent';
      if (!email) return;

      // 1) lekcie
      var done = Number(r[ORD_COL_UNLOCKED - 1]) || 0;
      var due = lessonsDue_(g, now);
      if (due > done) {
        problems = problems.concat(shareLessons_(g.course, email, done, due, cache));
        var folders = lessonFolders_(g.course, cache);
        var newOnes = [];
        for (var k = done + 1; k <= due; k++) if (folders[k]) newOnes.push('Lekcia ' + k + ': ' + folders[k].getUrl());
        if (newOnes.length) {
          try {
            MailApp.sendEmail({
              to: email,
              subject: '📚 Slow Slovak – materiály k lekcii sú pripravené',
              body: 'Ahoj ' + name + ',\n\nmateriály k lekcii sú pripravené na Google Drive:\n\n' +
                    newOnes.join('\n') +
                    '\n\nOtvor ich v Google účte s touto e-mailovou adresou. Ak sa ti nedajú otvoriť, odpíš na tento e-mail.\n\nSlow Slovak',
              name: SENDER_NAME
            });
          } catch (e) { problems.push(email + ' – e-mail o lekcii: ' + e); }
        }
        orders.getRange(row, ORD_COL_UNLOCKED).setValue(due);
      }

      // 2) info pred prvou hodinou (termíny + odkaz)
      var info = String(r[ORD_COL_INFO - 1] || '');
      if (info.indexOf('odoslané') !== 0 && g.lessons.length &&
          now.getTime() >= g.lessons[0].getTime() - REMINDER_HOURS_BEFORE * 3600000) {
        if (!g.link) { missingLink[g.id] = true; return; }
        try {
          MailApp.sendEmail({
            to: email,
            subject: '🗓️ Slow Slovak – tvoja skupina začína',
            body: ['Ahoj ' + name + ',', '', 'posielame ti všetko potrebné k online hodinám.', '']
                    .concat(groupLines_(g)).concat(['Teším sa na teba!', 'Slow Slovak']).join('\n'),
            name: SENDER_NAME
          });
          orders.getRange(row, ORD_COL_INFO).setValue('odoslané ' + Utilities.formatDate(now, SK_TZ, 'd.M.yyyy H:mm'));
        } catch (e) { problems.push(email + ' – e-mail s odkazom: ' + e); }
      }
    });

    // balík PLUS: zadania úloh a konzultácia (Plus.gs)
    try { plusKontrola_(orders, groups, now, problems); }
    catch (e) { problems.push('Chyba pri spracovaní PLUS: ' + e); }

    var ids = Object.keys(missingLink);
    if (ids.length) {
      problems.push('Skupina ' + ids.join(', ') + ' začína do ' + REMINDER_HOURS_BEFORE +
                    ' h, ale nemá vyplnený „Odkaz na hodinu“. Študenti zatiaľ odkaz nedostali – doplň ho do hárku Skupiny.');
    }
    if (problems.length) notifyOwnerGroups_(problems);
    checkMailQuota_();
  } finally {
    lock.releaseLock();
  }
}

// Upozornenie pre majiteľa – rovnaký text najviac raz za 6 hodín (max. CacheService).
function notifyOwnerGroups_(problems) {
  var text = problems.join('\n');
  var key = 'grp_warn_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, text)).slice(0, 20);
  var cache = CacheService.getScriptCache();
  if (cache.get(key)) return;
  cache.put(key, '1', 6 * 3600);
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      '⚠️ Slow Slovak – skupiny potrebujú pozornosť', text);
  } catch (e) {}
}
