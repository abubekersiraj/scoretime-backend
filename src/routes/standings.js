const router = require('express').Router();
const c = require('../controllers/standings');
router.get('/:leagueId', c.getByLeague);
module.exports = router;
