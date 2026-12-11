const { test, expect } = require('./fixtures');
const { SEED, loginThroughForm, uniqueEmail } = require('./helpers');

const SEED_USER = SEED.USERS.find((user) => user.role === 'user');

test.describe('Вход и выход из интерфейса', () => {
  test('неверный пароль возвращает сообщение на форму', async ({ page }) => {
    await loginThroughForm(page, SEED_USER.email, 'totally-wrong-password');

    await expect(page.locator('.alert--error')).toContainText(
      'Incorrect email or password',
    );
    await expect(page).toHaveURL('/login');
  });

  test('успешный вход показывает имя в шапке', async ({ page }) => {
    await loginThroughForm(page, SEED_USER.email, SEED_USER.password);

    // успешный вход: alert, затем через полторы секунды переход на главную
    await expect(page).toHaveURL('/', { timeout: 10_000 });
    await expect(page.locator('.nav--user')).toContainText(
      SEED_USER.name.split(' ')[0],
    );
    await expect(page.locator('.nav__el--logout')).toBeVisible();
  });

  test('выход возвращает состояние гостя', async ({ page, request }) => {
    await loginThroughForm(page, SEED_USER.email, SEED_USER.password);
    await expect(page).toHaveURL('/', { timeout: 10_000 });

    await page.click('.nav__el--logout');

    await expect(page.locator('.nav--user')).toContainText('Sign in');
    // кука снята — личный кабинет снова недоступен
    await page.goto('/me');
    await expect(page).toHaveURL('/login');
  });

  test('личные данные доступны после входа', async ({ page }) => {
    await loginThroughForm(page, SEED_USER.email, SEED_USER.password);
    await expect(page).toHaveURL('/', { timeout: 10_000 });

    await page.goto('/me');
    await expect(page).toHaveURL('/me');
    await expect(
      page.locator('.user-view, .form-user-data').first(),
    ).toBeVisible();
  });

  test('регистрация создаёт аккаунт и входит в него', async ({ page }) => {
    const email = uniqueEmail('signup');
    await page.goto('/signup');
    await page.fill('#name', 'Newcomer Person');
    await page.fill('#email', email);
    await page.fill('#password', 'Password123');
    await page.fill('#password-confirm', 'Password123');
    await page.click('button.btn--green');

    await expect(page).toHaveURL('/');
    await expect(page.locator('.nav--user')).toContainText('Newcomer');

    // аккаунт действительно создан: вход тем же паролем работает
    await page.click('.nav__el--logout');
    await loginThroughForm(page, email, 'Password123');
    await expect(page).toHaveURL('/', { timeout: 10_000 });
  });

  test('несовпадающие пароли не создают аккаунт', async ({ page }) => {
    const email = uniqueEmail('mismatch');
    await page.goto('/signup');
    await page.fill('#name', 'Mismatch Person');
    await page.fill('#email', email);
    await page.fill('#password', 'Password123');
    await page.fill('#password-confirm', 'SomethingElse123');
    await page.click('button.btn--green');

    await expect(page.locator('.alert--error')).toContainText(
      'Passwords are not the same',
    );
    await expect(page).toHaveURL('/signup');
  });

  test('занятая почта при регистрации объясняется понятным текстом', async ({
    page,
  }) => {
    await page.goto('/signup');
    await page.fill('#name', 'Duplicate Person');
    await page.fill('#email', SEED_USER.email);
    await page.fill('#password', 'Password123');
    await page.fill('#password-confirm', 'Password123');
    await page.click('button.btn--green');

    await expect(page.locator('.alert--error')).toContainText(
      'This email is already in use',
    );
  });
});
