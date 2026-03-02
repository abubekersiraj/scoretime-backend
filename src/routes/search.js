const router = require('express').Router();
const c = require('../controllers/search');
router.get('/', c.search);
module.exports = router;
