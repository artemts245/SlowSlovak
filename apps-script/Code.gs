// =====================================================================
// Slow Slovak – Google Apps Script backend
// Tento súbor je len záloha / verziovanie. Skutočný kód beží v Apps Script
// editore – po úprave ho tam skopíruj a urob "Deploy → Manage deployments
// → Edit → New version" (URL webovej aplikácie ostane rovnaká).
//
// Potrebné Script Properties (Project Settings → Script Properties):
//   STRIPE_SECRET_KEY   – ideálne restricted key s právom čítať Checkout Sessions
//   UNSUBSCRIBE_SECRET  – náhodný dlhý reťazec
// =====================================================================

var SENDER_NAME = "Slow Slovak";
var SPREADSHEET_ID = "1DNZPFHPzCAf-i_LH1QC_EEze6Wq4O6cgGyi6ulVhAps";
var ORDERS_SHEET_NAME = "Objednávky";
var WAITLIST_SHEET_NAME = "Zaradení";

// Stripe Payment Link ID -> balík (jeden odkaz na každý balík).
// ID nájdeš v Stripe Dashboard → Payment Links (začína "plink_").
// Pozor: testovacie a ostré odkazy majú rôzne ID.
// minCents: najnižšia suma (v centoch, EUR), pri ktorej sa kurz doručí automaticky –
// polovica ceny. Chráni pred omylom v Stripe (promokód na 100 %, „zákazník si zvolí cenu“).
// Nižšiu platbu systém nedoručí a pošle e-mail majiteľovi. Pri zmene cien uprav aj toto.
var PAYMENT_LINKS = {
  // ostré
  'plink_1UlEdODY5sjV5dD9opkuvUD8': { pkg: 'prvapomoc:minikurz', minCents: 1200 },  // 24 €
  'plink_1UhadRDY5sjV5dD9inFqJYBE': { pkg: 'sasi:basic',         minCents: 4400 },  // 89 €
  'plink_1UlEZODY5sjV5dD9o6FKukLJ': { pkg: 'sasi:plus',          minCents: 5900 },  // 119 €
  'plink_1UlEahDY5sjV5dD9hNL6LqNS': { pkg: 'b1:standard',        minCents: 4900 },  // 99 €
  'plink_1UlEbhDY5sjV5dD9nc3Il6WF': { pkg: 'b1:a2sim',           minCents: 700 },   // 15 €
  // DOČASNÉ – testovací odkaz za 1 € (22. 12. 2026), po skúšobnom nákupe odstrániť a odkaz v Stripe deaktivovať
  'plink_1UpTtHDY5sjV5dD9gy1KB3aq': { pkg: 'b1:a2sim',           minCents: 100 }    // 1 € TEST
};

