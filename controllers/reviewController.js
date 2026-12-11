const Review = require('./../models/reviewModel');
const AppError = require('./../utils/appError');
const catchAsync = require('./../utils/catchAsync');
const factory = require('./handlerFactory');

exports.setTourUserIds = (req, res, next) => {
  if (!req.body.tour) req.body.tour = req.params.tourId;
  if (!req.body.user) req.body.user = req.user.id;
  next();
};

/**
 * Проверка, что отзыв принадлежит текущему пользователю (администратору можно
 * всё). Без неё restrictTo('user', 'admin') пропускала любого вошедшего в
 * систему к чужому отзыву: поправить или удалить можно было что угодно.
 */
exports.ensureOwnership = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);
  if (!review) {
    return next(new AppError('Review not found', 404));
  }

  const ownerId = (review.user._id || review.user).toString();
  if (ownerId !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not allowed to modify someone else`s review', 403),
    );
  }

  next();
});

exports.getAllReviews = factory.getAll(Review);
exports.getReview = factory.getOne(Review);
exports.addNewReview = factory.createOne(Review);
exports.updateReview = factory.updateOne(Review);
exports.deleteReview = factory.deleteOne(Review);
