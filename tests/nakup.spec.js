// Test nákupu: výber balíka → presmerovanie na Stripe → návrat → overenie na backende.
// Stripe ani Apps Script sa naozaj nevolajú: požiadavky na ne test zachytí a odpovie sám.
const { test, expect } = require('@playwright/test');

// Čo zákazník vidí a kam ho pošleme platiť. Ak sa zmení cena alebo Payment Link,
// treba to zmeniť aj tu – test tak ustráži, aby cena na webe sedela s odkazom.
const BALIKY = [
  { kurz: 'prvapomoc', balik: 'minikurz', nazov: 'Kompletný minikurz', cena: '24 €', link: 'https://buy.stripe.com/8x214n6yI1NqfahgYf3F605' },
  { kurz: 'sasi',      balik: 'basic',    nazov: 'Základný balík',     cena: '89 €', link: 'https://buy.stripe.com/28EdR96yIeAc7HP5fx3F600' },
  { kurz: 'sasi',      balik: 'plus',     nazov: 'Balík PLUS',         cena: '119 €', link: 'https://buy.stripe.com/4gM4gzbT24ZC9PXdM33F602' },
  { kurz: 'b1',        balik: 'standard', nazov: 'Skupinový kurz',     cena: '99 €', link: 'https://buy.stripe.com/8x228r5uEcs47HPbDV3F603' },
  { kurz: 'a2sim',     balik: 'a2sim',    nazov: 'Simulátor skúšky A2', cena: '15 €', link: 'https://buy.stripe.com/dRm3cv2iseAc7HP37p3F604' },
];

const PREDAJ_VYPNUTY = 'const BETA_DISABLE_PAYMENTS = true;';
const PREDAJ_ZAPNUTY = 'const BETA_DISABLE_PAYMENTS = false;';

// Pripraví stránku: prepínač predaja, falošný backend a Stripe, zachytené hlásenia (alert).
async function priprav(page, { predaj = true, backend = { status: 'ok', name: 'Test Testovič', email: 'test@example.com', course: 'Simulátor a príprava na skúšku A2' } } = {}) {
  const stav = { backend: [], stripe: [], hlasenia: [] };

  // Uvítacie okno bety by zakrylo tlačidlá.
  await page.addInitScript(() => sessionStorage.setItem('slow_slovak_beta_seen', '1'));

  // Prepínač predaja v app.js nastavíme podľa testu, nech nezáleží na tom, čo je práve nasadené.
  await page.route('**/app.js', async (route) => {
    const res = await route.fetch();
    let js = await res.text();
    if (!js.includes(PREDAJ_VYPNUTY) && !js.includes(PREDAJ_ZAPNUTY)) {
      throw new Error('V app.js sa nenašiel prepínač BETA_DISABLE_PAYMENTS – uprav test.');
    }
    js = js.replace(predaj ? PREDAJ_VYPNUTY : PREDAJ_ZAPNUTY, predaj ? PREDAJ_ZAPNUTY : PREDAJ_VYPNUTY);
    await route.fulfill({ response: res, body: js });
  });

  // Falošný backend (Apps Script).
  await page.route('https://script.google.com/**', async (route) => {
    stav.backend.push(JSON.parse(route.request().postData() || '{}'));
    if (backend === 'nedostupny') return route.abort('connectionrefused');
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(backend) });
  });

  // Falošný Stripe: zapamätá si adresu, kam nás web poslal.
  await page.route('https://buy.stripe.com/**', async (route) => {
    stav.stripe.push(route.request().url());
    await route.fulfill({ contentType: 'text/html', body: '<h1>Stripe (test)</h1>' });
  });

  // Písma z Googlu netreba.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());

  page.on('dialog', async (d) => { stav.hlasenia.push(d.message()); await d.accept(); });
  return stav;
}

function tlacidloKurzu(page, kurz) {
  return page.locator(`[data-click="openCourseModal"][data-arg="${kurz}"]`).filter({ visible: true }).first();
}

test.describe('Nákup kurzu', () => {
  for (const b of BALIKY) {
    test(`${b.kurz}:${b.balik} – správna cena a presmerovanie na Stripe`, async ({ page }) => {
      const stav = await priprav(page);
      await page.goto('/index.html');

      await tlacidloKurzu(page, b.kurz).click();
      const okno = page.locator('#checkout-modal');
      await expect(okno).toBeVisible();

      await page.locator('#modal-packages-list > div', { hasText: b.nazov }).click();
      await expect(page.locator('#checkout-final-price')).toHaveText(b.cena);

      await page.fill('#checkout-name', 'Test Testovič');
      await page.fill('#checkout-email', 'test+nakup@example.com');
      await page.check('#consent-terms');
      await page.check('#consent-start');
      await page.locator('#modal-step-checkout button[type="submit"]').click();

      await expect.poll(() => stav.stripe.length).toBe(1);
      const url = new URL(stav.stripe[0]);
      expect(url.origin + url.pathname).toBe(b.link);
      expect(url.searchParams.get('prefilled_email')).toBe('test+nakup@example.com');

      // Objednávka uložená pred odchodom na Stripe sa musí zhodovať s tým, čo dostal Stripe.
      // (Prehliadač je teraz na stránke Stripe, úložisko webu vidno až po návrate.)
      await page.goto('/index.html');
      const objednavka = await page.evaluate(() => JSON.parse(localStorage.getItem('slowslovak_pending_order')));
      expect(objednavka).toMatchObject({ courseKey: b.kurz, packageId: b.balik, email: 'test+nakup@example.com', price: b.cena });
      expect(url.searchParams.get('client_reference_id')).toBe(objednavka.orderId);
      expect(objednavka.consentAt).toBeTruthy();
      expect(stav.hlasenia).toEqual([]);
    });
  }

  test('bez súhlasu s podmienkami sa na Stripe nejde', async ({ page }) => {
    const stav = await priprav(page);
    await page.goto('/index.html');
    await tlacidloKurzu(page, 'sasi').click();
    await page.fill('#checkout-name', 'Test');
    await page.fill('#checkout-email', 'test@example.com');
    await page.check('#consent-terms'); // druhý súhlas chýba
    await page.locator('#modal-step-checkout button[type="submit"]').click();
    await page.waitForTimeout(500);
    expect(stav.stripe).toEqual([]);
  });

  test('keď je predaj pozastavený, tlačidlo vedie na čakaciu listinu', async ({ page }) => {
    const stav = await priprav(page, { predaj: false });
    await page.goto('/index.html');
    await tlacidloKurzu(page, 'sasi').click();
    await expect(page.locator('#checkout-modal')).toBeHidden();
    await expect(page.locator('#waitlist-email')).toBeFocused();
    expect(stav.stripe).toEqual([]);
  });
});

