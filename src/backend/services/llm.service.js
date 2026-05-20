const axios = require('axios');

// ── Mock mode (set LLM_PROVIDER=mock in .env to use without API credits) ──────

function callMock(transcript) {
  const words = transcript.split(/\s+/).slice(0, 12).join(' ');
  return {
    model: 'mock',
    text: JSON.stringify({
      summary: `Mock summary: this meeting covered "${words}..." and several related topics.`,
      decisions: ['Proceed with the current plan', 'Review progress next week'],
      actionItems: [
        { text: 'Follow up on all open items', owner: null },
        { text: 'Schedule next meeting', owner: null },
      ],
    }),
  };
}

// ── Prompt ────────────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert meeting analyst.
Given a meeting transcript, extract the following and respond with ONLY a valid JSON object — no markdown fences, no extra text.

JSON shape:
{
  "summary": "<2–4 sentence overview of the meeting>",
  "decisions": ["<decision 1>", "<decision 2>"],
  "actionItems": [
    { "text": "<what needs to be done>", "owner": "<person name or null>" }
  ]
}

Rules:
- summary: concise, written in third person.
- decisions: concrete conclusions reached during the meeting.
- actionItems: specific tasks assigned or implied. owner is a name string or null.
- Return an empty array [] if no decisions or action items exist.
- Never wrap the JSON in markdown code blocks.`;

function buildUserMessage(transcript) {
  return `Transcript:\n\n${transcript}`;
}

// ── Provider adapters ─────────────────────────────────────────────────────────

async function callAnthropic(transcript) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');

  const model = process.env.LLM_MODEL || 'claude-opus-4-5';
  const baseURL = process.env.LLM_BASE_URL || 'https://api.anthropic.com/v1';

  let response;
  try {
    response = await axios.post(
      `${baseURL}/messages`,
      {
        model,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserMessage(transcript) }],
      },
      {
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        timeout: 60_000,
      }
    );
  } catch (err) {
    // Surface the real Anthropic error message instead of a raw Axios error
    const apiMsg = err.response?.data?.error?.message || err.message;
    const apiStatus = err.response?.status ?? 'network error';
    throw new Error(`Anthropic API [${apiStatus}]: ${apiMsg}`);
  }

  return { text: response.data.content[0].text, model };
}

async function callOpenAI(transcript) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set');

  const model = process.env.LLM_MODEL || 'gpt-4o-mini';
  const baseURL = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';

  let response;
  try {
    response = await axios.post(
      `${baseURL}/chat/completions`,
      {
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserMessage(transcript) },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        timeout: 60_000,
      }
    );
  } catch (err) {
    const apiMsg = err.response?.data?.error?.message || err.message;
    const apiStatus = err.response?.status ?? 'network error';
    throw new Error(`OpenAI API [${apiStatus}]: ${apiMsg}`);
  }

  return { text: response.data.choices[0].message.content, model };
}

// ── JSON parser with fallback ─────────────────────────────────────────────────

function parseNotes(rawText) {
  // Strip markdown fences if the model added them despite instructions
  const cleaned = rawText.replace(/```(?:json)?\n?/g, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`LLM returned non-JSON response: ${cleaned.slice(0, 200)}`);
  }

  return {
    summary: parsed.summary || '',
    decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
    actionItems: Array.isArray(parsed.actionItems)
      ? parsed.actionItems.map((item) => ({
          text: item.text || '',
          owner: item.owner || null,
          status: 'pending',
        }))
      : [],
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Sends a transcript to the configured LLM and returns structured notes.
 * @param {string} transcript
 * @returns {Promise<{ summary, decisions, actionItems, modelUsed }>}
 */
async function extractNotes(transcript) {
  const provider = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase();

  const { text, model } =
    provider === 'mock'    ? callMock(transcript)           :
    provider === 'openai'  ? await callOpenAI(transcript)   :
                             await callAnthropic(transcript);

  const notes = parseNotes(text);
  return { ...notes, modelUsed: model.model || model };
}

module.exports = { extractNotes };
