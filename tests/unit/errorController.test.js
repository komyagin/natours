const handler = require('./../../controllers/errorController');
const AppError = require('./../../utils/appError');

/** Ответ-заглушка: запоминает статус, JSON и вызов render. */
const fakeResponse = () => ({
  statusCode: null,
  body: null,
  template: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
  render(template, locals) {
    this.template = { name: template, locals };
    return this;
  },
});

const handle = (error, url = '/api/v1/tours') => {
  const res = fakeResponse();
  handler(error, { originalUrl: url }, res, () => {});
  return res;
};

describe('globalErrorHandler', () => {
  const environments = ['development', 'production'];

  afterEach(() => {
    delete process.env.NODE_ENV;
  });

  environments.forEach((environment) => {
    describe(`в режиме ${environment}`, () => {
      beforeEach(() => {
        process.env.NODE_ENV = environment;
      });

      it('ошибку приведения ObjectId отвечает как 400', () => {
        const error = new Error('Cast to ObjectId failed');
        error.name = 'CastError';
        error.path = '_id';
        error.value = 'not-an-id';

        expect(handle(error).statusCode).toBe(400);
      });

      it('дубликат значения отвечает как 400', () => {
        const error = new Error(
          'E11000 duplicate key error collection: x.tours index: name_1',
        );
        error.code = 11000;

        expect(handle(error).statusCode).toBe(400);
      });

      it('дубликат, завёрнутый Mongoose, тоже 400 и текст из схемы', () => {
        const driverError = new Error('E11000 duplicate key error');
        driverError.code = 11000;
        const error = new Error('This email is already in use');
        error.cause = driverError;

        const res = handle(error);
        expect(res.statusCode).toBe(400);
        expect(res.body.message).toBe('This email is already in use');
      });

      it('ошибку валидации схемы отвечает как 400 со списком полей', () => {
        const error = new Error('Tour validation failed');
        error.name = 'ValidationError';
        error.errors = {
          name: { message: 'A tour must have a name' },
          price: { message: 'A tour must have a price' },
        };

        const res = handle(error);
        expect(res.statusCode).toBe(400);
        expect(res.body.message).toContain('A tour must have a name');
      });

      it('битый и просроченный JWT отвечает как 401', () => {
        const broken = new Error('jwt malformed');
        broken.name = 'JsonWebTokenError';
        expect(handle(broken).statusCode).toBe(401);

        const expired = new Error('jwt expired');
        expired.name = 'TokenExpiredError';
        expect(handle(expired).statusCode).toBe(401);
      });

      it('операционную ошибку страницы рендерит шаблоном, а не JSON', () => {
        const res = handle(
          new AppError('There is no tour with this name', 404),
          '/tour/nope',
        );

        expect(res.statusCode).toBe(404);
        expect(res.template.name).toBe('error');
      });
    });
  });

  it('в production неизвестная ошибка не отдаёт подробности наружу', () => {
    process.env.NODE_ENV = 'production';
    // обработчик пишет неизвестные ошибки в лог — в тесте это только шум
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = handle(new Error('secret internal detail'));

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe('Something went very wrong!');
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it('в development неизвестная ошибка приходит со стеком', () => {
    process.env.NODE_ENV = 'development';
    const res = handle(new Error('visible in development only'));

    expect(res.statusCode).toBe(500);
    expect(res.body.stack).toBeDefined();
  });
});
