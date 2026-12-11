const AppError = require('./../utils/appError');

/**
 * Оформление заказа через Stripe не реализовано: в исходном виде функция была
 * пустой, поэтому запрос не получал ответа и висел до таймаута. Заглушка
 * отвечает честно — 501 Not Implemented.
 */
exports.getCheckoutSession = (req, res, next) => {
  next(new AppError('Checkout is not implemented yet.', 501));
};
