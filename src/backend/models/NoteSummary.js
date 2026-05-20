const mongoose = require('mongoose');

const actionItemSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, 'Action item text is required'],
      trim: true,
    },
    owner: {
      type: String,
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'done'],
      default: 'pending',
    },
    doneAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true } // each action item gets its own _id for PATCH /actions/:actionId
);

const noteSummarySchema = new mongoose.Schema(
  {
    meetingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true,
      unique: true, // one NoteSummary per Meeting
      index: true,
    },
    summary: {
      type: String,
      default: null,
    },
    decisions: {
      type: [String],
      default: [],
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
    // Which model produced this summary — useful for debugging / UI display
    modelUsed: {
      type: String,
      default: null,
    },
    generatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('NoteSummary', noteSummarySchema);
