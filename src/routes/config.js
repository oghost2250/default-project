const express = require('express');

function createConfigRouter() {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json({
      discordInviteUrl: process.env.DISCORD_INVITE_URL || '#',
      contactEmail: process.env.CLUB_CONTACT_EMAIL || 'root.club@example.com'
    });
  });

  return router;
}

module.exports = { createConfigRouter };