// Obsah e-mailu po zaplatení pre každý balík.
// zoom / materials: odkazy, ktoré študent dostane; null = riadok sa vynechá.
// driveFolderId: priečinok, ktorý sa po zaplatení zdieľa na e-mail kupujúceho (len čítanie).
var DRIVE_FOLDERS = {
  prvapomoc: '1eLeEN9XEe84maurYZ3DjSNSPl24r89_Z',
  sasi: '1pW5jfKyxIUxCJyW7EenUMxwtHQUuquLA',
  sasiPlus: '1RsJ2vTyLfVPA-AYzc0LqTWjVwVBYveeq',
  b1: '1QHMRGrTLZXz9d-uaEG1uDebin2c_YLyl'
};
var PACKAGES = {
  'prvapomoc:minikurz': {
    courseKey: 'prvapomoc',
    course: 'Slovenská prvá pomoc (Minikurz)',
    intro: 'ďakujem ti za kúpu minikurzu Slovenská prvá pomoc! Všetko máš k dispozícii hneď.',
    zoom: null,
    materials: 'https://drive.google.com/drive/folders/1eLeEN9XEe84maurYZ3DjSNSPl24r89_Z',
    driveFolderId: '1eLeEN9XEe84maurYZ3DjSNSPl24r89_Z',
    extra: 'Nájdeš tam 12 krátkych videí a PDF učebnicu s cvičeniami a kľúčom. Priečinok sme zdieľali na tento e-mail – otvor ho, keď si prihlásený(á) do Google účtu s touto adresou. Ak nemáš Google účet alebo sa ti priečinok neotvorí, odpíš na tento e-mail a pomôžeme ti.',
    outro: 'Prajem ti veľa „aha“ momentov!'
  },
  'sasi:basic': {
    courseKey: 'sasi',
    course: 'Záhada menom SA a SI – Základný balík',
    intro: 'ďakujem ti za prihlásenie do kurzu Záhada menom SA a SI!',
    zoom: null,
    materials: null,
    groupCourse: true,   // zaradí sa do skupiny (Skupiny.gs)
    extra: 'Kurz má 4 živé online lekcie v malej skupine.',
    outro: 'Teším sa na teba na hodine!'
  },
  'sasi:plus': {
    courseKey: 'sasi',
    course: 'Záhada menom SA a SI – Balík PLUS',
    intro: 'ďakujem ti za prihlásenie do kurzu Záhada menom SA a SI (Balík PLUS)!',
    zoom: null,
    materials: null,
    groupCourse: true,
    extra: 'Kurz má 4 živé online lekcie v malej skupine. V balíku PLUS máš navyše:\n' +
           '✍️ 4 krátke slohové úlohy, ktoré ti osobne opravíme – zadanie a odkaz na odovzdanie ti prídu e-mailom po každej lekcii, opravu pošleme do 5 pracovných dní.\n' +
           '🎓 30-minútovú osobnú konzultáciu online – odkaz na rezerváciu termínu ti príde po poslednej lekcii, využiť ju môžeš do 30 dní po kurze.',
    outro: 'Teším sa na teba na hodine!'
  },
  'b1:standard': {
    courseKey: 'b1',
    course: 'Ťažké témy B1 – Skupinový kurz',
    intro: 'ďakujem ti za prihlásenie do skupinového kurzu Ťažké témy B1!',
    zoom: null,
    materials: null,
    groupCourse: true,
    extra: 'Kurz má 5 živých online lekcií v malej skupine.',
    outro: 'Teším sa na teba na hodine!'
  },
  'b1:a2sim': {
    courseKey: 'b1',
    course: 'Simulátor a príprava na skúšku A2',
    intro: 'ďakujem ti za kúpu Simulátora a prípravy na skúšku A2!',
    zoom: null,
    materials: null,
    examA2: true,   // e-mail obsahuje osobný odkaz na test A2 (ExamA2.gs)
    extra: 'Test má 4 časti ako na skúške: počúvanie, čítanie, gramatiku a slovnú zásobu (77 úloh). Hneď po odoslaní uvidíš výsledok, správne odpovede a vysvetlenia. Test môžeš robiť opakovane.',
    outro: 'Držím ti palce na skúške!'
  }
};

var ALLOWED_TOPICS = [
  'Všetky pripravované kurzy',
  'Skloňovanie bez bolesti',
  'Príprava na skúšku A2',
  'Chyby rusky a ukrajinsky hovoriacich',
  'Slovenská prvá pomoc (Minikurz)',
  'Záhada menom SA a SI',
  'Ťažké témy B1 / Príprava A2+'
];

var WAITLIST_MAX_PER_HOUR = 30;     // globálny strop e-mailov z čakacej listiny
var WAITLIST_MAX_PER_DAY = 40;      // a za deň – denný limit Gmailu je ~100 e-mailov
var WAITLIST_MAIL_RESERVE = 40;     // pod túto rezervu sa e-maily z čakacej listiny neposielajú (ostanú pre nákupy)
var ERROR_MAIL_COOLDOWN_SEC = 600;  // najviac 1 chybový e-mail za 10 minút
var MAIL_QUOTA_WARN_BELOW = 20;     // upozornenie, keď zostáva menej e-mailov na deň

