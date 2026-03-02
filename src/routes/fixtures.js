const router = require('express').Router();
const c = require('../controllers/fixtures');
router.get('/live', c.getLive);
router.get('/date/:date', c.getByDate);
router.get('/:id/detail', c.getDetail);
module.exports = router;
