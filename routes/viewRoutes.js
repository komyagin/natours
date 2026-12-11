const express = require('express');
const viewController = require('./../controllers/viewController');
const authController = require('./../controllers/authController');

const router = express.Router();

router.use(authController.isLoggedIn);

router.get('/', viewController.getOverview);
router.get('/tour/:slug', viewController.getTour);

router.get('/login', viewController.getLogin);
router.post('/login', authController.loginWeb);

router.get('/signup', viewController.getSignup);
router.post('/signup', authController.signupWeb);

router.get('/logout', authController.logoutWeb);

// Для страниц гость — это не ошибка 401, а редирект на форму входа
router.get('/me', viewController.restrictToPage, viewController.getAccount);

module.exports = router;