test.describe('Návrat zo Stripe', () => {
  const ULOZENA = { orderId: 'ORD-123', name: 'Test Testovič', email: 'test@example.com', courseKey: 'sasi', packageId: 'basic' };

  async function vratSa(page, query) {
    await page.goto('/index.html');
    await page.evaluate((o) => localStorage.setItem('slowslovak_pending_order', JSON.stringify(o)), ULOZENA);
    await page.goto('/index.html' + query);
  }

  test('zaplatené → backend overí platbu a web ukáže potvrdenie', async ({ page }) => {
    const stav = await priprav(page);
    await vratSa(page, '?payment=success&session_id=cs_test_abc');

    await expect(page.locator('#modal-step-success')).toBeVisible();
    await expect(page.locator('#success-student-name')).toHaveText('Test Testovič');
    await expect(page.locator('#success-student-email')).toHaveText('test@example.com');
    // Názov kurzu podľa backendu, nie predvolený z HTML (chyba z 22. 12.: vždy „SA a SI“).
    await expect(page.locator('#modal-course-title')).toHaveText('Simulátor a príprava na skúšku A2');
    // Backend dostane len session a číslo objednávky; meno, e-mail ani kurz web neposiela.
    expect(stav.backend).toEqual([{ type: 'fulfill', sessionId: 'cs_test_abc', orderId: 'ORD-123' }]);
    expect(await page.evaluate(() => localStorage.getItem('slowslovak_pending_order'))).toBeNull();
    expect(page.url()).not.toContain('session_id'); // adresa sa vyčistí
    expect(stav.hlasenia).toEqual([]);
  });

  test('opakovaný návrat (duplicate) tiež ukáže potvrdenie', async ({ page }) => {
    const stav = await priprav(page, { backend: { status: 'duplicate' } });
    await vratSa(page, '?payment=success&session_id=cs_test_abc');
    await expect(page.locator('#modal-step-success')).toBeVisible();
    expect(stav.hlasenia).toEqual([]);
  });

  test('bez názvu kurzu z backendu aj z prehliadača → všeobecný nadpis, nie cudzí kurz', async ({ page }) => {
    await priprav(page, { backend: { status: 'duplicate' } });
    await page.goto('/index.html?payment=success&session_id=cs_test_abc'); // iný prehliadač: žiadna uložená objednávka
    await expect(page.locator('#modal-step-success')).toBeVisible();
    await expect(page.locator('#modal-course-title')).toHaveText('Tvoj kurz Slow Slovak');
  });

  test('bez názvu z backendu sa použije kurz uložený pred platbou', async ({ page }) => {
    await priprav(page, { backend: { status: 'duplicate' } });
    await page.goto('/index.html');
    await page.evaluate(() => localStorage.setItem('slowslovak_pending_order',
      JSON.stringify({ orderId: 'ORD-1', course: 'Ťažké témy B1 – Skupinový kurz' })));
    await page.goto('/index.html?payment=success&session_id=cs_test_abc');
    await expect(page.locator('#modal-course-title')).toHaveText('Ťažké témy B1 – Skupinový kurz');
  });

  test('backend platbu odmietne → žiadne potvrdenie, hlásenie', async ({ page }) => {
    const stav = await priprav(page, { backend: { status: 'error', reason: 'not_paid' } });
    await vratSa(page, '?payment=success&session_id=cs_test_falosna');
    await expect.poll(() => stav.hlasenia).toEqual([expect.stringContaining('Platbu sa nepodarilo potvrdiť')]);
    await expect(page.locator('#modal-step-success')).toBeHidden();
    // Neoverená objednávka ostane uložená, aby sa dala doriešiť.
    expect(await page.evaluate(() => localStorage.getItem('slowslovak_pending_order'))).not.toBeNull();
  });

  test('backend nedostupný → hlásenie o chybe', async ({ page }) => {
    const stav = await priprav(page, { backend: 'nedostupny' });
    await vratSa(page, '?payment=success&session_id=cs_test_abc');
    await expect.poll(() => stav.hlasenia).toEqual([expect.stringContaining('Nastala chyba pri overovaní platby')]);
    await expect(page.locator('#modal-step-success')).toBeHidden();
  });

  test('chýba session_id → backend sa nevolá', async ({ page }) => {
    const stav = await priprav(page);
    await vratSa(page, '?payment=success');
    await expect.poll(() => stav.hlasenia).toEqual([expect.stringContaining('Nepodarilo sa overiť platbu')]);
    expect(stav.backend).toEqual([]);
  });
});
