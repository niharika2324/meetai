const router = require('express').Router();
const {
  list,
  create,
  getById,
  remove,
  toggleActionItem,
  updateTranscript,
  uploadAudio,
} = require('../controllers/MeetingController');
const { processMeeting } = require('../controllers/AIController');
const { protect } = require('../middleware/authMiddleware');
const { uploadSingle } = require('../middleware/upload.middleware');

// All meeting routes require authentication
router.use(protect);

router.get('/', list);
router.post('/', create);
router.get('/:id', getById);
router.delete('/:id', remove);
router.patch('/:id', updateTranscript);
router.patch('/:id/actions/:actionId', toggleActionItem);
router.post('/:id/audio', uploadSingle, uploadAudio);
router.post('/:id/process', processMeeting);

module.exports = router;
