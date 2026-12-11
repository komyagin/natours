const APIFeatures = require('./../../utils/apiFeatures');

/**
 * Поддельный построитель запроса Mongoose: APIFeatures ничего не знает о базе
 * и только вызывает цепочку методов, поэтому подмена дешёвая.
 */
const fakeQuery = () => {
  const calls = {
    find: [],
    sort: [],
    select: [],
    skip: [],
    limit: [],
  };
  const query = {
    calls,
    find: (filter) => {
      calls.find.push(filter);
      return query;
    },
    sort: (value) => {
      calls.sort.push(value);
      return query;
    },
    select: (value) => {
      calls.select.push(value);
      return query;
    },
    skip: (value) => {
      calls.skip.push(value);
      return query;
    },
    limit: (value) => {
      calls.limit.push(value);
      return query;
    },
  };
  return query;
};

describe('APIFeatures', () => {
  it('превращает gte/gt/lte/lt в операторы MongoDB', () => {
    const query = fakeQuery();
    new APIFeatures(query, {
      difficulty: 'easy',
      price: { gte: 100, lte: 500 },
    }).filter();

    expect(query.calls.find[0]).toEqual({
      difficulty: 'easy',
      price: { $gte: 100, $lte: 500 },
    });
  });

  it('не пропускает служебные параметры в фильтр', () => {
    const query = fakeQuery();
    new APIFeatures(query, {
      page: '2',
      sort: 'price',
      limit: '5',
      fields: 'name',
      difficulty: 'easy',
    }).filter();

    expect(query.calls.find[0]).toEqual({ difficulty: 'easy' });
  });

  it('сортирует по указанному полю и по дате создания по умолчанию', () => {
    const sorted = fakeQuery();
    new APIFeatures(sorted, { sort: 'price,-ratingsAverage' }).sort();
    expect(sorted.calls.sort[0]).toBe('price -ratingsAverage');

    const byDefault = fakeQuery();
    new APIFeatures(byDefault, {}).sort();
    expect(byDefault.calls.sort[0]).toBe('-createdAt');
  });

  it('ограничивает выборку полей', () => {
    const selected = fakeQuery();
    new APIFeatures(selected, { fields: 'name,price' }).limitFields();
    expect(selected.calls.select[0]).toBe('name price');

    const byDefault = fakeQuery();
    new APIFeatures(byDefault, {}).limitFields();
    expect(byDefault.calls.select[0]).toBe('-__v');
  });

  it('вычисляет смещение для второй страницы', () => {
    const query = fakeQuery();
    new APIFeatures(query, { page: '2', limit: '5' }).paginate();

    expect(query.calls.skip[0]).toBe(5);
    expect(query.calls.limit[0]).toBe(5);
  });

  it('без параметров отдаёт первую страницу целиком', () => {
    const query = fakeQuery();
    new APIFeatures(query, {}).paginate();

    expect(query.calls.skip[0]).toBe(0);
    expect(query.calls.limit[0]).toBe(100);
  });
});
