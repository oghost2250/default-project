require('dotenv').config();

const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

module.exports = createApp({ db: createDb() });
