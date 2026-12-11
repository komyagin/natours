# Natours

Tour booking web application: a REST API plus server-rendered pages built with
Node.js, Express and MongoDB. People sign up, browse tours, leave reviews, and
administrators manage the catalogue.

This project started as a course exercise in Node, Express and MongoDB. It is
not a framework demo — the interesting parts are the data model (tours,
reviews with rating aggregation, users with roles), JWT authentication, and the
security middleware stack.

![CI](https://github.com/komyagin/natours/actions/workflows/ci.yml/badge.svg)

## Tech stack

| Concern        | Choice                                              |
| -------------- | --------------------------------------------------- |
| HTTP framework | Express 4                                           |
| Database       | MongoDB with Mongoose 9                             |
| Pages          | Pug templates rendered on the server                |
| Client JS      | ES modules bundled with esbuild (`public/js`)       |
| Auth           | JWT in an httpOnly cookie, or `Authorization: Bearer` |
| Tests          | Playwright (end-to-end, in-memory MongoDB)          |
| Node           | 22 or newer                                         |

## Requirements

- Node.js 22 or newer
- MongoDB 6 or newer — local install, a hosted cluster, or `docker run -d -p 27017:27017 mongo:7`
- Nothing else: the browser bundle is committed, and tests bring their own MongoDB

## Quick start

```bash
git clone git@github.com:komyagin/natours.git
cd natours
npm ci

cp config.env.example config.env   # then fill in DB_URL, DB_PASSWORD and JWT_SECRET
npm start
```

The app listens on `http://localhost:8000`. Without a `config.env` (or the
equivalent environment variables) it exits immediately and prints which
settings are missing.

To work on the code with auto-restart and request logging:

```bash
npm run start:dev      # nodemon + morgan
npm run watch:js       # rebuild public/js/bundle.js on change
```

## Configuration

Settings are read from `config.env` (git-ignored) or from the process
environment. Copy `config.env.example` and fill in the required values.

| Variable                | Required | Default | Purpose                                              |
| ----------------------- | -------- | ------- | ---------------------------------------------------- |
| `NODE_ENV`              | no       | —       | `development` adds request logging and stack traces  |
| `PORT`                  | no       | `8000`  | HTTP port                                            |
| `DB_URL`                | yes      | —       | MongoDB connection string, `<PASSWORD>` is substituted |
| `DB_PASSWORD`           | yes      | —       | Password substituted into `DB_URL`                   |
| `JWT_SECRET`            | yes      | —       | Signing key; use `openssl rand -hex 32`              |
| `JWT_EXPIRES_IN`        | yes      | —       | Token lifetime, e.g. `90d`                           |
| `JWT_COOKIE_EXPIRES_IN` | yes      | —       | Cookie lifetime in days                              |
| `RATE_LIMIT_MAX`        | no       | `100`   | Requests per window per IP under `/api`              |
| `RATE_LIMIT_WINDOW_MS`  | no       | 1 hour  | Rate limit window                                    |
| `EMAIL_HOST` / `EMAIL_PORT` / `EMAIL_LOGIN` / `EMAIL_PASSWORD` | for password resets | — | SMTP settings for `nodemailer` |
| `MAPBOX_ACCESS_TOKEN`   | no       | —       | Without it the route map on a tour page is skipped   |

The auth settings are required on purpose: a forgotten `JWT_SECRET` should stop
the app, not silently run with a guessable default.

## Scripts

| Command                 | What it does                                        |
| ----------------------- | --------------------------------------------------- |
| `npm start`             | Run the server                                       |
| `npm run start:dev`     | Run with nodemon and `NODE_ENV=development` logging  |
| `npm run build:js`      | Bundle `public/js/index.js` into `public/js/bundle.js` |
| `npm run watch:js`      | Rebuild the bundle on change                         |
| `npm run lint`          | ESLint (airbnb + prettier)                           |
| `npm test`              | Jest unit tests (none yet — see [Tests](#tests))     |
| `npm run test:e2e`      | Playwright end-to-end suite                          |
| `npm run test:e2e:headed` | Same, with a visible browser                       |

## API

Base path: `/api/v1`. Errors always come back as JSON with `status` and
`message`.

### Tours

| Method   | Path                                   | Access              |
| -------- | -------------------------------------- | ------------------- |
| `GET`    | `/tours`                               | public              |
| `POST`   | `/tours`                               | admin, lead-guide   |
| `GET`    | `/tours/top-5-cheap`                   | public              |
| `GET`    | `/tours/tour-stats`                    | authenticated       |
| `GET`    | `/tours/monthly-plan/:year`            | authenticated       |
| `GET`    | `/tours/tours-within/:distance/center/:latlng/unit/:unit` | authenticated |
| `GET`    | `/tours/distances/:latlng/unit/:unit`  | authenticated       |
| `GET`    | `/tours/:id`                           | public              |
| `PATCH`  | `/tours/:id`                           | admin, lead-guide   |
| `DELETE` | `/tours/:id`                           | admin, lead-guide   |

List endpoints support the usual query parameters: `?difficulty=medium&price[lte]=600&sort=-ratingsAverage,price&page=2&limit=10&fields=name,price`.

### Users and authentication

| Method   | Path                        | Access          |
| -------- | --------------------------- | ----------------- |
| `POST`   | `/users/signup`             | public            |
| `POST`   | `/users/login`              | public            |
| `GET`    | `/users/logout`             | public            |
| `POST`   | `/users/forgotPassword`     | public            |
| `PATCH`  | `/users/resetPassword/:token` | public          |
| `GET`    | `/users/me`                 | authenticated     |
| `PATCH`  | `/users/changePassword`     | authenticated     |
| `PATCH`  | `/users/updateMe`           | authenticated     |
| `PATCH`  | `/users/deleteMe`           | authenticated     |
| `GET`    | `/users`                    | admin             |
| `POST`   | `/users`                    | admin             |
| `GET`/`PATCH`/`DELETE` | `/users/:id`  | admin   |

`signup` accepts only `name`, `email`, `password` and `passwordConfirm` — a
posted `role` is ignored, so registration cannot grant admin rights.

### Reviews

| Method   | Path                        | Access                    |
| -------- | --------------------------- | --------------------------- |
| `GET`    | `/tours/:tourId/reviews`    | authenticated               |
| `POST`   | `/tours/:tourId/reviews`    | authenticated, role `user`  |
| `GET`    | `/reviews`                  | authenticated               |
| `PATCH`  | `/reviews/:id`              | owner or admin              |
| `DELETE` | `/reviews/:id`              | owner or admin              |

Creating, updating or deleting a review recalculates the tour's
`ratingsAverage` and `ratingsQuantity`.

### Bookings

`GET /booking/checkout-session/:tourId` answers **501 Not Implemented** — the
Stripe checkout was never finished.

## Pages

| Path          | Description                                            |
| ------------- | ------------------------------------------------------ |
| `/`           | Tour cards                                             |
| `/tour/:slug` | Tour details, reviews, route map (needs a Mapbox token) |
| `/login`      | Login form (works with and without JavaScript)         |
| `/signup`     | Registration form                                      |
| `/me`         | Profile: update details and change password            |
| `/logout`     | Clears the session cookie and returns to the front page |

## Errors

| Status | Meaning                                                             |
| ------ | ------------------------------------------------------------------- |
| `400`  | Invalid input: failed validation, malformed ObjectId, duplicate value |
| `401`  | Missing, invalid or expired token; wrong credentials                |
| `403`  | Authenticated but not allowed (wrong role, someone else's review)   |
| `404`  | No such document or route                                           |
| `501`  | Checkout, not implemented                                           |
| `500`  | Unexpected failure — details go to the server log, not to the client |

`429` is returned by the rate limiter after `RATE_LIMIT_MAX` requests per IP
within the window.

## Tests

Two layers, and neither needs a database you have to set up.

```bash
npm test              # Jest unit tests
npm run test:e2e      # Playwright end-to-end suite
```

**Unit tests** (`tests/unit/`) cover the pure logic: query building in
`utils/apiFeatures.js` and the error mapping in `controllers/errorController.js`.

**End-to-end tests** run against a real HTTP server. `tests/server.js` starts an
in-memory MongoDB (`mongodb-memory-server`), seeds it with `tests/seed.js` and
boots the app — so no external database and no fixtures to clean up afterwards.
Everything that is not `localhost` is blocked during a run, so a CDN outage
cannot fail the suite.

| File                        | Covers                                                            |
| --------------------------- | ----------------------------------------------------------------- |
| `tests/pages.spec.js`       | Tour list and details, 404 pages, anonymous navigation            |
| `tests/auth.spec.js`        | Login, logout, registration, wrong password, session cookie       |
| `tests/no-js.spec.js`       | The same forms with JavaScript disabled                           |
| `tests/api-tours.spec.js`   | Filtering, sorting, route ordering, permissions, 204 without body |
| `tests/api-users.spec.js`   | Signup, login, token handling, password change, profile deletion  |
| `tests/api-reviews.spec.js` | Review creation, rating recalculation, ownership checks           |

End-to-end tests share one database and run in parallel, so anything a test
creates gets a unique email or tour name.

## Project layout

```
app.js                 Express app: middleware, routers, error handling
server.js              Environment checks, DB connection, HTTP server
controllers/           Request handlers, one module per resource
  handlerFactory.js    Generic CRUD reused by tours and reviews
models/                Mongoose schemas, hooks and aggregation helpers
routes/                URL prefixes and access rules
utils/                 AppError, catchAsync, APIFeatures, mailer
views/                 Pug templates
public/js/             Browser sources; bundle.js is the esbuild output
tests/                 Playwright specs, test server and seed data
```

## Known limitations

- **Checkout is a stub.** The booking controller returns 501; there is no
  booking model and no Stripe integration.
- **Password reset needs SMTP.** Without `EMAIL_*` settings the reset endpoint
  responds 500 after rolling the token back.
- **`xss-clean` and `express-mongo-sanitize` are unmaintained.** They still work
  on Express 4, but both are deprecated upstream and the second one does not
  work on Express 5.
- **Express 4.** Moving to Express 5 means rewriting the catch-all route and
  replacing the two sanitising middleware above.
- **Uploaded avatars are written to `public/img/users`.** On a containerised
  deployment that directory needs to be a volume.
- **The Mapbox token from the course materials is still in the git history.**
  It has been removed from the working tree and from the build, but rewriting
  published history is not something to do quietly. The token belongs to the
  course author, not to this project, and it is read-only and domain-restricted
  upstream — revoke it if it was ever yours.

## License

ISC — see [LICENSE](LICENSE).
