// =====================================================================
// Slow Slovak – BALÍK PLUS (opravované úlohy + osobná konzultácia)
//
// Študent s balíkom PLUS (Objednávky, stĺpec Balík = sasi:plus):
//   - po každej lekcii dostane e-mailom zadanie krátkej slohovej úlohy
//     a osobný odkaz na stránku slowslovak.sk/uloha.html#t=TOKEN,
//   - odovzdaná úloha sa zapíše do hárku „Úlohy PLUS“ a príde e-mail
//     majiteľovi (a učiteľke, ak je nastavená TEACHER_EMAIL). Opravu stačí
//     poslať ako odpoveď na tento e-mail – odpoveď ide priamo študentovi.
//   - po poslednej lekcii dostane odkaz na rezerváciu konzultácie,
//     po 14 dňoch pripomienku. Konzultáciu treba využiť do 30 dní.
//
// Voliteľné Script Properties:
//   PLUS_BOOKING_URL – odkaz na rezerváciu (Google Kalendár → Plánovanie stretnutí)
//   TEACHER_EMAIL    – kam posielať odovzdané úlohy okrem majiteľa
//
// Stav v hárku Objednávky:
//   K Úlohy PLUS (koľko zadaní bolo poslaných) | L Konzultácia PLUS (stav)
// Volá sa z skupinyKontrola() (Skupiny.gs) – žiadny ďalší spúšťač netreba.
// =====================================================================

var PLUS_PACKAGES = { 'sasi:plus': true };
var PLUS_TASK_AFTER_MINUTES = 90;      // zadanie príde 90 min po začiatku lekcie
var PLUS_CONSULT_DAYS = 30;            // konzultáciu treba využiť do 30 dní po poslednej lekcii
var PLUS_REMIND_AFTER_DAYS = 14;       // pripomienka rezervácie
var PLUS_FIX_WORKDAYS = 5;             // sľúbená lehota na opravu
var PLUS_TOKEN_DAYS = 60;              // platnosť odkazu na odovzdanie
var PLUS_MAX_SUBMITS = 3;              // max. odovzdaní jednej úlohy
var PLUS_MAX_CHARS = 4000;
var PLUS_TASK_URL = 'https://slowslovak.sk/uloha.html';
var PLUS_SHEET_NAME = 'Úlohy PLUS';
var ORD_COL_PLUS_TASKS = 11, ORD_COL_PLUS_CONSULT = 12;

// Zadania slohových úloh: index 0 = po 1. lekcii atď.
var PLUS_TASKS = {
  sasi: [
    { title: 'Môj bežný deň',
      text: 'Opíšte svoje bežné ráno a večer v 5 – 8 vetách. Použite aspoň 5 slovies so „sa“ ' +
            '(budiť sa, umývať sa, obliekať sa, česať sa, sprchovať sa…). Pozor na druhé miesto vo vete! ' +
            'Aspoň v jednej vete urobte to isté niekomu inému (napr. Budím dcéru.).' },
    { title: 'Čo ma teší a čo ma hnevá',
      text: 'Napíšte 5 – 8 viet o tom, čo vás na Slovensku teší, čo vás hnevá, čoho sa bojíte a čo sa vám páči. ' +
            'Použite slovesá tešiť sa, hnevať sa, báť sa, páčiť sa, smiať sa, ponáhľať sa. ' +
            'Skúste aj dvojicu: Teší ma… / Teším sa…' },
    { title: 'Ako sa mám',
      text: 'Napíšte kamarátovi krátky e-mail (5 – 8 viet): ako sa máte, kde sa vo vašom meste dá dobre najesť, ' +
            'ako sa dostanete do práce alebo do školy, kedy sa cítite dobre a s kým sa rád(a) rozprávate. ' +
            'Použite mať sa, dať sa, dostať sa, cítiť sa a aspoň jedno sloveso bez „sa“ (mať, dať, dostať).' },
    { title: 'Môj ideálny voľný deň',
      text: 'Opíšte svoj ideálny voľný deň v 5 – 8 vetách. Použite aspoň 5 slovies so „si“ ' +
            '(dať si, sadnúť si, oddýchnuť si, pozrieť si, kúpiť si, ľahnúť si…) a aspoň 2 slovesá so „sa“. ' +
            'Napíšte aspoň jednu vetu v minulom čase (Minulý víkend som si…).' }
  ]
};

// ---------- token (osobný odkaz na odovzdanie) ----------

