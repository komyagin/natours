const AppError = require('./../utils/appError');

const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const isDuplicateKeyError = (err) =>
  err.code === 11000 || err.cause?.code === 11000;

const handleDuplicateFieldsDB = (err) => {
  // Mongoose 9 оборачивает ошибку драйвера: код 11000 уезжает в cause, а в
  // message попадает текст, указанный в схеме (например, «This email is already
  // in use»). Такой текст полезнее технического E11000, поэтому пробуем его
  // первым — иначе клиенту пришлось бы читать про dup key.
  const candidates = [
    err.message,
    err.errmsg,
    err.cause?.message,
    err.cause?.errmsg,
  ].filter((text) => typeof text === 'string' && text.length > 0);
  const friendly = candidates.find((text) => !text.startsWith('E11000'));
  if (friendly) {
    return new AppError(friendly, 400);
  }

  const technical = candidates[0] || '';
  const match = technical.match(/(["'])(\\?.)*?\1/);
  return new AppError(
    `Duplicate field value: ${match ? match[0] : technical}. Please use another value`,
    400,
  );
};

const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map((el) => el.message);
  const message = `Invalid input data. ${errors.join('. ')}`;
  return new AppError(message, 400);
};

const handleJWTError = () =>
  new AppError('Invalid token. Please log in again!', 401);

const handleJWTExpiredError = () =>
  new AppError('Your token has expired! Please log in again!', 401);

const sendErrorDev = (err, req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(err.statusCode).json({
      status: err.status,
      error: err,
      message: err.message,
      stack: err.stack,
    });
  }

  return res.status(err.statusCode).render('error', {
    title: 'Something went wrong',
    msg: err.message,
  });
};

const sendErrorProd = (err, req, res) => {
  const isApiRequest = req.originalUrl.startsWith('/api');

  // Ошибка известна и безопасна для клиента — отдаём её как есть
  if (err.isOperational) {
    if (isApiRequest) {
      return res.status(err.statusCode).json({
        status: err.status,
        message: err.message,
      });
    }
    return res.status(err.statusCode).render('error', {
      title: 'Something went wrong',
      msg: err.message,
    });
  }

  // Неизвестная ошибка: подробности только в логи, наружу — общий текст
  console.error('ERROR 🔥', err);
  if (!isApiRequest) {
    return res.status(500).render('error', {
      title: 'Something went wrong',
      msg: 'Please try again later',
    });
  }
  return res.status(500).json({
    status: 'error',
    message: 'Something went very wrong!',
  });
};

module.exports = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Технические ошибки Mongoose и jsonwebtoken превращаем в понятные клиенту
  // один раз — иначе в dev и production коды ответов расходились.
  let error = err;
  if (error.name === 'CastError') error = handleCastErrorDB(error);
  if (isDuplicateKeyError(error)) error = handleDuplicateFieldsDB(error);
  if (error.name === 'ValidationError') error = handleValidationErrorDB(error);
  if (error.name === 'JsonWebTokenError') error = handleJWTError();
  if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, req, res);
  } else {
    sendErrorProd(error, req, res);
  }
};
