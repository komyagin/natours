/**
 * Тестовый сервер: поднимает in-memory MongoDB, наполняет её демонстрационными
 * данными и запускает приложение. Внешний MongoDB для прогона тестов не нужен —
 * ни на рабочей машине, ни в CI.
 *
 * Запускается Playwright через webServer в playwright.config.js.
 */
const DEFAULTS = {
  // production выбран намеренно: именно в этом режиме работает «боевой»
  // путь обработки ошибок, и куки проверяются так же, как на проде.
  NODE_ENV: 'production',
  PORT: '4000',
  JWT_SECRET: 'test-secret-not-for-production',
  JWT_EXPIRES_IN: '90d',
  JWT_COOKIE_EXPIRES_IN: '90',
  // Тестов заведомо больше сотни, иначе ограничитель начал бы отвечать 429
  RATE_LIMIT_MAX: '100000',
};

Object.entries(DEFAULTS).forEach(([name, value]) => {
  if (!process.env[name]) process.env[name] = value;
});

const start = async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const mongod = await MongoMemoryServer.create();

  process.env.DB_URL = mongod.getUri('natours-test');
  process.env.DB_PASSWORD = 'not-used';

  const mongoose = require('mongoose');
  await mongoose.connect(process.env.DB_URL);

  const app = require('./../app');
  await require('./seed')();

  const server = app.listen(Number(process.env.PORT), () => {
    console.log(`Test server on http://127.0.0.1:${process.env.PORT}`);
  });

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
};

start().catch((err) => {
  console.error('Test server failed to start:', err);
  process.exit(1);
});
