require('dotenv').config();

const { createDb } = require('./db');
const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3000;
const db = createDb();

createApp({ db }).listen(port, () => {
  console.log(`ROOT Club site listening on http://localhost:${port}`);
});
