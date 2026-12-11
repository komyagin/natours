const { test, expect } = require('@playwright/test');
const { SEED, loginAs, tourPayload, slugOf } = require('./helpers');

const ADMIN = SEED.USERS.find((user) => user.role === 'admin');
const USER = SEED.USERS.find((user) => user.email === 'user@natours.test');

test.describe('API туров', () => {
  test('список туров доступен без авторизации', async ({ request }) => {
    const response = await request.get('/api/v1/tours');
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.status).toBe('success');
    expect(body.results).toBeGreaterThanOrEqual(SEED.TOURS.length);
    expect(body.data.data.map((tour) => tour.name)).toContain(
      'The Forest Hiker',
    );
  });

  test('фильтрация, сортировка и лимит работают через query', async ({
    request,
  }) => {
    const response = await request.get(
      '/api/v1/tours?difficulty=easy&limit=1&sort=price',
    );
    expect(response.status()).toBe(200);

    const { data } = await response.json();
    expect(data.data).toHaveLength(1);
    expect(data.data[0].difficulty).toBe('easy');
  });

  test('фильтр по диапазону цены', async ({ request }) => {
    const response = await request.get('/api/v1/tours?price[lte]=600');
    const { data } = await response.json();

    expect(data.data.length).toBeGreaterThan(0);
    data.data.forEach((tour) => expect(tour.price).toBeLessThanOrEqual(600));
  });

  test('топ-5 дешёвых туров доступен (регрессия порядка маршрутов)', async ({
    request,
  }) => {
    // Раньше /top-5-cheap и /tour-stats объявлялись после /:id и Express
    // матчил их как идентификатор тура: ответ был 500 вместо данных.
    const response = await request.get('/api/v1/tours/top-5-cheap');
    expect(response.status()).toBe(200);

    const { data } = await response.json();
    expect(data.data.length).toBeGreaterThan(0);
    expect(data.data.length).toBeLessThanOrEqual(5);
  });

  test('битый идентификатор — это 400, а не 500', async ({ request }) => {
    const response = await request.get('/api/v1/tours/not-an-object-id');

    expect(response.status()).toBe(400);
    expect((await response.json()).message).toContain('Invalid _id');
  });

  test('несуществующий тур — 404', async ({ request }) => {
    const response = await request.get(
      '/api/v1/tours/000000000000000000000000',
    );
    expect(response.status()).toBe(404);
  });

  test('страница тура в интернете соответствует API', async ({ request }) => {
    const list = await (await request.get('/api/v1/tours')).json();
    const tour = list.data.data.find(
      (t) => t.slug === slugOf('The City Wanderer'),
    );

    const page = await request.get(`/tour/${tour.slug}`);
    expect(page.status()).toBe(200);
    expect(await page.text()).toContain('The City Wanderer');
  });
});

test.describe('Права на запись', () => {
  test('без токена — 401', async ({ request }) => {
    const response = await request.post('/api/v1/tours', {
      data: tourPayload(),
    });
    expect(response.status()).toBe(401);
  });

  test('обычный пользователь не может создавать туры', async ({ request }) => {
    const token = await loginAs(request, USER.email);

    const response = await request.post('/api/v1/tours', {
      data: tourPayload(),
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(403);
  });

  test('администратор создаёт тур, а повторное имя отклоняется', async ({
    request,
  }) => {
    const token = await loginAs(request, ADMIN.email);
    const payload = tourPayload({ name: 'Admin Created Tour' });

    const created = await request.post('/api/v1/tours', {
      data: payload,
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(created.status()).toBe(201);
    const tour = (await created.json()).data.data;
    expect(tour.slug).toBe(slugOf(payload.name));

    const duplicate = await request.post('/api/v1/tours', {
      data: payload,
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(duplicate.status()).toBe(400);

    await request.delete(`/api/v1/tours/${tour._id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  });

  test('некорректные данные тура отклоняются с описанием полей', async ({
    request,
  }) => {
    const token = await loginAs(request, ADMIN.email);

    const response = await request.post('/api/v1/tours', {
      data: { name: 'short', difficulty: 'impossible' },
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status()).toBe(400);
    expect((await response.json()).message).toContain('Invalid input data');
  });

  test('удаление отвечает 204 без тела, повторное — 404', async ({
    request,
  }) => {
    const token = await loginAs(request, ADMIN.email);
    const created = await request.post('/api/v1/tours', {
      data: tourPayload(),
      headers: { Authorization: `Bearer ${token}` },
    });
    const { _id: id } = (await created.json()).data.data;

    const deleted = await request.delete(`/api/v1/tours/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(deleted.status()).toBe(204);
    expect(await deleted.text()).toBe('');

    const again = await request.delete(`/api/v1/tours/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(again.status()).toBe(404);
  });

  test('статистика доступна администратору', async ({ request }) => {
    const token = await loginAs(request, ADMIN.email);

    const response = await request.get('/api/v1/tours/tour-stats', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(200);
  });
});
