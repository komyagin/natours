const mongoose = require('mongoose');
const dotenv = require('dotenv');

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception! 💣 Shutting down...');
  console.error(err.name, err.message, err.stack);
  process.exit(1);
});

dotenv.config({ path: `${__dirname}/config.env` });

const app = require('./app');

const requiredSettings = [
  'DB_URL',
  'DB_PASSWORD',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'JWT_COOKIE_EXPIRES_IN',
];
const missing = requiredSettings.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(
    `Не заданы переменные окружения: ${missing.join(', ')}.\n` +
      'Скопируйте config.env.example в config.env и заполните значения.',
  );
  process.exit(1);
}

const DB = process.env.DB_URL.replace('<PASSWORD>', process.env.DB_PASSWORD);

const start = async () => {
  try {
    await mongoose.connect(DB);
    console.log('DB connection successful');
  } catch (err) {
    // Раньше у connect не было обработчика отказа: при недоступной базе
    // процесс падал с «unhandled rejection» и без внятного сообщения.
    console.error('DB connection failed:', err.message);
    process.exit(1);
  }

  const port = process.env.PORT || 8000;
  const server = app.listen(port, () => {
    console.log(`App running on port ${port}...`);
  });

  process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection! 💣 Shutting down...');
    console.error(err.name, err.message, err.stack);
    server.close(() => process.exit(1));
  });

  // Останавливаемся по сигналу оркестратора: сначала доделываем текущие
  // запросы, потом закрываем соединение с базой.
  const shutdown = () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

start();
