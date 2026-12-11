const { test, expect } = require('@playwright/test');
const { SEED, loginAs, signupAs, tourPayload } = require('./helpers');

const ADMIN = SEED.USERS.find((user) => user.role === 'admin');

/**
 * Каждый тест работает со своим туром: отзывы пересчитывают рейтинг тура, и
 * общий тур на несколько параллельных тестов сделал бы проверки плавающими.
 */
const createTour = async (request, adminToken, name) => {
  const response = await request.post('/api/v1/tours', {
    data: tourPayload({ name }),
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).data.data;
};

const reviewOf = (request, token, tourId, data) =>
  request.post(`/api/v1/tours/${tourId}/reviews`, {
    data,
    headers: { Authorization: `Bearer ${token}` },
  });

test.describe('Отзывы', () => {
  test('без авторизации отзывы недоступны', async ({ request }) => {
    const response = await request.get('/api/v1/reviews');
    expect(response.status()).toBe(401);
  });

  test('отзыв создаётся и пересчитывает рейтинг тура', async ({ request }) => {
    const adminToken = await loginAs(request, ADMIN.email);
    const tour = await createTour(request, adminToken, 'Reviewed Tour One');
    const author = await signupAs(request, { prefix: 'reviewer' });

    const created = await reviewOf(request, author.token, tour._id, {
      review: 'Wonderful, would walk again',
      rating: 5,
    });
    expect(created.status()).toBe(201);

    // Пересчёт рейтинга происходит в post-хуке модели: если его не дождаться,
    // клиент получит устаревшие цифры.
    const updated = await (
      await request.get(`/api/v1/tours/${tour._id}`)
    ).json();
    expect(updated.data.data.ratingsQuantity).toBe(1);
    expect(updated.data.data.ratingsAverage).toBe(5);

    const listed = await (
      await request.get(`/api/v1/tours/${tour._id}/reviews`, {
        headers: author.headers,
      })
    ).json();
    expect(listed.results).toBe(1);
    expect(listed.data.data[0].user.name).toBe('Test User');
  });

  test('второй отзыв того же пользователя на тот же тур отклоняется', async ({
    request,
  }) => {
    const adminToken = await loginAs(request, ADMIN.email);
    const tour = await createTour(request, adminToken, 'Reviewed Tour Two');
    const author = await signupAs(request, { prefix: 'twice' });

    await reviewOf(request, author.token, tour._id, {
      review: 'First',
      rating: 4,
    });
    const second = await reviewOf(request, author.token, tour._id, {
      review: 'Second attempt',
      rating: 5,
    });

    expect(second.status()).toBe(400);
  });

  test('рейтинг вне диапазона отклоняется', async ({ request }) => {
    const adminToken = await loginAs(request, ADMIN.email);
    const tour = await createTour(request, adminToken, 'Reviewed Tour Three');
    const author = await signupAs(request, { prefix: 'range' });

    const response = await reviewOf(request, author.token, tour._id, {
      review: 'Off the scale',
      rating: 9,
    });

    expect(response.status()).toBe(400);
  });

  test('чужой отзыв удалить нельзя, свой — можно', async ({ request }) => {
    const adminToken = await loginAs(request, ADMIN.email);
    const tour = await createTour(request, adminToken, 'Reviewed Tour Four');
    const author = await signupAs(request, { prefix: 'author' });
    const intruder = await signupAs(request, { prefix: 'intruder' });

    const created = await reviewOf(request, author.token, tour._id, {
      review: 'Mine to keep',
      rating: 4,
    });
    const reviewId = (await created.json()).data.data._id;

    const forbidden = await request.delete(`/api/v1/reviews/${reviewId}`, {
      headers: intruder.headers,
    });
    expect(forbidden.status()).toBe(403);

    const allowed = await request.delete(`/api/v1/reviews/${reviewId}`, {
      headers: author.headers,
    });
    expect(allowed.status()).toBe(204);

    // после удаления рейтинг снова пересчитывается
    const tourAfter = await (
      await request.get(`/api/v1/tours/${tour._id}`)
    ).json();
    expect(tourAfter.data.data.ratingsQuantity).toBe(0);
  });
});
