const { test, expect } = require('./fixtures');
const { SEED, loginThroughForm } = require('./helpers');

const SEED_USER = SEED.USERS.find((user) => user.role === 'user');

/**
 * Формы входа и регистрации работают и без JavaScript: action/method ведут на
 * серверные обработчики. Сценарий проверяет это напрямую — иначе приложение
 * молча ломается для браузера с отключённым JS и для поисковых роботов.
 */
test.use({ javaScriptEnabled: false });

test.describe('Работа без JavaScript', () => {
  test('вход формой без JS приводит на главную', async ({ page }) => {
    await loginThroughForm(page, SEED_USER.email, SEED_USER.password);

    await expect(page).toHaveURL('/');
    await expect(page.locator('.nav--user')).toContainText(
      SEED_USER.name.split(' ')[0],
    );
  });

  test('ошибка входа без JS возвращается на форму', async ({ page }) => {
    await loginThroughForm(page, SEED_USER.email, 'totally-wrong-password');

    await expect(page).toHaveURL('/login');
    await expect(page.locator('.alert--error')).toContainText(
      'Incorrect email or password',
    );
  });

  test('выход без JS снимает куку', async ({ page }) => {
    await loginThroughForm(page, SEED_USER.email, SEED_USER.password);
    await expect(page).toHaveURL('/');

    await page.click('.nav__el--logout');

    await expect(page.locator('.nav--user')).toContainText('Sign in');
  });

  test('главная без JS по-прежнему показывает туры', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.locator('.card__header h3', { hasText: 'The Forest Hiker' }),
    ).toBeVisible();
    expect(await page.locator('.card').count()).toBeGreaterThanOrEqual(
      SEED.TOURS.length,
    );
  });
});
