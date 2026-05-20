/**
 * lib/api.js
 *
 * All backend calls live here. Components import named functions and never
 * construct URLs or touch Axios directly. Each function:
 *  - returns the unwrapped payload (not the Axios response envelope)
 *  - lets Axios throw on non-2xx so the caller can catch + set local error state
 */
import client from '../api/client';

// ─── Auth ─────────────────────────────────────────────────────────────────────

/** @returns {{ user, token }} */
export const login = (email, password) =>
  client.post('/auth/login', { email, password }).then((r) => r.data);

/** @returns {{ user, token }} */
export const signup = (name, email, password) =>
  client.post('/auth/signup', { name, email, password }).then((r) => r.data);

/** @returns {{ user }} */
export const getMe = () =>
  client.get('/auth/me').then((r) => r.data);

// ─── Meetings ─────────────────────────────────────────────────────────────────

/** @returns {Meeting[]} */
export const getMeetings = () =>
  client.get('/meetings').then((r) => r.data.data);

/**
 * @returns {{ meeting: Meeting, notes: NoteSummary | null }}
 */
export const getMeeting = (id) =>
  client.get(`/meetings/${id}`).then((r) => r.data.data);

/** @returns {Meeting} */
export const createMeeting = (title, date) =>
  client.post('/meetings', { title, date }).then((r) => r.data.data);

/** @returns {void} */
export const deleteMeeting = (id) =>
  client.delete(`/meetings/${id}`).then((r) => r.data);

/**
 * Save a pasted transcript to an existing meeting.
 * @returns {Meeting}
 */
export const saveTranscript = (id, transcript) =>
  client.patch(`/meetings/${id}`, { transcript, pastedTranscript: true }).then((r) => r.data.data);

/**
 * Upload an audio file. Expects a FormData object with key "audio".
 * @returns {Meeting}
 */
export const uploadAudio = (id, formData) =>
  client
    .post(`/meetings/${id}/audio`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data.data);

/**
 * Kick off the ASR → LLM pipeline for a meeting.
 * @returns {{ meeting: Meeting, notes: NoteSummary }}
 */
export const processMeeting = (id) =>
  client.post(`/meetings/${id}/process`).then((r) => r.data.data);

/**
 * Poll a single meeting until status is no longer in-progress.
 * Resolves when status is 'done' or 'error'.
 * @returns {{ meeting: Meeting, notes: NoteSummary | null }}
 */
export const pollMeeting = (id) =>
  client.get(`/meetings/${id}`).then((r) => r.data.data);

// ─── Notes / action items ─────────────────────────────────────────────────────

/**
 * Toggle an action item's status between 'done' and 'pending'.
 * @returns {NoteSummary}
 */
export const toggleActionItem = (meetingId, actionId, status) =>
  client
    .patch(`/meetings/${meetingId}/actions/${actionId}`, { status })
    .then((r) => r.data.data);