// ==========================================
// 1. GET – zrušenie odberu (dvojkrokové, aby ho nespustili e-mailové skenery)
// ==========================================
function doGet(e) {
  try {
    var params = e && e.parameter ? e.parameter : {};

    if (params.action === 'unsubscribe') {
      var targetEmail = String(params.email || '').trim().toLowerCase();
      var token = String(params.token || '');

      if (!targetEmail || !verifyUnsubscribeToken_(targetEmail, token)) {
        return ContentService.createTextOutput("Neplatný alebo chýbajúci overovací odkaz.");
      }

      var safeEmail = escapeHtml_(targetEmail);

      // Krok 1: len potvrdzovacia stránka, nič sa nemaže
      if (params.confirm !== '1') {
        var confirmUrl = ScriptApp.getService().getUrl() +
          "?action=unsubscribe&confirm=1&email=" + encodeURIComponent(targetEmail) +
          "&token=" + encodeURIComponent(token);
        return HtmlService.createHtmlOutput(
          "<html><body style='font-family: Arial, sans-serif; text-align: center; padding-top: 50px;'>" +
          "<h2 style='color: #1E1B4B;'>Zrušiť odber?</h2>" +
          "<p>Naozaj chceš odhlásiť adresu <b>" + safeEmail + "</b> z čakacej listiny Slow Slovak?</p>" +
          "<p><a href='" + escapeHtml_(confirmUrl) + "' target='_top' " +
          "style='display:inline-block;padding:12px 24px;background:#D95D39;color:#fff;border-radius:10px;text-decoration:none;'>" +
          "Áno, odhlásiť</a></p>" +
          "</body></html>"
        );
      }

      // Krok 2: potvrdené – vymazanie z tabuľky
      var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(WAITLIST_SHEET_NAME);
      if (sheet) {
        var data = sheet.getDataRange().getValues();
        for (var i = data.length - 1; i >= 1; i--) {
          var rowEmail = String(data[i][1] || '').trim().toLowerCase();
          if (rowEmail === targetEmail) {
            sheet.deleteRow(i + 1);
          }
        }
      }

      return HtmlService.createHtmlOutput(
        "<html><body style='font-family: Arial, sans-serif; text-align: center; padding-top: 50px;'>" +
        "<h2 style='color: #1E1B4B;'>Zrušenie odberu úspešné</h2>" +
        "<p>Tvoja e-mailová adresa <b>" + safeEmail + "</b> bola odstránená z našej čakacej listiny.</p>" +
        "<p><a href='https://slowslovak.sk/' target='_top' style='color: #D95D39;'>Prejsť na web Slow Slovak</a></p>" +
        "</body></html>"
      );
    }

    return ContentService.createTextOutput("Slow Slovak webhook beží.");

  } catch (err) {
    console.error(err);
    return ContentService.createTextOutput("Nastala chyba. Skús to prosím neskôr.");
  }
}

