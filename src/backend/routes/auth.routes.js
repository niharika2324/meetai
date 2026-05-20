const router = require('express').Router();
const { signup, login, getMe } = require('../controllers/AuthController');
const { protect } = require('../middleware/authMiddleware');

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', protect, getMe);

module.exports = router;
