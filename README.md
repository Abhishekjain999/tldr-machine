# TL;DR Machine

A dark, futuristic AI document summarizer built with plain HTML, CSS and JavaScript, with a tiny Node/Express backend for the Groq API.

## Features

- Paste text
- Upload TXT / MD / PDF / DOCX
- PDF text extraction with PDF.js
- DOCX text extraction with Mammoth
- Short, detailed and bullet-point summaries
- Copy and download summary
- Word-count and reduction statistics
- Responsive UI inspired by the provided design

## Run locally

You need Node.js 18+.

```bash
npm install
```

Copy `.env.example` to `.env`:

```bash
# Windows PowerShell
copy .env.example .env
```

Then open `.env` and add your **new** Groq API key:

```env
GROQ_API_KEY=your_key_here
```

Start the app:

```bash
npm start
```

Open:

http://localhost:3000

## Important security note

Never put the Groq key inside `script.js`, `index.html`, or any frontend JavaScript. The browser calls `/api/summarize`, and only the Node backend talks to Groq.

If an API key has been posted publicly, revoke/rotate it and use a new one before running the project.