// ==========================================
// 2. POST – overenie platby, doručenie kurzu, čakacia listina
// ==========================================
function doPost(e) {
  var lock = LockService.getScriptLock();
  var type = '(neznámy)';
  try {
    var rawContents = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(rawContents);
    type = String(data.type || 'fulfill');
    Logger.log("POST type=" + type); // bez osobných údajov

    // ------------------------------------------
    // 2A. Len overenie, či je session zaplatená
    // ------------------------------------------
    if (type === 'verify_payment') {
      var check = verifyStripeSession_(
        String(data.sessionId || '').trim(),
        String(data.orderId || '').trim()
      );
      return json_({ paid: check.ok, reason: check.ok ? null : check.reason });
    }

    // ------------------------------------------
    // 2B. Čakacia listina
    // ------------------------------------------
    if (type === 'waitlist') {
      return handleWaitlist_(data, lock);
    }

    // ------------------------------------------
    // 2C. Doručenie kurzu po platbe ('fulfill' alebo starý formát bez type)
    // Všetko dôležité (e-mail, kurz) sa berie zo Stripe, NIE z požiadavky.
    // ------------------------------------------
    if (type === 'fulfill') {
      return handleFulfill_(data, lock);
    }

    // ------------------------------------------
    // 2D. Platený test A2 (ExamA2.gs) – prístup len s podpísaným odkazom
    // ------------------------------------------
    if (type === 'exam_get') {
      return handleExamGet_(data);
    }
    if (type === 'exam_submit') {
      return handleExamSubmit_(data, lock);
    }

    // 2E. Úlohy balíka PLUS (Plus.gs) – prístup len s podpísaným odkazom
    if (type === 'plus_task_get') {
      return handlePlusTaskGet_(data);
    }
    if (type === 'plus_task_submit') {
      return handlePlusTaskSubmit_(data, lock);
    }

    return json_({ status: 'error' });

  } catch (err) {
    console.error(err);
    notifyOwnerOfError_(err, type);
    return json_({ status: 'error' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function handleFulfill_(data, lock) {
  var sessionId = String(data.sessionId || '').trim().slice(0, 255);
  var orderId = String(data.orderId || '').trim().slice(0, 60);

  var v = verifyStripeSession_(sessionId, orderId);
  if (!v.ok) {
    Logger.log('Platba neoverená: ' + v.reason);
    if (v.reason === 'amount_too_low') notifyOwnerLowAmount_(sessionId, v);
    return json_({ status: 'error', reason: v.reason });
  }

  lock.waitLock(10000);

  // Trvalá ochrana proti opakovanému použitiu toho istého sessionId
  var orders = getOrdersSheet_();
  var lastRow = orders.getLastRow();
  if (lastRow >= 2) {
    var usedIds = orders.getRange(2, 2, lastRow - 1, 1).getValues();
    for (var i = 0; i < usedIds.length; i++) {
      if (usedIds[i][0] === sessionId) {
        // bez mena a e-mailu – kto pozná len sessionId, nemá sa dozvedieť, kto platil
        // (web pri opakovanom načítaní použije údaje uložené v prehliadači kupujúceho)
        return json_({ status: 'duplicate' });
      }
    }
  }

  orders.appendRow([new Date(), sessionId, sheetSafe_(v.email), sheetSafe_(v.name),
                    link_pkg_(v), v.product.course, v.amount]);
  SpreadsheetApp.flush();

  // Skupinový kurz: zaradenie do otvorenej skupiny (Skupiny.gs)
  var group = null, groupProblems = [];
  if (v.product.groupCourse) {
    try {
      var orderRow = orders.getLastRow();
      ensureOrdersGroupColumns_(orders);
      group = assignGroup_(v.product.courseKey, orders);
      if (group) {
        var now = new Date();
        var due = lessonsDue_(group, now);
        groupProblems = shareLessons_(group.course, v.email, 0, due, {});
        var info = (group.link && group.lessons.length &&
                    now.getTime() >= group.lessons[0].getTime() - REMINDER_HOURS_BEFORE * 3600000)
                   ? 'odoslané pri kúpe' : '';
        orders.getRange(orderRow, ORD_COL_GROUP, 1, 3).setValues([[group.id, due, info]]);
      }
    } catch (gErr) {
      group = null;
      groupProblems.push('Chyba pri zaraďovaní do skupiny: ' + gErr);
    }
  }

  // Minikurz: priečinok s materiálmi sa hneď zdieľa na e-mail kupujúceho.
  // (Skupinové kurzy sa sprístupňujú postupne podľa lekcií – rieši sa zvlášť.)
  var shareProblem = null;
  if (v.product.driveFolderId) {
    try {
      DriveApp.getFolderById(v.product.driveFolderId).addViewer(v.email);
    } catch (shareErr) {
      shareProblem = String(shareErr);
    }
  }

  MailApp.sendEmail({
    to: v.email,
    subject: 'Slow Slovak: prístup ku kurzu ' + v.product.course,
    body: buildBody_(v.name || 'študent', v.product, v.email, group),
    name: SENDER_NAME
  });

  // Notifikácia pre majiteľa (namiesto Web3Forms z prehliadača)
  try {
    MailApp.sendEmail(
      Session.getEffectiveUser().getEmail(),
      '🎉 Nová platba: ' + v.product.course,
      'Študent ' + (v.name || '(bez mena)') + ' (' + v.email + ') zaplatil za kurz: ' +
        v.product.course + '\nSuma: ' + v.amount + '\nStripe session: ' + sessionId +
        (shareProblem ? '\n\n⚠️ Priečinok sa NEPODARILO zdieľať automaticky (' + shareProblem +
          '). Zdieľaj ho ručne alebo pošli študentovi materiály inak.' : '') +
        (v.product.groupCourse ? (group ? '\nSkupina: ' + group.id
          : '\n\n⚠️ Pre tento kurz nie je žiadna otvorená skupina s voľným miestom. Pridaj skupinu do hárku Skupiny ' +
            'a zapíš jej ID do stĺpca „Skupina“ pri tejto objednávke – termíny a materiály potom študentovi prídu automaticky.') : '') +
        (groupProblems.length ? '\n\n⚠️ ' + groupProblems.join('\n⚠️ ') : '') +
        (PLUS_PACKAGES[link_pkg_(v)] ? '\n\nPLUS predaných spolu: ' + countPlusOrders_(orders) +
          '. Limit na platobnom odkaze v Stripe je 6 platieb – keď sa minú, odkaz prestane fungovať. ' +
          'Pred ďalším behom kurzu limit zvýš (Payment links → PLUS → Edit → limit).' : '')
    );
  } catch (ex) {}

  checkMailQuota_();
  return json_({ status: 'ok', name: v.name, email: v.email, course: v.product.course });
}

function handleWaitlist_(data, lock) {
  var waitlistEmail = String(data.email || '').trim();
  // "|" je oddeľovač v podpísaných odkazoch – v adrese ho nepripúšťame
  if (waitlistEmail.length > 200 || !/^[^\s@<>"'|]+@[^\s@<>"'|]+\.[^\s@<>"'|]+$/.test(waitlistEmail)) {
    return json_({ status: 'error', reason: 'invalid_email' });
  }

  // Téma len zo zoznamu – žiadny vlastný text v odosielanom e-maile
  var topic = String(data.topic || '').replace(/^Vybraná téma:\s*/, '').trim();
  if (ALLOWED_TOPICS.indexOf(topic) === -1) topic = ALLOWED_TOPICS[0];

  lock.waitLock(10000);

  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(WAITLIST_SHEET_NAME);
  if (!sheet) throw new Error('Chýba hárok ' + WAITLIST_SHEET_NAME);

  var rows = sheet.getDataRange().getValues();
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][1]).trim().toLowerCase() === waitlistEmail.toLowerCase()) {
      // Už je zapísaný – znovu mu nič neposielame
      return json_({ status: 'ok', type: 'waitlist' });
    }
  }

  // Globálny strop, aby sa endpoint nedal použiť na rozosielanie spamu
  // a denný strop + rezerva denného limitu e-mailov pre potvrdenia nákupov
  var cache = CacheService.getScriptCache();
  var count = Number(cache.get('waitlist_count') || 0);
  var props = PropertiesService.getScriptProperties();
  var today = Utilities.formatDate(new Date(), 'Europe/Bratislava', 'yyyy-MM-dd');
  var day = String(props.getProperty('WAITLIST_DAY') || '').split(':');
  var dayCount = day[0] === today ? Number(day[1]) || 0 : 0;
  if (count >= WAITLIST_MAX_PER_HOUR || dayCount >= WAITLIST_MAX_PER_DAY ||
      MailApp.getRemainingDailyQuota() < WAITLIST_MAIL_RESERVE) {
    return json_({ status: 'ok', type: 'waitlist' });
  }
  cache.put('waitlist_count', String(count + 1), 3600);
  props.setProperty('WAITLIST_DAY', today + ':' + (dayCount + 1));

  sheet.appendRow([new Date(), sheetSafe_(waitlistEmail), topic]);

  var unsubLink = buildUnsubscribeLink_(waitlistEmail);
  MailApp.sendEmail({
    to: waitlistEmail,
    subject: 'Slow Slovak: si na čakacej listine',
    body: 'Ahoj,\n\nďakujem ti za záujem! Tvoj e-mail ' + waitlistEmail +
      ' sme zaregistrovali na čakaciu listinu pre tému: ' + topic + '.\n\n' +
      'Hneď ako kurz oficiálne spustíme, dáme ti vedieť ako prvému.\n\n' +
      'Ak sa chceš kedykoľvek odhlásiť z odoberania noviniek, klikni sem:\n' + unsubLink +
      '\n\nS pozdravom,\nSlow Slovak',
    name: SENDER_NAME
  });

  return json_({ status: 'ok', type: 'waitlist' });
}

