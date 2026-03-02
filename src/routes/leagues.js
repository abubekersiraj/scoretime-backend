const router = require('express').Router();
const c = require('../controllers/leagues');
router.get('/', c.getTracked);
router.get('/:leagueId/top/:category', c.getTopPlayers);
module.exports = router;
