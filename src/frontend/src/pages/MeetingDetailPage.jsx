import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  getMeeting,
  pollMeeting,
  saveTranscript,
  processMeeting as apiProcess,
  toggleActionItem as apiToggle,
  deleteMeeting,
} from '../lib/api';

const IN_PROGRESS = ['transcribing', 'processing'];

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function buildMarkdown(meeting, notes) {
  return [
    `# ${meeting.title}`,
    `_${formatDate(meeting.date)}_`,
    '',
    '## Summary',
    notes.summary || '_No summary._',
    '',
    '## Decisions',
    ...(notes.decisions?.length
      ? notes.decisions.map((d) => `- ${d}`)
      : ['_No decisions recorded._']),
    '',
    '## Action Items',
    ...(notes.actionItems?.length
      ? notes.actionItems.map((a) => `- [${a.status === 'done' ? 'x' : ' '}] ${a.text}${a.owner ? ` _(${a.owner})_` : ''}`)
      : ['_No action items._']),
  ].join('\n');
}

function exportMarkdown(meeting, notes) {
  const blob = new Blob([buildMarkdown(meeting, notes)], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${meeting.title.replace(/\s+/g, '-').toLowerCase()}-notes.md`;
  a.click();
  URL.revokeObjectURL(url);
}

function getTranscriptStats(text) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return {
    words,
    minutes: Math.max(1, Math.ceil(words / 180)),
  };
}

function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{status}</span>;
}

function SummaryPanel({ summary }) {
  return (
    <section style={s.section}>
      <h2 style={s.sectionTitle}>Summary</h2>
      <p style={s.summaryText}>{summary || 'No summary available.'}</p>
    </section>
  );
}

function DecisionsList({ decisions }) {
  if (!decisions?.length) return null;
  return (
    <section style={s.section}>
      <h2 style={s.sectionTitle}>Decisions</h2>
      <ul style={s.list}>
        {decisions.map((decision, index) => (
          <li key={index} style={s.listItem}>{decision}</li>
        ))}
      </ul>
    </section>
  );
}

function ActionItemList({ actionItems, onToggle }) {
  if (!actionItems?.length) return null;
  return (
    <section style={s.section}>
      <h2 style={s.sectionTitle}>
        Action Items
        <span style={s.counter}>
          {actionItems.filter((a) => a.status === 'done').length}/{actionItems.length} done
        </span>
      </h2>
      <ul style={s.actionList}>
        {actionItems.map((item) => (
          <li key={item._id} style={{ ...s.actionItem, opacity: item.status === 'done' ? 0.55 : 1 }}>
            <input
              type="checkbox"
              id={item._id}
              checked={item.status === 'done'}
              onChange={() => onToggle(item._id, item.status)}
              style={s.checkbox}
            />
            <label htmlFor={item._id} style={s.actionLabel}>
              <span style={{ textDecoration: item.status === 'done' ? 'line-through' : 'none' }}>
                {item.text}
              </span>
              {item.owner && <span style={s.owner}>{item.owner}</span>}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProcessingIndicator({ status }) {
  const label = status === 'transcribing' ? 'Transcribing audio...' : 'Extracting notes with AI...';
  return (
    <div className="card" style={s.processingBox}>
      <span className="spinner" />
      <span style={{ color: 'var(--color-muted)', fontSize: '.95rem' }}>{label}</span>
    </div>
  );
}

export default function MeetingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const pollRef = useRef(null);

  const [meeting, setMeeting] = useState(null);
  const [notes, setNotes] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState('');

  const fetchMeeting = useCallback(async () => {
    try {
      const { meeting, notes } = await getMeeting(id);
      setMeeting(meeting);
      setNotes(notes);
      return meeting.status;
    } catch {
      setError('Failed to load meeting.');
      return 'error';
    }
  }, [id]);

  const startPolling = useCallback(() => {
    if (pollRef.current) return;
    pollRef.current = setInterval(async () => {
      try {
        const { meeting, notes } = await pollMeeting(id);
        setMeeting(meeting);
        setNotes(notes);
        if (!IN_PROGRESS.includes(meeting.status)) {
          clearInterval(pollRef.current);
          pollRef.current = null;
          setProcessing(false);
        }
      } catch {
        clearInterval(pollRef.current);
        pollRef.current = null;
        setProcessing(false);
      }
    }, 3000);
  }, [id]);

  useEffect(() => {
    fetchMeeting().then((status) => {
      setLoading(false);
      if (IN_PROGRESS.includes(status)) {
        setProcessing(true);
        startPolling();
      }
    });
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchMeeting, startPolling]);

  async function handleSaveTranscript(e) {
    e.preventDefault();
    if (!transcript.trim()) return;
    setSaving(true);
    setError('');
    try {
      const updated = await saveTranscript(id, transcript);
      setMeeting(updated);
    } catch {
      setError('Failed to save transcript.');
    } finally {
      setSaving(false);
    }
  }

  async function handleProcess() {
    setError('');
    setProcessing(true);
    try {
      await apiProcess(id);
      startPolling();
    } catch (err) {
      setError(err.response?.data?.message || 'Processing failed.');
      setProcessing(false);
    }
  }

  async function handleCopy(label, text) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(''), 1500);
    } catch {
      setError('Copy failed. Your browser may be blocking clipboard access.');
    }
  }

  async function handleToggle(actionId, currentStatus) {
    const next = currentStatus === 'done' ? 'pending' : 'done';
    setNotes((prev) => ({
      ...prev,
      actionItems: prev.actionItems.map((item) =>
        item._id === actionId ? { ...item, status: next } : item
      ),
    }));

    try {
      const updatedNotes = await apiToggle(id, actionId, next);
      setNotes(updatedNotes);
    } catch {
      setNotes((prev) => ({
        ...prev,
        actionItems: prev.actionItems.map((item) =>
          item._id === actionId ? { ...item, status: currentStatus } : item
        ),
      }));
      setError('Failed to update action item.');
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this meeting and all its notes?')) return;
    try {
      await deleteMeeting(id);
      navigate('/dashboard');
    } catch {
      setError('Failed to delete meeting.');
    }
  }

  if (loading) {
    return <div style={s.loading}><span className="spinner" /></div>;
  }

  if (!meeting) {
    return <div className="alert alert-error">Meeting not found.</div>;
  }

  const currentTranscript = transcript || meeting.transcript || '';
  const hasTranscript = Boolean(meeting.transcript);
  const isDone = meeting.status === 'done';
  const isInProgress = IN_PROGRESS.includes(meeting.status);
  const canProcess = hasTranscript && !isDone && !isInProgress;
  const transcriptStats = getTranscriptStats(currentTranscript);
  const totalActions = notes?.actionItems?.length || 0;
  const completedActions = notes?.actionItems?.filter((item) => item.status === 'done').length || 0;

  return (
    <div>
      <div style={s.header}>
        <div>
          <Link to="/dashboard" style={s.backLink}>Back to dashboard</Link>
          <h1 style={s.title}>{meeting.title}</h1>
          <div style={s.meta}>
            <span style={s.metaText}>{formatDate(meeting.date)}</span>
            <StatusBadge status={meeting.status} />
            {notes?.modelUsed && <span style={s.modelTag}>{notes.modelUsed}</span>}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={handleDelete}>
          Delete
        </button>
      </div>

      <div style={s.insightGrid}>
        <div style={s.insightTile}>
          <span>Transcript</span>
          <strong>{transcriptStats.words.toLocaleString()} words</strong>
        </div>
        <div style={s.insightTile}>
          <span>Read time</span>
          <strong>{transcriptStats.minutes} min</strong>
        </div>
        <div style={s.insightTile}>
          <span>Actions</span>
          <strong>{completedActions}/{totalActions}</strong>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {isInProgress && <ProcessingIndicator status={meeting.status} />}

      {!isDone && !isInProgress && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <form onSubmit={handleSaveTranscript}>
            <div style={s.panelHeader}>
              <div>
                <h2 style={s.panelTitle}>Transcript workspace</h2>
                <p style={s.panelSub}>Paste a cleaned transcript, save it, then generate AI notes.</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleCopy('transcript', currentTranscript)}
                disabled={!currentTranscript}
              >
                {copied === 'transcript' ? 'Copied' : 'Copy transcript'}
              </button>
            </div>

            <div className="form-group">
              <label htmlFor="transcript">Meeting transcript</label>
              <textarea
                id="transcript"
                rows={10}
                placeholder="Paste your meeting transcript here..."
                value={currentTranscript}
                onChange={(e) => setTranscript(e.target.value)}
              />
            </div>
            <div style={s.formFooter}>
              <button type="submit" className="btn btn-ghost" disabled={saving || !currentTranscript.trim()}>
                {saving ? <span className="spinner" /> : null}
                {saving ? 'Saving...' : 'Save transcript'}
              </button>
              {hasTranscript && <span style={s.savedText}>Transcript saved</span>}
            </div>
          </form>
        </div>
      )}

      {canProcess && (
        <div style={s.processBar}>
          <div>
            <h2 style={s.processTitle}>Ready for AI notes</h2>
            <p style={s.processSub}>Extract a summary, decisions, and action items from this transcript.</p>
          </div>
          <button className="btn btn-primary" onClick={handleProcess} disabled={processing}>
            {processing ? <span className="spinner" /> : null}
            {processing ? 'Processing...' : 'Process with AI'}
          </button>
        </div>
      )}

      {isDone && notes && (
        <div>
          <div style={s.notesHeader}>
            <div>
              <h2 style={s.notesTitle}>AI Notes</h2>
              <p style={s.panelSub}>Review the generated summary, decisions, and action items.</p>
            </div>
            <div style={s.notesActions}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => handleCopy('notes', buildMarkdown(meeting, notes))}
              >
                {copied === 'notes' ? 'Copied' : 'Copy notes'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => exportMarkdown(meeting, notes)}
              >
                Export Markdown
              </button>
            </div>
          </div>

          <div className="card" style={s.notesCard}>
            <SummaryPanel summary={notes.summary} />
            {notes.decisions?.length > 0 && (
              <>
                <div style={s.divider} />
                <DecisionsList decisions={notes.decisions} />
              </>
            )}
            {notes.actionItems?.length > 0 && (
              <>
                <div style={s.divider} />
                <ActionItemList actionItems={notes.actionItems} onToggle={handleToggle} />
              </>
            )}
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleProcess}
              disabled={processing}
            >
              {processing ? <span className="spinner" /> : null}
              {processing ? 'Re-processing...' : 'Re-process with AI'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  loading: { display: 'flex', justifyContent: 'center', padding: '4rem' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' },
  backLink: { fontSize: '.875rem', color: 'var(--color-muted)', textDecoration: 'none', display: 'block', marginBottom: '.4rem' },
  title: { fontSize: '1.8rem', lineHeight: 1.15, fontWeight: 800, marginBottom: '.45rem' },
  meta: { display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' },
  metaText: { color: 'var(--color-muted)', fontSize: '.875rem' },
  modelTag: { fontSize: '.75rem', background: 'var(--color-bg)', border: '1px solid var(--color-border)', borderRadius: 4, padding: '.15rem .5rem', color: 'var(--color-muted)' },
  insightGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '.75rem', marginBottom: '1rem' },
  insightTile: { background: '#fff', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', padding: '.9rem 1rem', boxShadow: 'var(--shadow)' },
  panelHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' },
  panelTitle: { fontSize: '1.05rem', fontWeight: 800 },
  panelSub: { color: 'var(--color-muted)', fontSize: '.88rem' },
  formFooter: { display: 'flex', gap: '.75rem', alignItems: 'center', flexWrap: 'wrap' },
  savedText: { fontSize: '.85rem', color: 'var(--color-muted)' },
  processBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: '#fff', border: '1px solid var(--color-border)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: '1rem', marginBottom: '1.5rem' },
  processTitle: { fontSize: '1rem', fontWeight: 800 },
  processSub: { color: 'var(--color-muted)', fontSize: '.88rem' },
  processingBox: { display: 'flex', alignItems: 'center', gap: '1rem', padding: '1.25rem 1.5rem', marginBottom: '1.5rem' },
  notesHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '.75rem' },
  notesTitle: { fontSize: '1.15rem', fontWeight: 800 },
  notesActions: { display: 'flex', gap: '.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' },
  notesCard: { display: 'flex', flexDirection: 'column', gap: 0 },
  section: { padding: '1.25rem 0' },
  sectionTitle: { fontSize: '1rem', fontWeight: 800, marginBottom: '.75rem', display: 'flex', alignItems: 'center', gap: '.75rem' },
  counter: { fontSize: '.8rem', fontWeight: 500, color: 'var(--color-muted)' },
  summaryText: { color: 'var(--color-text)', lineHeight: 1.7, fontSize: '.95rem' },
  list: { paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '.4rem' },
  listItem: { lineHeight: 1.6, fontSize: '.95rem' },
  actionList: { listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '.5rem' },
  actionItem: { display: 'flex', alignItems: 'flex-start', gap: '.75rem', padding: '.6rem', borderRadius: 'var(--radius)', background: 'var(--color-surface-soft)' },
  checkbox: { marginTop: '.25rem', accentColor: 'var(--color-primary)', width: 16, height: 16, flexShrink: 0, cursor: 'pointer' },
  actionLabel: { display: 'flex', flexDirection: 'column', gap: '.15rem', cursor: 'pointer', fontSize: '.95rem' },
  owner: { fontSize: '.8rem', color: 'var(--color-muted)' },
  divider: { height: 1, background: 'var(--color-border)', margin: 0 },
};