// ==========================================
// OVERENIE PLATBY CEZ STRIPE API
// ==========================================
function verifyStripeSession_(sessionId, expectedOrderId) {
  if (!sessionId || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    return { ok: false, reason: 'invalid_session_id' };
  }

  var secretKey = PropertiesService.getScriptProperties().getProperty('STRIPE_SECRET_KEY');
  if (!secretKey) {
    return { ok: false, reason: 'server_not_configured' };
  }

  try {
    var response = UrlFetchApp.fetch(
      'https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(sessionId),
      {
        method: 'get',
        headers: { Authorization: 'Bearer ' + secretKey },
        muteHttpExceptions: true
      }
    );

    if (response.getResponseCode() !== 200) {
      return { ok: false, reason: 'stripe_api_error' };
    }

    var session = JSON.parse(response.getContentText());

    if (session.payment_status !== 'paid') {
      return { ok: false, reason: 'not_paid' };
    }

    // Ak frontend poslal orderId, musí sedieť (chýbajúce orderId v session = nesúlad)
    if (expectedOrderId && session.client_reference_id !== expectedOrderId) {
      return { ok: false, reason: 'order_id_mismatch' };
    }

    // Kurz určuje Stripe (podľa Payment Linku), nie prehliadač
    var link = PAYMENT_LINKS[session.payment_link];
    var product = link && PACKAGES[link.pkg];
    if (!product) {
      return { ok: false, reason: 'unknown_product' };
    }

    var details = session.customer_details || {};
    var email = String(details.email || session.customer_email || '').trim();
    if (!email) {
      return { ok: false, reason: 'missing_email' };
    }

    var amount = (typeof session.amount_total === 'number')
      ? (session.amount_total / 100) + ' ' + String(session.currency || '').toUpperCase()
      : '';

    // Suma a mena musia sedieť s balíkom (nie 0 € cez omylom zapnutý promokód a pod.)
    if (String(session.currency || '').toLowerCase() !== 'eur' ||
        typeof session.amount_total !== 'number' || session.amount_total < (link.minCents || 1)) {
      return { ok: false, reason: 'amount_too_low', email: email, product: product, amount: amount };
    }

    return {
      ok: true,
      email: email,
      name: String(details.name || '').slice(0, 100),
      product: product,
      amount: amount
    };
  } catch (err) {
    console.error(err);
    return { ok: false, reason: 'exception' };
  }
}