function plusB64_(x) { return Utilities.base64EncodeWebSafe(x).replace(/=+$/, ''); }

function plusSign_(payload) {
  var secret = PropertiesService.getScriptProperties().getProperty('UNSUBSCRIBE_SECRET');
  if (!secret) throw new Error('Chýba Script Property UNSUBSCRIBE_SECRET.');
  return plusB64_(Utilities.computeHmacSha256Signature('plushw|' + payload, secret));
}

function buildPlusTaskLink_(email, groupId, n) {
  var exp = Date.now() + PLUS_TOKEN_DAYS * 24 * 3600 * 1000;
  var payload = [String(email).toLowerCase().trim(), groupId, n, exp].join('|');
  return PLUS_TASK_URL + '#t=' + plusB64_(Utilities.newBlob(payload).getBytes()) + '.' + plusSign_(payload);
}

// vráti { ok, email, group, n, reason }
function verifyPlusToken_(token) {
  token = String(token || '');
  if (token.length > 700 || token.indexOf('.') === -1) return { ok: false, reason: 'invalid' };
  var parts = token.split('.'), payload;
  try {
    var pad = parts[0] + '==='.slice((parts[0].length + 3) % 4);
    payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(pad)).getDataAsString();
  } catch (e) { return { ok: false, reason: 'invalid' }; }
  var expected = plusSign_(payload);
  if (expected.length !== parts[1].length) return { ok: false, reason: 'invalid' };
  var diff = 0;
  for (var i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts[1].charCodeAt(i);
  if (diff !== 0) return { ok: false, reason: 'invalid' };
  var b = payload.split('|');
  // presne "email|skupina|n|expirácia", n a expirácia musia byť čísla
  if (b.length !== 4 || b[0].indexOf('@') === -1 || !/^\d{1,2}$/.test(b[2]) || !/^\d{13}$/.test(b[3])) {
    return { ok: false, reason: 'invalid' };
  }
  if (Number(b[3]) < Date.now()) return { ok: false, reason: 'expired' };
  return { ok: true, email: b[0], group: b[1], n: Number(b[2]) };
}

function plusTaskFor_(groupId, n) {
  var g = readGroups_()[groupId];
  var list = g ? PLUS_TASKS[g.course] : null;
  return (list && list[n - 1]) ? list[n - 1] : null;
}

// ---------- hárok s úlohami ----------

function getPlusSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sh = ss.getSheetByName(PLUS_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(PLUS_SHEET_NAME);
    sh.getRange(1, 1, 1, 8).setValues([['Odovzdané', 'E-mail', 'Skupina', 'Úloha č.', 'Názov', 'Text',
                                         'Opravené', 'Poznámka']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(6, 500);
  }
  return sh;
}

function plusSubmitCount_(sh, email, groupId, n) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  return sh.getRange(2, 2, last - 1, 3).getValues().filter(function (r) {
    return String(r[0]).toLowerCase() === email && String(r[1]) === groupId && Number(r[2]) === n;
  }).length;
}

// ---------- doPost: plus_task_get / plus_task_submit ----------

function handlePlusTaskGet_(data) {
  var t = verifyPlusToken_(data.token);
  if (!t.ok) return json_({ status: 'error', reason: t.reason });
  var task = plusTaskFor_(t.group, t.n);
  if (!task) return json_({ status: 'error', reason: 'invalid' });
  var count = plusSubmitCount_(getPlusSheet_(), t.email, t.group, t.n);
  return json_({ status: 'ok', n: t.n, title: task.title, text: task.text,
                 submitted: count, maxSubmits: PLUS_MAX_SUBMITS, maxChars: PLUS_MAX_CHARS });
}

