
# AI Student Doubt Resolution Platform

Socratic homework tutoring and doubt resolution platform powered by Google Gemini AI.

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure your Gemini API Key:**
   - Obtain a free API key at [Google AI Studio](https://aistudio.google.com/app/apikey).
   - *Note:* Ensure you copy the **API Key** (which starts with `AIzaSy...`), **not** the Project ID (e.g. `gen-lang-client-...`).
   - Create or update [.env.local](.env.local):
     ```env
     GEMINI_API_KEY=AIzaSyYourActualKeyHere
     ```
   - Alternatively, you can click **"Configure API Key"** in the web app's header to save and test your key directly in the browser.

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

