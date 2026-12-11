const { promisify } = require('util');

const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const User = require('./../models/userModel');
const AppError = require('./../utils/appError');
const catchAsync = require('./../utils/catchAsync');
const sendEmail = require('./../utils/email');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

/**
 * Куки с токеном живёт столько же, сколько сам токен, и только по HTTPS:
 * флаг secure ставится по факту защищённого соединения, а не по NODE_ENV —
 * иначе приложение за обычным HTTP-прокси вообще не умеет логиниться.
 */
const cookieOptions = (req) => ({
  expires: new Date(
    Date.now() + process.env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000,
  ),
  httpOnly: true,
  sameSite: 'lax',
  secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
});

const createSendToken = (user, statusCode, req, res) => {
  const token = signToken(user._id);
  res.cookie('jwt', token, cookieOptions(req));
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

/**
 * Проверка пары «почта — пароль». Общая для JSON-API и для формы входа:
 * раньше логика была зашита прямо в обработчик и повторять её было негде.
 */
const authenticate = async (email, password) => {
  if (!email || !password) {
    throw new AppError('Please provide email and password!', 400);
  }
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.correctPassword(password, user.password))) {
    throw new AppError('Incorrect email or password', 401);
  }
  return user;
};

exports.signup = catchAsync(async (req, res, next) => {
  const newUser = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
  });
  createSendToken(newUser, 201, req, res);
});

exports.login = catchAsync(async (req, res, next) => {
  const user = await authenticate(req.body.email, req.body.password);
  createSendToken(user, 200, req, res);
});

/**
 * Вход из формы /login без JavaScript: тот же самый токен кладётся в куку,
 * но клиенту возвращается страница, а не JSON. Ошибки возвращаются на ту же
 * форму — показывать посетителю страницу «что-то пошло не так» из-за опечатки
 * в пароле не за что.
 */
exports.loginWeb = catchAsync(async (req, res, next) => {
  try {
    const user = await authenticate(req.body.email, req.body.password);
    res.cookie('jwt', signToken(user._id), cookieOptions(req));
    return res.redirect('/');
  } catch (err) {
    if (!(err instanceof AppError)) return next(err);
    return res.status(err.statusCode).render('login', {
      title: 'Login',
      message: err.message,
    });
  }
});

/** Регистрация из формы /signup. Повторяет JSON-API, но отвечает страницей. */
exports.signupWeb = catchAsync(async (req, res, next) => {
  try {
    const newUser = await User.create({
      name: req.body.name,
      email: req.body.email,
      password: req.body.password,
      passwordConfirm: req.body.passwordConfirm,
    });
    res.cookie('jwt', signToken(newUser._id), cookieOptions(req));
    return res.redirect('/');
  } catch (err) {
    // Mongoose 9 кладёт код дубликата в cause, а не в саму ошибку
    const isDuplicate = err.code === 11000 || err.cause?.code === 11000;
    if (err.name === 'ValidationError' || isDuplicate) {
      const message = isDuplicate
        ? err.message || 'This email is already in use'
        : Object.values(err.errors)
            .map((field) => field.message)
            .join('. ');
      return res.status(400).render('signup', {
        title: 'Sign up',
        message,
      });
    }
    return next(err);
  }
});

/** Выход из формы: кука снимается, пользователя — на главную. */
exports.logoutWeb = (req, res) => {
  res.clearCookie('jwt');
  res.redirect('/');
};

exports.aliasUserFields = (req, res, next) => {
  req.query.fields = 'name,email';
  next();
};

exports.logout = (req, res) => {
  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({ status: 'success' });
};

exports.protect = catchAsync(async (req, res, next) => {
  // Getting token and check of it's there
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies.jwt && req.cookies.jwt !== 'loggedout') {
    token = req.cookies.jwt;
  }
  if (!token) {
    return next(
      new AppError('You are not logged in! Please login to get access', 401),
    );
  }
  // Verification token
  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  // Check if user still exists
  const freshUser = await User.findById(decoded.id);
  if (!freshUser) {
    return next(
      new AppError(
        'The user belonging to the token does not longer exist!',
        401,
      ),
    );
  }
  // Check if user changed password after the token was issued
  if (freshUser.changedPasswordAfter(decoded.iat)) {
    return next(
      new AppError('User recently changed password! Please log in again!', 401),
    );
  }
  // Grant access to protected route
  req.user = freshUser;
  next();
});

// Only for rendered pages, no errors!
exports.isLoggedIn = async (req, res, next) => {
  if (req.cookies.jwt && req.cookies.jwt !== 'loggedout') {
    try {
      // 1) verify token
      const decoded = await promisify(jwt.verify)(
        req.cookies.jwt,
        process.env.JWT_SECRET,
      );

      // 2) Check if user still exists
      const currentUser = await User.findById(decoded.id);
      if (!currentUser) {
        return next();
      }

      // 3) Check if user changed password after the token was issued
      if (currentUser.changedPasswordAfter(decoded.iat)) {
        return next();
      }

      // THERE IS A LOGGED IN USER
      res.locals.user = currentUser;
      return next();
    } catch (err) {
      return next();
    }
  }
  next();
};

exports.restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission', 403));
    }
    next();
  };

exports.forgotPassword = catchAsync(async (req, res, next) => {
  // Get user based on posted email
  const user = await User.findOne({ email: req.body.email });

  // Ответ одинаковый и для существующей, и для несуществующей почты:
  // иначе эндпоинт работает как проверка «есть ли у вас аккаунт».
  const genericResponse = {
    status: 'success',
    message: 'If such an email exists, a reset token has been sent',
  };
  if (!user) {
    return res.status(200).json(genericResponse);
  }

  // Generate random reset token
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  // Send it to user's email
  const resetURL = `${req.protocol}://${req.get(
    'host',
  )}/api/v1/users/resetPassword/${resetToken}`;
  const message = `Forgot your password? Submit a PATCH request with your new password and passwordConfirm to: ${resetURL}.
  \n If you didn't forgot your password, please ignore this email!`;
  try {
    await sendEmail({
      email: user.email,
      subject: 'Your password reset token (valid for 10 min)',
      message,
    });
    res.status(200).json(genericResponse);
  } catch (err) {
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });
    return next(
      new AppError(
        'There was an error sending the email. Try again later!',
        500,
      ),
    );
  }
});

exports.resetPassword = catchAsync(async (req, res, next) => {
  // Get user based on the token
  const hashedToken = crypto
    .createHash('sha256')
    .update(req.params.token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });

  // If token has not expired, and there is user, set the new password
  if (!user) {
    return next(new AppError('Token is invalid or expired!', 400));
  }
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  // Update changedPasswordAt property for the user
  // Log the user in, send JWT
  createSendToken(user, 200, req, res);
});

exports.updatePassword = catchAsync(async (req, res, next) => {
  // Get user from the collection
  const user = await User.findById(req.user.id).select('+password');

  // Текущий и новый пароль — разные поля. Когда оба брались из одного
  // req.body.password, проверка «введите текущий пароль» ничего не проверяла.
  if (!(await user.correctPassword(req.body.passwordCurrent, user.password))) {
    return next(new AppError('Your current password is wrong.', 401));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  await user.save();

  // Log user in, send JWT
  createSendToken(user, 200, req, res);
});
