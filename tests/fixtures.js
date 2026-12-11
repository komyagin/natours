const base = require('@playwright/test');

/**
 * Страницы ссылаются на Google Fonts и Mapbox CDN. Тестам они не нужны, а
 * зависимость от внешней сети превращает прогон в лотерею, поэтому всё, что не
 * localhost, обрывается. Карта без токена и не рисуется — см. public/js/mapbox.js.
 */
const EXTERNAL = /^https?:\/\/(?!(127\.0\.0\.1|localhost)\b)/;

const test = base.test.extend({
  page: async ({ page }, use) => {
    await page.route(EXTERNAL, (route) => route.abort());
    await use(page);
  },
});

module.exports = { test, expect: base.expect };
