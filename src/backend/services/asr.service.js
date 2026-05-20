const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelayMs(err, attempt) {
  const retryAfter = err.response?.headers?.['retry-after'];
  const retryAfterSeconds = Number(retryAfter);

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.min(retryAfterSeconds * 1000, 10_000);
  }

  return attempt * 1500;
}

/**
 * Transcribes an audio file using the OpenAI Whisper API.
 * @param {string} storagePath - Absolute path to the audio file on disk.
 * @param {string} mimeType    - MIME type, e.g. 'audio/mpeg'.
 * @returns {Promise<string>}  - Raw transcript text.
 */
async function transcribeAudio(storagePath, mimeType) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set');

  const baseURL = process.env.ASR_BASE_URL || 'https://api.openai.com/v1';

  let response;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const form = new FormData();
    form.append('file', fs.createReadStream(storagePath), {
      filename: path.basename(storagePath),
      contentType: mimeType || 'audio/mpeg',
    });
    form.append('model', process.env.ASR_MODEL || 'whisper-1');
    form.append('response_format', 'text');

    try {
      response = await axios.post(`${baseURL}/audio/transcriptions`, form, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...form.getHeaders(),
        },
        maxBodyLength: Infinity, // allow large audio files
        timeout: 120_000,        // whisper can be slow on long recordings
      });
      break;
    } catch (err) {
      const apiStatus = err.response?.status ?? 'network error';
      const apiMsg = err.response?.data?.error?.message || err.message;
      const canRetry = apiStatus === 429 || apiStatus >= 500;

      if (canRetry && attempt < 3) {
        await sleep(getRetryDelayMs(err, attempt));
        continue;
      }

      throw new Error(`OpenAI transcription API [${apiStatus}]: ${apiMsg}`);
    }
  }

  // Whisper returns plain text when response_format is 'text'
  return typeof response.data === 'string'
    ? response.data.trim()
    : response.data.text.trim();
}

module.exports = { transcribeAudio };