// ==========================================
// 3. HROMADNÝ ROZPOSIEL NOVINIEK (spúšťa sa ručne z editora)
// ==========================================
function poslatHromadnyNewsletter() {
  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(WAITLIST_SHEET_NAME);
  var range = sheet.getDataRange().getValues();

  var subject = "🚀 Nový kurz Slow Slovak je spustený!";
  var successCount = 0;

  for (var i = 1; i < range.length; i++) {
    var email = String(range[i][1] || '').trim();
    if (!email) continue;

    var body = "Ahoj,\n\nsľúbili sme ti, že ti dáme vedieť, keď dokončíme nový kurz. Ten čas nastal!\n\n" +
               "Pozri sa na našu ponuku na webe: https://slowslovak.sk/#kurzy\n\n" +
               "Teším sa na teba!\nSlow Slovak\n\n" +
               "--------------------------------------------------\n" +
               "Ak už nechceš dostávať tieto správy, môžeš sa kedykoľvek odhlásiť tu:\n" + buildUnsubscribeLink_(email);

    try {
      MailApp.sendEmail(email, subject, body, { name: SENDER_NAME });
      successCount++;
    } catch (err) {
      console.error("Chyba pri odosielaní (riadok " + (i + 1) + "): " + err);
    }
  }

  Logger.log("Newsletter odoslaný pre " + successCount + " adresátov.");
}

