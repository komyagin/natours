const { test, expect } = require('@playwright/test');
const { SEED, loginAs, signupAs, uniqueEmail, sleep } = require('./helpers');

const USER = SEED.USERS.find((user) => user.email === 'user@natours.test');

test.describe('API пользователей и аутентификация', () => {
  test('регистрация возвращает 201 и токен', async ({ request }) => {
    const { response, email } = await signupAs(request, { prefix: 'signup' });

    expect(response.status()).toBe(201);
    const payload = await response.json();
    expect(payload.token).toBeTruthy();
    expect(payload.data.user.email).toBe(email);
    expect(
      payload.data.user.password,
      'пароль не должен утекать в ответ',
    ).toBeUndefined();
  });

  test('роль из тела регистрации не даёт прав', async ({ request }) => {
    const escalated = await request.post('/api/v1/users/signup', {
      data: {
        name: 'Wannabe Admin',
        email: uniqueEmail('escalated'),
        password: 'Password123',
        passwordConfirm: 'Password123',
        role: 'admin',
      },
    });

    expect(escalated.status()).toBe(201);
    expect((await escalated.json()).data.user.role).toBe('user');
  });

  test('повторная регистрация с той же почтой — 400', async ({ request }) => {
    const { email } = await signupAs(request, { prefix: 'dup' });

    const second = await request.post('/api/v1/users/signup', {
      data: {
        name: 'Second Try',
        email,
        password: 'Password123',
        passwordConfirm: 'Password123',
      },
    });

    expect(second.status()).toBe(400);
    expect((await second.json()).message).toContain('already in use');
  });

  test('некорректные данные регистрации — 400', async ({ request }) => {
    const response = await request.post('/api/v1/users/signup', {
      data: { name: 'No Email', password: 'Password123' },
    });

    expect(response.status()).toBe(400);
    expect((await response.json()).message).toContain('Invalid input data');
  });

  test('вход с неверным паролем — 401, без полей — 400', async ({
    request,
  }) => {
    const wrong = await request.post('/api/v1/users/login', {
      data: { email: USER.email, password: 'totally-wrong-password' },
    });
    expect(wrong.status()).toBe(401);

    const empty = await request.post('/api/v1/users/login', { data: {} });
    expect(empty.status()).toBe(400);
  });

  test('свой профиль доступен по токену', async ({ request }) => {
    const token = await loginAs(request, USER.email);

    const response = await request.get('/api/v1/users/me', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status()).toBe(200);
    expect((await response.json()).data.data.email).toBe(USER.email);
  });

  test('без токена и с битым токеном — 401', async ({ request }) => {
    const anonymous = await request.get('/api/v1/users/me');
    expect(anonymous.status()).toBe(401);

    const broken = await request.get('/api/v1/users/me', {
      headers: { Authorization: 'Bearer this-is-not-a-jwt' },
    });
    expect(broken.status()).toBe(401);
    expect((await broken.json()).message).toContain('Invalid token');
  });

  test('вход через API ставит куку, выход снимает её', async ({ request }) => {
    await request.post('/api/v1/users/login', {
      data: { email: USER.email, password: USER.password },
    });

    const whileLoggedIn = await request.get('/api/v1/users/me');
    expect(whileLoggedIn.status()).toBe(200);

    await request.get('/api/v1/users/logout');
    const afterLogout = await request.get('/api/v1/users/me');
    expect(afterLogout.status()).toBe(401);
  });

  test('обновление профиля меняет имя, но не пароль', async ({ request }) => {
    const { token } = await signupAs(request, { prefix: 'update' });
    const auth = { Authorization: `Bearer ${token}` };

    const updated = await request.patch('/api/v1/users/updateMe', {
      data: { name: 'Renamed Person' },
      headers: auth,
    });
    expect(updated.status()).toBe(200);
    expect((await updated.json()).data.user.name).toBe('Renamed Person');

    const passwordAttempt = await request.patch('/api/v1/users/updateMe', {
      data: {
        password: 'SomethingElse123',
        passwordConfirm: 'SomethingElse123',
      },
      headers: auth,
    });
    expect(passwordAttempt.status()).toBe(400);
  });

  test('смена пароля требует текущий пароль и обесценивает старый токен', async ({
    request,
  }) => {
    const { token } = await signupAs(request, { prefix: 'pwd' });
    const auth = { Authorization: `Bearer ${token}` };

    // iat в JWT округлён до секунды, а passwordChangedAt ставится со сдвигом в
    // секунду: если уложиться в ту же секунду, что и вход, старый токен
    // формально ещё актуален. Ждём перехода границы, иначе тест зависит от
    // скорости машины — в CI он на этом и падал.
    await sleep(1100);

    const wrongCurrent = await request.patch('/api/v1/users/changePassword', {
      data: {
        passwordCurrent: 'NotTheCurrentOne1',
        password: 'BrandNewPass456',
        passwordConfirm: 'BrandNewPass456',
      },
      headers: auth,
    });
    expect(wrongCurrent.status()).toBe(401);

    const changed = await request.patch('/api/v1/users/changePassword', {
      data: {
        passwordCurrent: 'Password123',
        password: 'BrandNewPass456',
        passwordConfirm: 'BrandNewPass456',
      },
      headers: auth,
    });
    expect(changed.status()).toBe(200);
    const newToken = (await changed.json()).token;

    // старый токен выпущен до смены пароля — доступ к нему закрыт
    const stale = await request.get('/api/v1/users/me', { headers: auth });
    expect(stale.status()).toBe(401);

    const fresh = await request.get('/api/v1/users/me', {
      headers: { Authorization: `Bearer ${newToken}` },
    });
    expect(fresh.status()).toBe(200);
  });

  test('деактивация профиля отключает вход', async ({ request }) => {
    const { email } = await signupAs(request, { prefix: 'delete' });
    const token = await loginAs(request, email);

    const deleted = await request.patch('/api/v1/users/deleteMe', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(deleted.status()).toBe(204);
    expect(await deleted.text()).toBe('');

    const loginAfter = await request.post('/api/v1/users/login', {
      data: { email, password: 'Password123' },
    });
    expect(loginAfter.status()).toBe(401);
  });

  test('список пользователей доступен только администратору', async ({
    request,
  }) => {
    const userToken = await loginAs(request, USER.email);
    const asUser = await request.get('/api/v1/users', {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    expect(asUser.status()).toBe(403);

    const adminToken = await loginAs(
      request,
      SEED.USERS.find((user) => user.role === 'admin').email,
    );
    const asAdmin = await request.get('/api/v1/users', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(asAdmin.status()).toBe(200);
  });
});
