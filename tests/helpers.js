const { expect } = require('@playwright/test');

const SEED = require('./seed');

let counter = 0;

/**
 * Уникальный адрес для тестов, которые регистрируют нового пользователя:
 * тесты выполняются параллельно в общую базу, и совпадение почок превратило бы
 * один тест в случайный провал другого.
 */
const uniqueEmail = (prefix = 'user') => {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}@natours.test`;
};

const passwordOf = (email) =>
  SEED.USERS.find((user) => user.email === email)?.password ?? 'Password123';

/** Пауза в миллисекундах — нужна там, где логика токенов округлена до секунды. */
const sleep = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Логин через API и возврат токена для последующих запросов. */
const loginAs = async (request, email) => {
  const response = await request.post('/api/v1/users/login', {
    data: { email, password: passwordOf(email) },
  });
  expect(response.status(), 'логин должен проходить').toBe(200);
  const body = await response.json();
  return body.token;
};

/** Регистрация нового пользователя через API (сразу с токеном). */
const signupAs = async (request, overrides = {}) => {
  const email = overrides.email || uniqueEmail(overrides.prefix || 'user');
  const data = {
    name: overrides.name || 'Test User',
    email,
    password: overrides.password || 'Password123',
    passwordConfirm: overrides.passwordConfirm || 'Password123',
  };
  const response = await request.post('/api/v1/users/signup', { data });
  const payload = await response.json().catch(() => ({}));

  return {
    response,
    body: payload,
    email,
    token: payload.token,
    headers: payload.token ? { Authorization: `Bearer ${payload.token}` } : {},
  };
};

/** Вход через форму браузера (страница /login). */
const loginThroughForm = async (page, email, password) => {
  await page.goto('/login');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('button.btn--green');
};

/** Корректный тур для POST-запросов; имя можно переопределить. */
const tourPayload = (overrides = {}) => ({
  name: overrides.name || `Test Tour ${Date.now()}`,
  duration: 4,
  maxGroupSize: 10,
  difficulty: 'easy',
  price: 700,
  summary: 'Short summary',
  description: 'Long description of the tour',
  imageCover: 'tour-1-cover.jpg',
  images: ['tour-1-1.jpg'],
  startDates: ['2030-05-05'],
  startLocation: {
    type: 'Point',
    coordinates: [0, 0],
    description: 'Somewhere',
    day: 1,
  },
  ...overrides,
});

/**
 * Slug генерирует хук Mongoose из названия; здесь то же преобразование, чтобы
 * в тестах не переписывать строки руками.
 */
const slugOf = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

module.exports = {
  SEED,
  sleep,
  uniqueEmail,
  passwordOf,
  loginAs,
  signupAs,
  loginThroughForm,
  slugOf,
  tourPayload,
};