// ==========================================
// POMOCNÉ FUNKCIE
// ==========================================
function buildBody_(name, p, email, group) {
  var lines = [];
  lines.push('Ahoj ' + name + ',');
  lines.push('');
  lines.push(p.intro + ' Tvoja platba prebehla úspešne.');
  lines.push('');
  if (p.zoom) {
    lines.push('👉 PRIPOJENIE NA LEKCIU (ZOOM):');
    lines.push(p.zoom);
    lines.push('');
  }
  if (p.materials) {
    lines.push('📚 MATERIÁLY:');
    lines.push(p.materials);
    lines.push('');
  }
  if (p.examA2 && email) {
    lines.push('📝 TVOJ OSOBNÝ ODKAZ NA TEST A2 (platí 6 mesiacov, neposielaj ho ďalej):');
    lines.push(buildExamA2Link_(email));
    lines.push('');
  }
  if (p.extra) {
    lines.push(p.extra);
    lines.push('');
  }
  if (p.groupCourse) {
    if (group) {
      lines = lines.concat(groupLines_(group));
    } else {
      lines.push('📅 Termín začiatku a odkaz na online hodinu ti pošleme e-mailom čo najskôr. ' +
                 'Pracovné listy sa ti potom sprístupnia na Google Drive postupne, vždy k danej lekcii.');
      lines.push('');
    }
  }
  lines.push(p.outro);
  lines.push('Slow Slovak');
  lines.push('');
  lines.push('—');
  lines.push('Potvrdenie: pred platbou si súhlasil(a) s obchodnými podmienkami a požiadal(a) o sprístupnenie kurzu pred uplynutím 14-dňovej lehoty na odstúpenie od zmluvy. Pri digitálnom obsahu (minikurz, Simulátor A2) tým zaniká právo na odstúpenie, pri skupinovom kurze po jeho úplnom poskytnutí.');
  lines.push('Obchodné podmienky: https://slowslovak.sk/obchodne-podmienky.html');
  lines.push('Ochrana osobných údajov: https://slowslovak.sk/ochrana-osobnych-udajov.html');
  return lines.join('\n');
}

function link_pkg_(v) {
  for (var k in PACKAGES) if (PACKAGES[k] === v.product) return k;
  return v.product.courseKey;
}

function getOrdersSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(ORDERS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(ORDERS_SHEET_NAME);
    sheet.appendRow(['Dátum', 'Stripe session', 'E-mail', 'Meno', 'Balík', 'Kurz', 'Suma',
                     'Skupina', 'Odomknuté lekcie', 'Info o hodinách']);
  }
  return sheet;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function escapeHtml_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// Zaplatená, ale nižšia suma, než má balík – kurz sa nedoručil, majiteľ rozhodne ručne.
// Najviac jeden e-mail na jednu platbu (web môže overenie skúšať opakovane).
function notifyOwnerLowAmount_(sessionId, v) {
  try {
    var cache = CacheService.getScriptCache();
    var key = 'low_amt_' + sessionId.slice(-40);
    if (cache.get(key)) return;
    cache.put(key, '1', 21600);
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      '⚠️ Slow Slovak: platba s nižšou sumou – kurz NEBOL doručený',
      'Prišla zaplatená objednávka, ale suma je nižšia, než má balík povolené (alebo nie je v EUR).\n\n' +
      'Kurz: ' + v.product.course + '\nSuma: ' + (v.amount || '(neznáma)') + '\nE-mail kupujúceho: ' + v.email +
      '\nStripe session: ' + sessionId + '\n\n' +
      'Skontroluj v Stripe, či nie je zapnutý promokód alebo iná zľava. Ak je platba v poriadku, ' +
      'doruč kurz ručne (alebo zníž minCents v PAYMENT_LINKS v Code.gs), inak platbu vráť.');
  } catch (e) {}
}

