import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getMeetings, createMeeting } from '../lib/api';

const FILTERS = ['all', 'pending', 'done', 'error'];

function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{status}</span>;
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function Stat({ label, value }) {
  return (
    <div className="stat-tile">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MeetingCard({ meeting }) {
  const hasTranscript = Boolean(meeting.transcript);

  return (
    <Link to={`/meeting/${meeting._id}`} className="meeting-link">
      <article className="meeting-row">
        <div className="meeting-row-main">
          <div>
            <h2>{meeting.title}</h2>
            <p>{formatDate(meeting.date)}</p>
          </div>
          <StatusBadge status={meeting.status} />
        </div>
        <div className="meeting-row-meta">
          <span>{hasTranscript ? 'Transcript ready' : 'Needs transcript'}</span>
          <span>Updated {formatDate(meeting.updatedAt || meeting.createdAt || meeting.date)}</span>
        </div>
      </article>
    </Link>
  );
}

export default function DashboardPage() {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();

  useEffect(() => {
    getMeetings()
      .then(setMeetings)
      .catch(() => setError('Failed to load meetings.'))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const done = meetings.filter((m) => m.status === 'done').length;
    const pending = meetings.filter((m) => m.status === 'pending').length;
    const actionReady = meetings.filter((m) => m.status === 'done').length;

    return {
      total: meetings.length,
      pending,
      done,
      actionReady,
    };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return meetings.filter((meeting) => {
      const matchesQuery = !needle || meeting.title.toLowerCase().includes(needle);
      const matchesFilter = filter === 'all' || meeting.status === filter;
      return matchesQuery && matchesFilter;
    });
  }, [meetings, query, filter]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError('');
    try {
      const meeting = await createMeeting(title.trim(), date || undefined);
      navigate(`/meeting/${meeting._id}`);
    } catch {
      setError('Failed to create meeting.');
      setCreating(false);
    }
  }

  return (
    <div className="dashboard-page">
      <section className="page-hero">
        <div>
          <p className="eyebrow">MeetAI workspace</p>
          <h1>Meeting notes that move work forward.</h1>
          <p>Paste transcripts, generate structured notes, and keep action items easy to track.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
          New Meeting
        </button>
      </section>

      <section className="stats-grid" aria-label="Meeting overview">
        <Stat label="Total meetings" value={stats.total} />
        <Stat label="Waiting" value={stats.pending} />
        <Stat label="Completed" value={stats.done} />
        <Stat label="Note sets" value={stats.actionReady} />
      </section>

      {showForm && (
        <section className="card create-panel">
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label htmlFor="meeting-title">Meeting title</label>
              <input
                id="meeting-title"
                autoFocus
                placeholder="Weekly product sync"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="meeting-date">Meeting date</label>
              <input
                id="meeting-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? <span className="spinner" /> : null}
                {creating ? 'Creating...' : 'Create meeting'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setShowForm(false);
                  setTitle('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <section className="toolbar">
        <div className="search-field">
          <label htmlFor="meeting-search">Search</label>
          <input
            id="meeting-search"
            placeholder="Search meetings"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="filter-tabs" aria-label="Filter meetings by status">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              className={filter === item ? 'active' : ''}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="center-state"><span className="spinner" /></div>
      ) : filteredMeetings.length === 0 ? (
        <section className="empty-state">
          <h2>No meetings found</h2>
          <p>Create a new meeting or adjust your search and filters.</p>
        </section>
      ) : (
        <section className="meeting-list" aria-label="Meetings">
          {filteredMeetings.map((meeting) => (
            <MeetingCard key={meeting._id} meeting={meeting} />
          ))}
        </section>
      )}
    </div>
  );
}