function handlePlusTaskSubmit_(data, lock) {
  var t = verifyPlusToken_(data.token);
  if (!t.ok) return json_({ status: 'error', reason: t.reason });
  var task = plusTaskFor_(t.group, t.n);
  if (!task) return json_({ status: 'error', reason: 'invalid' });
  var text = String(data.text || '').trim();
  if (text.length < 20) return json_({ status: 'error', reason: 'short' });
  if (text.length > PLUS_MAX_CHARS) return json_({ status: 'error', reason: 'long' });

  lock.waitLock(10000);
  var sh = getPlusSheet_();
  var count = plusSubmitCount_(sh, t.email, t.group, t.n);
  if (count >= PLUS_MAX_SUBMITS) return json_({ status: 'error', reason: 'limit' });
  // vzorec v texte nechceme spúšťať v tabuľke
  var safe = /^[=+\-@]/.test(text) ? "'" + text : text;
  sh.appendRow([new Date(), sheetSafe_(t.email), t.group, t.n, task.title, safe, '', count ? 'opravená verzia č. ' + (count + 1) : '']);
  SpreadsheetApp.flush();

  var props = PropertiesService.getScriptProperties();
  var to = [Session.getEffectiveUser().getEmail()];
  var teacher = String(props.getProperty('TEACHER_EMAIL') || '').trim();
  if (teacher) to.push(teacher);
  try {
    MailApp.sendEmail({
      to: to.join(','),
      replyTo: t.email,
      subject: '✍️ Úloha PLUS č. ' + t.n + ' – ' + t.email + ' (' + t.group + ')',
      body: 'Študent ' + t.email + ' zo skupiny ' + t.group + ' odovzdal úlohu č. ' + t.n + ' „' + task.title + '“' +
            (count ? ' (opravená verzia č. ' + (count + 1) + ')' : '') + '.\n\n' +
            '--- TEXT ---\n' + text + '\n--- KONIEC ---\n\n' +
            'Opravu pošli ako ODPOVEĎ na tento e-mail – príde priamo študentovi. ' +
            'Sľúbili sme opravu do ' + PLUS_FIX_WORKDAYS + ' pracovných dní. ' +
            'Potom do hárku „' + PLUS_SHEET_NAME + '“ zapíš do stĺpca Opravené dátum.',
      name: SENDER_NAME
    });
    MailApp.sendEmail({
      to: t.email,
      subject: '✅ Slow Slovak – úlohu č. ' + t.n + ' sme dostali',
      body: 'Ahoj,\n\ntvoju úlohu „' + task.title + '“ sme dostali. Opravenú ti ju pošleme e-mailom do ' +
            PLUS_FIX_WORKDAYS + ' pracovných dní.\n\nTvoj text:\n\n' + text + '\n\nSlow Slovak',
      name: SENDER_NAME
    });
  } catch (e) {
    notifyOwnerGroups_(['Úloha PLUS od ' + t.email + ' je v hárku, ale e-mail sa nepodarilo poslať: ' + e]);
  }
  checkMailQuota_();
  return json_({ status: 'ok', submitted: count + 1, maxSubmits: PLUS_MAX_SUBMITS });
}

// ---------- hodinová kontrola (volá skupinyKontrola) ----------

function ensureOrdersPlusColumns_(orders) {
  var head = orders.getRange(1, ORD_COL_PLUS_TASKS, 1, 2).getValues()[0];
  if (head.join('') === '') {
    orders.getRange(1, ORD_COL_PLUS_TASKS, 1, 2).setValues([['Úlohy PLUS', 'Konzultácia PLUS']]).setFontWeight('bold');
  }
}

