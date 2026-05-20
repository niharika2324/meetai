const Meeting = require('../models/Meeting');
const NoteSummary = require('../models/NoteSummary');
const { transcribeAudio } = require('../services/asr.service');
const { extractNotes } = require('../services/llm.service');

// POST /api/meetings/:id/process
async function processMeeting(req, res, next) {
  const { id } = req.params;

  let meeting;
  try {
    meeting = await Meeting.findOne({ _id: id, userId: req.user._id });
    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    if (meeting.status === 'transcribing' || meeting.status === 'processing') {
      return res.status(409).json({ success: false, message: 'Meeting is already being processed' });
    }

    // ── Step 1: Transcribe audio if no transcript exists ────────────────────
    if (!meeting.transcript) {
      if (!meeting.audio?.storagePath) {
        return res.status(400).json({
          success: false,
          message: 'No transcript or audio file found. Upload audio or paste a transcript first.',
        });
      }

      await Meeting.findByIdAndUpdate(id, { status: 'transcribing' });

      const transcript = await transcribeAudio(
        meeting.audio.storagePath,
        meeting.audio.mimeType
      );

      meeting = await Meeting.findByIdAndUpdate(
        id,
        { transcript, status: 'processing' },
        { new: true }
      );
    } else {
      await Meeting.findByIdAndUpdate(id, { status: 'processing' });
    }

    // ── Step 2: Extract structured notes via LLM ────────────────────────────
    const { summary, decisions, actionItems, modelUsed } = await extractNotes(meeting.transcript);

    // ── Step 3: Upsert NoteSummary ──────────────────────────────────────────
    const notes = await NoteSummary.findOneAndUpdate(
      { meetingId: id },
      {
        meetingId: id,
        summary,
        decisions,
        actionItems,
        modelUsed,
        generatedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // ── Step 4: Mark meeting as done ────────────────────────────────────────
    meeting = await Meeting.findByIdAndUpdate(id, { status: 'done' }, { new: true });

    res.json({ success: true, data: { meeting, notes } });
  } catch (err) {
    // Surface the error on the meeting record so the UI can show it
    if (meeting?._id) {
      await Meeting.findByIdAndUpdate(id, {
        status: 'error',
        errorMessage: err.message,
      }).catch(() => {}); // best-effort — don't mask the original error
    }
    next(err);
  }
}

module.exports = { processMeeting };
