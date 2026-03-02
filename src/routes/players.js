const router = require('express').Router();
const c = require('../controllers/players');
router.get('/:id', c.getById);
module.exports = router;
