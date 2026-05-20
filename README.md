# MeetAI SaaS

MeetAI is a full-stack meeting notes application that turns pasted meeting transcripts into structured AI notes. Users can create meetings, save transcripts, generate summaries, track decisions, manage action items, and export notes as Markdown.

## Features

- User authentication with JWT
- Protected dashboard for logged-in users
- Create and manage meetings
- Search meetings by title
- Filter meetings by status
- Dashboard overview stats
- Paste and save meeting transcripts
- Generate AI-style meeting notes
- Extract summaries, decisions, and action items
- Mark action items as done or pending
- Copy transcript and generated notes
- Export notes as Markdown
- Responsive React UI

## Tech Stack

**Frontend**

- React
- Vite
- React Router
- Zustand
- Axios

**Backend**

- Node.js
- Express
- MongoDB
- Mongoose
- JWT authentication
- bcrypt password hashing

## Project Structure

```text
Meetai-saas/
  src/
    backend/
      config/
      controllers/
      middleware/
      models/
      routes/
      services/
      app.js
      server.js
      package.json
    frontend/
      public/
      src/
        api/
        components/
        lib/
        pages/
        store/
      package.json
  uploads/
```

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- MongoDB

MongoDB should be running locally before starting the backend.

## Environment Variables

### Backend

Create `src/backend/.env`:

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=mongodb://localhost:27017/meetai

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

FRONTEND_URL=http://localhost:5173

# Use mock mode for local/demo usage without paid AI billing.
LLM_PROVIDER=mock

# Optional if using real providers later:
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
```

### Frontend

Create `src/frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

## Installation

Install backend dependencies:

```bash
cd src/backend
npm install
```

Install frontend dependencies:

```bash
cd src/frontend
npm install
```

## Running the Project

Start the backend:

```bash
cd src/backend
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

Start the frontend in another terminal:

```bash
cd src/frontend
npm run dev
```

The frontend runs on:

```text
http://localhost:5173
```

## API Overview

Base URL:

```text
http://localhost:5000/api
```

Main routes:

```text
POST   /auth/signup
POST   /auth/login
GET    /auth/me

GET    /meetings
POST   /meetings
GET    /meetings/:id
PATCH  /meetings/:id
DELETE /meetings/:id
POST   /meetings/:id/process
PATCH  /meetings/:id/actions/:actionId
```

## Current AI Mode

This project is set up to work locally without paid billing by using mock AI note generation:

```env
LLM_PROVIDER=mock
```

In mock mode, the app still demonstrates the full product flow:

1. Create a meeting.
2. Paste a transcript.
3. Save the transcript.
4. Generate structured notes.
5. Track action items.
6. Export or copy notes.

Real AI providers can be connected later by updating the backend AI services and environment variables.

## Future Improvements

- Local LLM support with Ollama
- Better transcript editor with autosave
- Editable AI-generated notes
- Due dates for action items
- Owner-based action item filtering
- PDF export
- Team workspaces
- Meeting templates
- Follow-up email generation


## License

This project is for learning, portfolio, and experimentation purposes.
