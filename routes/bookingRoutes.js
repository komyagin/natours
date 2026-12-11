const express = require('express');
const bookingController = require('./../controllers/bookingController');
const authController = require('./../controllers/authController');

const router = express.Router();

// Ведущий слэш обязателен: без него Express склеивает путь монтирования и путь
// маршрута в /api/v1/bookingcheckout-session/:tourId, и эндпоинт недоступен.
router.get(
  '/checkout-session/:tourId',
  authController.protect,
  bookingController.getCheckoutSession,
);

module.exports = router;
