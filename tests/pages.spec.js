const { test, expect } = require('./fixtures');
const { SEED, slugOf } = require('./helpers');

test.describe('Открытые страницы', () => {
  test('главная показывает все туры', async ({ page }) => {
    await page.goto('/');

    // Карточек может быть больше: параллельные тесты создают свои туры в ту же
    // базу, поэтому проверяем наличие демонстрационных, а не точное число.
    for (const tour of SEED.TOURS) {
      await expect(
        page.locator('.card__header h3', { hasText: tour.name }),
      ).toBeVisible();
    }
    expect(await page.locator('.card').count()).toBeGreaterThanOrEqual(
      SEED.TOURS.length,
    );
  });

  test('карточка тура ведёт на страницу этого тура', async ({ page }) => {
    await page.goto('/');

    await page
      .locator('.card', { hasText: 'The Forest Hiker' })
      .locator('a.btn--small')
      .click();

    await expect(page).toHaveURL(`/tour/${slugOf('The Forest Hiker')}`);
    await expect(page.locator('.heading-primary')).toContainText(
      'The Forest Hiker',
    );
  });

  test('цена и рейтинг видны на карточке тура', async ({ page }) => {
    await page.goto('/');

    const card = page.locator('.card', { hasText: 'The Forest Hiker' });
    await expect(card.locator('.card__footer-value').first()).toHaveText(
      '$1497',
    );
    await expect(card.locator('.card__sub-heading')).toHaveText(
      'medium 5-day tour',
    );
  });

  test('страница тура показывает длительность, рейтинг и отзывы', async ({
    page,
  }) => {
    await page.goto(`/tour/${slugOf('The Forest Hiker')}`);

    await expect(
      page.locator('.heading-box__text', { hasText: '5 days' }),
    ).toBeVisible();
    // рейтинг пересчитан из двух отзывов демоданных: (5 + 4) / 2
    await expect(
      page.locator('.overview-box__text', { hasText: '4.5 / 5' }),
    ).toBeVisible();
    await expect(page.locator('.reviews__card')).toHaveCount(2);
    await expect(
      page.locator('.reviews__text', { hasText: 'Simply amazing tour' }),
    ).toBeVisible();
  });

  test('несуществующий тур отвечает страницей ошибки', async ({ page }) => {
    const response = await page.goto('/tour/there-is-no-such-tour');

    expect(response.status()).toBe(404);
    await expect(page.locator('.error__msg')).toHaveText(
      'There is no tour with this name',
    );
  });

  test('неизвестный адрес отвечает страницей ошибки', async ({ page }) => {
    const response = await page.goto('/definitely-not-a-page');

    expect(response.status()).toBe(404);
    await expect(page.locator('.error__msg')).toContainText(
      "Can't find /definitely-not-a-page",
    );
  });

  test('гость видит ссылки входа и регистрации', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('.nav--user')).toContainText('Sign in');
    await expect(page.locator('.nav--user')).toContainText('Sign up');
    await expect(page.locator('a[href="/login"]')).toBeVisible();
    await expect(page.locator('a[href="/signup"]')).toBeVisible();
  });

  test('страница входа открывается и содержит форму', async ({ page }) => {
    await page.goto('/login');

    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
  });

  test('личные данные гостя недоступны: редирект на вход', async ({ page }) => {
    await page.goto('/me');

    await expect(page).toHaveURL('/login');
  });

  test('страница регистрации открывается', async ({ page }) => {
    await page.goto('/signup');

    await expect(page.locator('#password-confirm')).toBeVisible();
  });

  test('статические ресурсы отдаются', async ({ page }) => {
    const styles = await page.request.get('/css/style.css');
    expect(styles.status()).toBe(200);

    const bundle = await page.request.get('/js/bundle.js');
    expect(bundle.status()).toBe(200);
  });
});
