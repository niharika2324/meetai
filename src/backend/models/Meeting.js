const mongoose = require('mongoose');

const STATUSES = ['pending', 'transcribing', 'processing', 'done', 'error'];

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    date: {
      type: Date,
      default: Date.now,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'pending',
    },
    // Raw transcript text — populated either by ASR pipeline or direct paste
    transcript: {
      type: String,
      default: null,
    },
    // true when the user pasted the transcript instead of uploading audio
    pastedTranscript: {
      type: Boolean,
      default: false,
    },
    // Audio file metadata — set when a file is uploaded
    audio: {
      filename: { type: String, default: null },
      storagePath: { type: String, default: null },
      mimeType: { type: String, default: null },
      sizeBytes: { type: Number, default: null },
      durationSeconds: { type: Number, default: null },
    },
    // Human-readable error message when status === 'error'
    errorMessage: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Compound index: fast lookup of all meetings for a user, newest first
meetingSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Meeting', meetingSchema);
