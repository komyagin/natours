/**
 * Демонстрационные данные для интеграционных тестов.
 *
 * Набор фиксированный: тестовые сценарии ссылаются на туры по slug и на
 * пользователей по почте, поэтому состав должен быть предсказуемым.
 * Пользователей, которых создают сами тесты, здесь нет — они создаются
 * через API с уникальными адресами, чтобы параллельные тесты не мешали друг
 * другу.
 */

const TOURS = [
  {
    name: 'The Forest Hiker',
    duration: 5,
    maxGroupSize: 8,
    difficulty: 'medium',
    price: 1497,
    summary: 'Breathtaking hike through the Canadian Banff National Park',
    description:
      'Five days through pine forest, alpine lakes and glacier views.',
    imageCover: 'tour-1-cover.jpg',
    images: ['tour-1-1.jpg', 'tour-1-2.jpg', 'tour-1-3.jpg'],
    startDates: [
      new Date('2030-04-18'),
      new Date('2030-07-20'),
      new Date('2030-11-15'),
    ],
    ratingsAverage: 4.7,
    ratingsQuantity: 21,
    startLocation: {
      type: 'Point',
      coordinates: [-116.195, 51.165],
      description: 'Banff, Canada',
      day: 1,
    },
    locations: [
      {
        type: 'Point',
        coordinates: [-116.195, 51.165],
        description: 'Banff, Canada',
        day: 1,
      },
      {
        type: 'Point',
        coordinates: [-115.937, 51.416],
        description: 'Lake Louise',
        day: 3,
      },
    ],
  },
  {
    name: 'The City Wanderer',
    duration: 3,
    maxGroupSize: 15,
    difficulty: 'easy',
    price: 497,
    summary: 'Live the life of San Francisco with our guided city tour',
    description: 'Three days of hills, cable cars and the Pacific coastline.',
    imageCover: 'tour-2-cover.jpg',
    images: ['tour-2-1.jpg', 'tour-2-2.jpg'],
    startDates: [new Date('2030-05-05'), new Date('2030-09-12')],
    ratingsAverage: 4.4,
    ratingsQuantity: 45,
    startLocation: {
      type: 'Point',
      coordinates: [-122.4194, 37.7749],
      description: 'San Francisco, USA',
      day: 1,
    },
    locations: [
      {
        type: 'Point',
        coordinates: [-122.4194, 37.7749],
        description: 'San Francisco, USA',
        day: 1,
      },
    ],
  },
  {
    name: 'The Park Camper',
    duration: 10,
    maxGroupSize: 15,
    difficulty: 'medium',
    price: 1497,
    summary: 'Breathing in Nature in America’s national parks',
    description: 'Ten days of camping under the stars in Yosemite and Sequoia.',
    imageCover: 'tour-3-cover.jpg',
    images: ['tour-3-1.jpg', 'tour-3-2.jpg'],
    startDates: [new Date('2030-06-01')],
    ratingsAverage: 4.8,
    ratingsQuantity: 19,
    startLocation: {
      type: 'Point',
      coordinates: [-119.5387, 37.8651],
      description: 'Yosemite, USA',
      day: 1,
    },
    locations: [
      {
        type: 'Point',
        coordinates: [-119.5387, 37.8651],
        description: 'Yosemite, USA',
        day: 1,
      },
    ],
  },
  {
    name: 'The Sports Lover',
    duration: 14,
    maxGroupSize: 5,
    difficulty: 'difficult',
    price: 2497,
    summary: 'Surf, climb, paraglide and kayak in Costa Rica',
    description: 'Two weeks of non-stop action on both coasts of Costa Rica.',
    imageCover: 'tour-4-cover.jpg',
    images: ['tour-4-1.jpg', 'tour-4-2.jpg'],
    startDates: [new Date('2030-02-10')],
    ratingsAverage: 4.9,
    ratingsQuantity: 12,
    startLocation: {
      type: 'Point',
      coordinates: [-84.0817, 9.928],
      description: 'San José, Costa Rica',
      day: 1,
    },
    locations: [
      {
        type: 'Point',
        coordinates: [-84.0817, 9.928],
        description: 'San José, Costa Rica',
        day: 1,
      },
    ],
  },
];

const USERS = [
  {
    name: 'Jane Admin',
    email: 'admin@natours.test',
    password: 'Password123',
    passwordConfirm: 'Password123',
    role: 'admin',
  },
  {
    name: 'Oliver User',
    email: 'user@natours.test',
    password: 'Password123',
    passwordConfirm: 'Password123',
    role: 'user',
  },
  {
    name: 'Mia Second',
    email: 'second@natours.test',
    password: 'Password123',
    passwordConfirm: 'Password123',
    role: 'user',
  },
];

/**
 * Наполняет базу демонстрационными турами, пользователями и парой отзывов.
 * Вызывается один раз при старте тестового сервера.
 */
module.exports = async function seed() {
  const Tour = require('./../models/tourModel');
  const User = require('./../models/userModel');
  const Review = require('./../models/reviewModel');

  await Promise.all([
    Tour.deleteMany(),
    User.deleteMany(),
    Review.deleteMany(),
  ]);

  const users = await User.create(USERS);
  const tours = await Tour.create(TOURS);

  const hiker = tours.find((tour) => tour.slug === 'the-forest-hiker');
  await Review.create([
    {
      review: 'Simply amazing tour, the guides were great!',
      rating: 5,
      tour: hiker._id,
      user: users.find((user) => user.email === 'user@natours.test')._id,
    },
    {
      review: 'Good tour, but the weather could have been better.',
      rating: 4,
      tour: hiker._id,
      user: users.find((user) => user.email === 'second@natours.test')._id,
    },
  ]);

  return { tours, users };
};

module.exports.TOURS = TOURS;
module.exports.USERS = USERS;