// Text od používateľa/Stripe začínajúci = + - @ by tabuľka vykonala ako vzorec.
// Apostrof na začiatku ho uloží ako text (getValues() ho nevracia).
function sheetSafe_(s) {
  s = String(s == null ? '' : s);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function notifyOwnerOfError_(err, type) {
  try {
    var cache = CacheService.getScriptCache();
    if (cache.get('error_mail_sent')) return; // obmedzenie – nezahltiť schránku
    cache.put('error_mail_sent', '1', ERROR_MAIL_COOLDOWN_SEC);

    var owner = Session.getEffectiveUser().getEmail();
    MailApp.sendEmail(owner, '⚠️ Slow Slovak: chyba pri spracovaní',
      'Chyba: ' + err + '\nTyp požiadavky: ' + type +
      '\n\nĎalšie chyby v najbližších ' + (ERROR_MAIL_COOLDOWN_SEC / 60) +
      ' minútach sa neposielajú – pozri Executions log v Apps Script.');
  } catch (ex) {}
}

// Upozornenie, keď sa míňa denný limit e-mailov (bežný Gmail ~100/deň).
// Najviac raz za deň; limit sa rezervuje, aby sa upozornenie dalo ešte poslať.
function checkMailQuota_() {
  try {
    var left = MailApp.getRemainingDailyQuota();
    if (left >= MAIL_QUOTA_WARN_BELOW) return;
    var props = PropertiesService.getScriptProperties();
    var today = Utilities.formatDate(new Date(), 'Europe/Bratislava', 'yyyy-MM-dd');
    if (props.getProperty('MAIL_QUOTA_WARNED') === today || left < 1) return;
    props.setProperty('MAIL_QUOTA_WARNED', today);
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
      '⚠️ Slow Slovak: dochádza denný limit e-mailov',
      'Dnes zostáva už len ' + left + ' e-mailov, ktoré môže systém poslať.\n\n' +
      'Keď sa limit minie, ďalšie e-maily (potvrdenia nákupu, termíny, materiály k lekciám, úlohy PLUS) ' +
      'dnes neodídu. Limit sa obnoví približne o 24 hodín.\n\n' +
      'Čo urobiť: ak dnes niekto nakúpi, skontroluj v hárku Objednávky, či dostal e-mail, prípadne mu napíš ručne. ' +
      'Ak sa toto upozornenie opakuje, je čas prejsť na Google Workspace (limit asi 1 500 e-mailov denne).');
  } catch (e) {}
}

// ==========================================
// PODPÍSANÝ TOKEN PRE UNSUBSCRIBE ODKAZY
// ==========================================
function buildUnsubscribeLink_(email) {
  return ScriptApp.getService().getUrl() + "?action=unsubscribe&email=" +
    encodeURIComponent(email) + "&token=" + generateUnsubscribeToken_(email);
}

function generateUnsubscribeToken_(email) {
  var secret = PropertiesService.getScriptProperties().getProperty('UNSUBSCRIBE_SECRET');
  if (!secret) {
    throw new Error('Chýba Script Property UNSUBSCRIBE_SECRET.');
  }
  // predpona "unsub|" oddeľuje tieto podpisy od odkazov na test A2 ("a2exam|")
  // a úlohy PLUS ("plushw|"), ktoré používajú ten istý kľúč
  return hmacHex_('unsub|' + email.toLowerCase(), secret);
}

function hmacHex_(text, secret) {
  return Utilities.computeHmacSha256Signature(text, secret).map(function (byte) {
    var v = (byte < 0 ? byte + 256 : byte).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function verifyUnsubscribeToken_(email, token) {
  if (!token) return false;
  if (safeEqual_(generateUnsubscribeToken_(email), token)) return true;
  // staré odkazy (podpis bez predpony) z už odoslaných e-mailov – len pre adresy bez "|",
  // takže sa nedajú zameniť za podpis odkazu na test alebo úlohu
  if (email.indexOf('|') !== -1) return false;
  var secret = PropertiesService.getScriptProperties().getProperty('UNSUBSCRIBE_SECRET');
  return safeEqual_(hmacHex_(email.toLowerCase(), secret), token);
}

function safeEqual_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Spusti raz ručne z editora, aby skript dostal povolenie volať Stripe API
function autorizujExternyPristup() {
  UrlFetchApp.fetch('https://api.stripe.com', { muteHttpExceptions: true });
}

// Spusti raz ručne z editora, aby skript dostal povolenie zdieľať priečinky na Google Drive
function autorizujDrive() {
  Logger.log(DriveApp.getFolderById(DRIVE_FOLDERS.prvapomoc).getName());
}
