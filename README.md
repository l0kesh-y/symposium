# B2C Compiler - Event Mode Code Execution

A Vercel-inspired web app that simulates compiling and running code in Java, C, C++, Python, and JavaScript using the Groq API.

## Features

- Execute code in **Python, JavaScript, Java, C, C++**
- Event Mode that locks the session on tab switch or focus loss
- Modern UI inspired by Vercel
- Supports stdin input
- Ready for deployment on Render

## Tech Stack

- **Backend**: Node.js + Express
- **AI**: Groq API (Llama 3.1)
- **Frontend**: HTML, CSS, Vanilla JS
- **Deployment**: Render

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Add your Groq API key:
   ```bash
   setx GROQ_API_KEY "your_api_key_here"
   ```

3. Run the server:
   ```bash
   npm start
   ```

4. Open http://localhost:5000

## Render Deployment

1. Push to GitHub
2. Create a new Web Service on Render
3. Render will use the `render.yaml` config
4. Add `GROQ_API_KEY` in Render environment variables
5. Deploy

## Notes on Event Mode

Browsers cannot fully prevent tab switching or system-level actions. Event Mode uses fullscreen + focus monitoring and will lock the session if the user switches tabs or loses focus.

## Environment Variables

- `GROQ_API_KEY` (required)
- `PORT` (optional)
