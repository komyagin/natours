const express = require('express');
const tourController = require('./../controllers/tourController');
const authController = require('./../controllers/authController');
const reviewRouter = require('././reviewRoutes');

const router = express.Router();

router.use('/:tourId/reviews', reviewRouter);

// Специальные маршруты обязаны идти до /:id — иначе Express сначала матчит
// /:id, и «tour-stats» уходит в ObjectId с ошибкой приведения типа (500).
router
  .route('/tour-stats')
  .get(authController.protect, tourController.getTourStats);

router
  .route('/top-5-cheap')
  .get(tourController.aliasTopTours, tourController.getAllTours);

router
  .route('/monthly-plan/:year')
  .get(authController.protect, tourController.getMonthlyPlan);

router
  .route('/tours-within/:distance/center/:latlng/unit/:unit')
  .get(authController.protect, tourController.getToursWithin);

router
  .route('/distances/:latlng/unit/:unit')
  .get(authController.protect, tourController.getDistances);

router
  .route('/')
  .get(tourController.getAllTours)
  .post(
    authController.protect,
    authController.restrictTo('admin', 'lead-guide'),
    tourController.addTour,
  );

router
  .route('/:id')
  .get(tourController.getTour)
  .patch(
    authController.protect,
    authController.restrictTo('admin', 'lead-guide'),
    tourController.updateTour,
  )
  .delete(
    authController.protect,
    authController.restrictTo('admin', 'lead-guide'),
    tourController.deleteTour,
  );

module.exports = router;
