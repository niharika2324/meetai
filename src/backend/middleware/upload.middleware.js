const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, '../../../uploads');

// Create the directory on startup if it doesn't exist
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_MIMES = new Set([
  'audio/mpeg',     // .mp3
  'audio/mp3',
  'audio/mp4',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/m4a',
  'audio/x-m4a',
  'video/mp4',      // screen-capture recordings (.mp4)
  'video/webm',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  // meetingId-timestamp.ext  →  avoids collisions, links file to meeting
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.audio';
    cb(null, `${req.params.id}-${Date.now()}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  if (ALLOWED_MIMES.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', `Unsupported type: ${file.mimetype}`));
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

/**
 * Express middleware that wraps multer.single('audio') and converts multer
 * errors into structured JSON responses instead of letting them bubble as 500s.
 */
function uploadSingle(req, res, next) {
  upload.single('audio')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      const messages = {
        LIMIT_FILE_SIZE: 'File exceeds the 25 MB limit.',
        LIMIT_UNEXPECTED_FILE: err.message || 'Unexpected file field.',
      };
      return res.status(400).json({
        success: false,
        message: messages[err.code] || `Upload error: ${err.message}`,
      });
    }

    // fileFilter rejection or unknown error
    return res.status(400).json({ success: false, message: err.message });
  });
}

module.exports = { uploadSingle, UPLOAD_DIR };
