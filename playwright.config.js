// Testy webu v prehliadači. Spustenie: npm test
// Web sa servíruje lokálne z priečinka Web/; Stripe a backend (Apps Script)
// testy nahrádzajú falošnými odpoveďami, takže sa nič neplatí ani neposiela.
const { defineConfig } = require('@playwright/test');

const PORT = 8123;
const TAILWIND = '-c tailwind/tailwind.config.js -i tailwind/input.css -o Web/tailwind.css --minify';

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Lokálne nainštalované Chrome; na GitHub Actions Chromium od Playwrightu.
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    // Najprv zostaví Tailwind (bez neho by skryté okná neboli skryté), potom spustí server.
    command: `sh -c "if [ -x ./tailwindcss-linux-x64 ]; then ./tailwindcss-linux-x64 ${TAILWIND}; else npx --yes tailwindcss@3.4.19 ${TAILWIND}; fi && python3 -m http.server ${PORT} -d Web 2>/dev/null"`,
    url: `http://localhost:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