function plusKontrola_(orders, groups, now, problems) {
  ensureOrdersPlusColumns_(orders);
  var last = orders.getLastRow();
  if (last < 2) return;
  var values = orders.getRange(2, 1, last - 1, ORD_COL_PLUS_CONSULT).getValues();
  var booking = String(PropertiesService.getScriptProperties().getProperty('PLUS_BOOKING_URL') || '').trim();
  var noBooking = false;

  values.forEach(function (r, i) {
    if (!PLUS_PACKAGES[String(r[4] || '').trim()]) return;
    var g = groups[String(r[ORD_COL_GROUP - 1] || '').trim()];
    if (!g || !g.lessons.length) return;
    var email = String(r[ORD_COL_EMAIL - 1] || '').trim();
    if (!email) return;
    var name = String(r[ORD_COL_NAME - 1] || '').trim() || 'študent';
    var row = i + 2;
    var tasks = PLUS_TASKS[g.course] || [];

    // 1) zadania po lekciách
    var sent = Number(r[ORD_COL_PLUS_TASKS - 1]) || 0;
    var due = 0;
    g.lessons.forEach(function (d) {
      if (d.getTime() + PLUS_TASK_AFTER_MINUTES * 60000 <= now.getTime()) due++;
    });
    due = Math.min(due, tasks.length);
    // študent, ktorý sa pridal neskôr, dostane len posledné zadanie, nie všetky naraz
    if (due > sent) {
      var n = due, t = tasks[n - 1];
      try {
        MailApp.sendEmail({
          to: email,
          subject: '✍️ Slow Slovak PLUS – úloha č. ' + n + ': ' + t.title,
          body: 'Ahoj ' + name + ',\n\nďakujeme za dnešnú lekciu! Ako študent(ka) s balíkom PLUS máš ' +
                'krátku slohovú úlohu, ktorú ti osobne opravíme.\n\n' +
                '✍️ ÚLOHA č. ' + n + ': ' + t.title + '\n' + t.text + '\n\n' +
                '👉 Odovzdaj ju tu (osobný odkaz, neposielaj ho ďalej):\n' + buildPlusTaskLink_(email, g.id, n) + '\n\n' +
                'Opravenú ti ju pošleme e-mailom do ' + PLUS_FIX_WORKDAYS + ' pracovných dní od odovzdania. ' +
                'Bežné cvičenia z pracovného zošita si skontroluj podľa kľúča na konci PDF.\n\nSlow Slovak',
          name: SENDER_NAME
        });
        orders.getRange(row, ORD_COL_PLUS_TASKS).setValue(due);
      } catch (e) { problems.push(email + ' – e-mail s úlohou PLUS: ' + e); }
    }

    // 2) konzultácia po poslednej lekcii
    var lastLesson = g.lessons[g.lessons.length - 1].getTime() + PLUS_TASK_AFTER_MINUTES * 60000;
    if (now.getTime() < lastLesson) return;
    var state = String(r[ORD_COL_PLUS_CONSULT - 1] || '');
    var until = Utilities.formatDate(new Date(lastLesson + PLUS_CONSULT_DAYS * 86400000), SK_TZ, 'd. M. yyyy');
    var stamp = Utilities.formatDate(now, SK_TZ, 'd.M.yyyy');
    var bookLines = booking
      ? '👉 Termín si rezervuj tu (vyber si z voľných časov):\n' + booking
      : '👉 Odpíš na tento e-mail, kedy sa ti to hodí, a navrhneme ti termín.';
    if (!state) {
      try {
        MailApp.sendEmail({
          to: email,
          subject: '🎓 Slow Slovak PLUS – rezervuj si osobnú konzultáciu',
          body: 'Ahoj ' + name + ',\n\nkurz je za nami – ďakujeme! V balíku PLUS ťa ešte čaká ' +
                '30-minútová osobná konzultácia online. Prejdeme tvoje chyby z úloh a odpovieme na otázky, ' +
                'na ktoré v skupine nebol čas.\n\n' + bookLines + '\n\n' +
                'Konzultáciu treba využiť do ' + until + '.\n\nSlow Slovak',
          name: SENDER_NAME
        });
        orders.getRange(row, ORD_COL_PLUS_CONSULT).setValue('odkaz ' + stamp);
        if (!booking) noBooking = true;
      } catch (e) { problems.push(email + ' – e-mail o konzultácii: ' + e); }
    } else if (state.indexOf('odkaz') === 0 &&
               now.getTime() >= lastLesson + PLUS_REMIND_AFTER_DAYS * 86400000) {
      try {
        MailApp.sendEmail({
          to: email,
          subject: '⏰ Slow Slovak PLUS – nezabudni na konzultáciu',
          body: 'Ahoj ' + name + ',\n\nak si si ešte nerezervoval(a) osobnú konzultáciu, je na to čas ' +
                'do ' + until + '. Ak už termín máš, tento e-mail pokojne ignoruj.\n\n' + bookLines + '\n\nSlow Slovak',
          name: SENDER_NAME
        });
        orders.getRange(row, ORD_COL_PLUS_CONSULT).setValue('pripomenuté ' + stamp);
        if (!booking) noBooking = true;
      } catch (e) { problems.push(email + ' – pripomienka konzultácie: ' + e); }
    }
  });

  if (noBooking) {
    problems.push('Študentom PLUS sa posiela ponuka konzultácie, ale chýba Script Property PLUS_BOOKING_URL. ' +
                  'Študenti dostali text „odpíš na tento e-mail“ – dohodni termín s nimi ručne.');
  }
}

// Počet predaných PLUS (pre e-mail majiteľovi pri kúpe).
function countPlusOrders_(orders) {
  var last = orders.getLastRow();
  if (last < 2) return 0;
  return orders.getRange(2, 5, last - 1, 1).getValues().filter(function (r) {
    return PLUS_PACKAGES[String(r[0] || '').trim()];
  }).length;
}
