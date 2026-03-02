const router = require('express').Router();
const c = require('../controllers/teams');
router.get('/:id', c.getById);
module.exports = router;
