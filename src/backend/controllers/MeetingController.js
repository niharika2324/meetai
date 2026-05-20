const fs = require('fs');
const Meeting = require('../models/Meeting');
const NoteSummary = require('../models/NoteSummary');

// GET /api/meetings
async function list(req, res, next) {
  try {
    const meetings = await Meeting.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .select('-transcript -audio.storagePath'); // omit heavy fields from list view

    res.json({ success: true, data: meetings });
  } catch (err) {
    next(err);
  }
}

// POST /api/meetings
// Body: { title, date?, transcript, pastedTranscript? }
async function create(req, res, next) {
  try {
    const { title, date, transcript, pastedTranscript } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }

    const meeting = await Meeting.create({
      title,
      date: date || Date.now(),
      userId: req.user._id,
      transcript: transcript || null,
      pastedTranscript: Boolean(pastedTranscript),
      // If a transcript was pasted, mark ready for LLM processing
      status: transcript ? 'processing' : 'pending',
    });

    res.status(201).json({ success: true, data: meeting });
  } catch (err) {
    next(err);
  }
}

// GET /api/meetings/:id
async function getById(req, res, next) {
  try {
    const meeting = await Meeting.findOne({ _id: req.params.id, userId: req.user._id });

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    // Attach notes if they exist
    const notes = await NoteSummary.findOne({ meetingId: meeting._id });

    res.json({ success: true, data: { meeting, notes: notes || null } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/meetings/:id
async function remove(req, res, next) {
  try {
    const meeting = await Meeting.findOneAndDelete({ _id: req.params.id, userId: req.user._id });

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    // Clean up associated notes
    await NoteSummary.deleteOne({ meetingId: meeting._id });

    res.json({ success: true, message: 'Meeting deleted' });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/meetings/:id/actions/:actionId
// Body: { status: 'done' | 'pending' }
async function toggleActionItem(req, res, next) {
  try {
    const { status } = req.body;

    if (!['done', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'status must be "done" or "pending"' });
    }

    // Verify the meeting belongs to this user
    const meeting = await Meeting.findOne({ _id: req.params.id, userId: req.user._id });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    const notes = await NoteSummary.findOneAndUpdate(
      { meetingId: req.params.id, 'actionItems._id': req.params.actionId },
      {
        $set: {
          'actionItems.$.status': status,
          'actionItems.$.doneAt': status === 'done' ? new Date() : null,
        },
      },
      { new: true }
    );

    if (!notes) {
      return res.status(404).json({ success: false, message: 'Action item not found' });
    }

    res.json({ success: true, data: notes });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/meetings/:id
// Body: { transcript, pastedTranscript? }
async function updateTranscript(req, res, next) {
  try {
    const { transcript } = req.body;

    if (!transcript || !transcript.trim()) {
      return res.status(400).json({ success: false, message: 'Transcript text is required' });
    }

    const meeting = await Meeting.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { transcript: transcript.trim(), pastedTranscript: true, status: 'pending' },
      { new: true }
    );

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    res.json({ success: true, data: meeting });
  } catch (err) {
    next(err);
  }
}

// POST /api/meetings/:id/audio  (after uploadSingle middleware)
async function uploadAudio(req, res, next) {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ success: false, message: 'No audio file received' });
  }

  let meeting;
  try {
    meeting = await Meeting.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      {
        // Store metadata; storagePath is what ASR service reads from disk
        'audio.filename':    file.originalname,
        'audio.storagePath': file.path,
        'audio.mimeType':    file.mimetype,
        'audio.sizeBytes':   file.size,
        // Clear any previous pasted transcript so ASR runs fresh
        transcript:          null,
        pastedTranscript:    false,
        status:              'pending',
        errorMessage:        null,
      },
      { new: true }
    );
  } catch (err) {
    // DB failed — delete the orphaned file so disk doesn't fill up
    fs.unlink(file.path, () => {});
    return next(err);
  }

  if (!meeting) {
    fs.unlink(file.path, () => {});
    return res.status(404).json({ success: false, message: 'Meeting not found' });
  }

  res.json({ success: true, data: meeting });
}

module.exports = { list, create, getById, remove, toggleActionItem, updateTranscript, uploadAudio };
