import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import express from "express";
import path from "path";
import fs from "fs";
import cors from "cors";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Initialize Express app
const app = express();
const PORT = 3000;

// Enable CORS and increase JSON payload limits for image uploads
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

let aiClient: GoogleGenAI | null = null;
const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash"];

async function generateContentWithFallback(ai: GoogleGenAI, config: any) {
  let lastError: any = null;
  for (const model of GEMINI_MODELS) {
    try {
      return await ai.models.generateContent({
        ...config,
        model,
      });
    } catch (err: any) {
      lastError = err;
      const status = err?.status || 0;
      const msg = String(err?.message || "");
      if (
        status === 503 ||
        status === 429 ||
        status === 404 ||
        /high demand|temporarily unavailable|resource exhausted|not found/i.test(msg)
      ) {
        console.warn(`Model ${model} unavailable (${status} / ${msg}), trying fallback model...`);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function getCurrentApiKey(reqKey?: string): string {
  if (reqKey && typeof reqKey === "string" && reqKey.trim()) {
    return reqKey.trim();
  }
  // Try reading from .env.local dynamically so changes take effect without server restart
  try {
    if (fs.existsSync(".env.local")) {
      const content = fs.readFileSync(".env.local", "utf-8");
      const match = content.match(/^\s*GEMINI_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/m);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
  } catch {
    // fallback
  }
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function validateAndGetApiKey(reqKey?: string): string {
  const apiKey = getCurrentApiKey(reqKey);
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "No Gemini API key found. Please configure GEMINI_API_KEY in .env.local with a valid key from Google AI Studio (https://aistudio.google.com/app/apikey)."
    );
  }
  if (apiKey.startsWith("gen-lang-client-")) {
    throw new Error(
      `"${apiKey}" is a Google Cloud Project ID, NOT a Gemini API Key! Gemini API keys typically start with "AIzaSy" or "AQ.". Visit Google AI Studio (https://aistudio.google.com/app/apikey), locate project "${apiKey}", and copy the actual API key string.`
    );
  }
  return apiKey;
}

function getAiClient(reqKey?: string): GoogleGenAI {
  const apiKey = validateAndGetApiKey(reqKey);
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function handleGeminiError(res: express.Response, error: any, context: string) {
  console.error(`Error in ${context}:`, error);

  const rawMessage = String(error?.message || "");
  let parsed: any = null;
  try {
    parsed = JSON.parse(rawMessage);
  } catch {
    // rawMessage was not json
  }

  const errStatus = error?.status || parsed?.error?.code || 500;
  const errMsg = parsed?.error?.message || error?.message || "";
  const errReason = parsed?.error?.details?.[0]?.reason || "";

  if (/gen-lang-client-/.test(errMsg + " " + rawMessage)) {
    return res.status(400).json({
      error: errMsg || rawMessage
    });
  }

  const isAuthError =
    errStatus === 401 ||
    errReason === "API_KEY_INVALID" ||
    /API_KEY_INVALID|API key not valid|invalid authentication credentials|ACCESS_TOKEN_TYPE_UNSUPPORTED|oauth 2 access token|unauthenticated/i.test(
      errMsg + " " + rawMessage
    );

  if (isAuthError) {
    return res.status(401).json({
      error: "Gemini authentication failed: Invalid API key. Note: Project IDs starting with 'gen-lang-client-' are NOT API keys. Gemini API keys start with 'AIzaSy' or 'AQ.'. Please get a valid key from Google AI Studio (https://aistudio.google.com/app/apikey)."
    });
  }

  return res.status(typeof errStatus === "number" && errStatus >= 400 && errStatus < 600 ? errStatus : 500).json({
    error: errMsg || rawMessage || `An unexpected error occurred during ${context}.`
  });
}

// Config endpoints for checking and updating API key
app.get("/api/config/key", (req, res) => {
  const key = getCurrentApiKey();
  const isProjectId = key.startsWith("gen-lang-client-");
  const isValidFormat = Boolean(key && !isProjectId && (key.startsWith("AIzaSy") || key.startsWith("AQ.") || key.length >= 20));
  const isConfigured = Boolean(key && !isProjectId && key !== "MY_GEMINI_API_KEY");

  res.json({
    isConfigured,
    isProjectId,
    isValidFormat,
    preview: key ? (isProjectId ? key : `${key.slice(0, 6)}...${key.slice(-4)}`) : null,
    projectId: isProjectId ? key : null
  });
});

app.post("/api/config/key", async (req, res) => {
  try {
    const { apiKey } = req.body;
    if (!apiKey || typeof apiKey !== "string" || !apiKey.trim()) {
      return res.status(400).json({ error: "Please provide a valid API key string." });
    }
    const trimmed = apiKey.trim();
    if (trimmed.startsWith("gen-lang-client-")) {
      return res.status(400).json({
        error: `"${trimmed}" is a Google Cloud Project ID, NOT an API key. Gemini API keys start with "AIzaSy" or "AQ.". Visit https://aistudio.google.com/app/apikey to copy your actual API key.`
      });
    }

    // Verify key by making a test ping to Gemini API
    const testClient = new GoogleGenAI({
      apiKey: trimmed,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    try {
      await generateContentWithFallback(testClient, {
        contents: [{ role: "user", parts: [{ text: "ping" }] }],
      });
    } catch (testError: any) {
      console.warn("Key test check warning:", testError?.message);
      const testMsg = String(testError?.message || "");
      if (/API_KEY_INVALID|API key not valid|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(testMsg)) {
        return res.status(400).json({
          error: "Google Gemini rejected this key: 'API key not valid'. Please verify you copied the key correctly from https://aistudio.google.com/app/apikey"
        });
      }
    }

    // Write to .env.local
    let envContent = "";
    if (fs.existsSync(".env.local")) {
      envContent = fs.readFileSync(".env.local", "utf-8");
      if (/^\s*GEMINI_API_KEY\s*=/m.test(envContent)) {
        envContent = envContent.replace(/^\s*GEMINI_API_KEY\s*=.*/m, `GEMINI_API_KEY=${trimmed}`);
      } else {
        envContent += `\nGEMINI_API_KEY=${trimmed}\n`;
      }
    } else {
      envContent = `GEMINI_API_KEY=${trimmed}\n`;
    }

    fs.writeFileSync(".env.local", envContent, "utf-8");
    process.env.GEMINI_API_KEY = trimmed;
    aiClient = null;

    res.json({
      success: true,
      message: "API key updated and verified successfully!",
      preview: `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to update API key configuration." });
  }
});

// Solve API Endpoint
app.post("/api/solve", async (req, res) => {
  try {
    const { text, subject, grade, style, image } = req.body;

    if (!text && !image) {
      return res.status(400).json({ error: "Please provide either problem text or an image." });
    }

    const reqApiKey = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey;
    const ai = getAiClient(reqApiKey);

    // Build the system and user instructions based on student parameters
    const systemInstruction = `You are an expert, empathetic, and encouraging personal tutor. 
Your goal is to explain the homework problem clearly, focusing on deep conceptual understanding rather than just giving a quick answer.
Adapt your explanation style carefully:
- Grade Level: ${grade || "high school"} (adjust vocabulary, math complexity, and tone to match)
- Subject: ${subject || "general"}
- Explanation Style: ${style || "standard"} 
  * "standard": Balanced, structured, encouraging.
  * "simple": Explain like I'm 5 years old. Use highly visual, simple analogies, minimal technical jargon.
  * "deep": Detailed theoretical explanations, proving why formulas work, advanced academic context.
  * "socratic": Do not give the direct answer to the main problem instantly in the explanation if possible, instead break down the concepts, solve a highly parallel example first, and guide the student carefully through the steps.
Always return structured JSON according to the specified responseSchema.`;

    let prompt = "";
    const parts: any[] = [];

    if (image) {
      // Image was provided
      const mimeType = image.mimeType || "image/jpeg";
      const base64Data = image.data; // should be base64 without prefix
      
      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });

      prompt = `Here is a photo of a homework problem. Please analyze the image, extract the question, and solve it.
Subject: ${subject}
Grade Level: ${grade}
Explanation Style: ${style}
${text ? `Extra context/question text provided by student: ${text}` : ""}`;
    } else {
      // Text only
      prompt = `Solve and explain this homework problem:
"${text}"
Subject: ${subject}
Grade Level: ${grade}
Explanation Style: ${style}`;
    }

    parts.push({ text: prompt });

    const response = await generateContentWithFallback(ai, {
      contents: parts,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            problemSummary: {
              type: Type.STRING,
              description: "A short, concise title or summary of the problem, e.g., 'Quadratic Equation Solving' or 'Newton's Second Law'."
            },
            concept: {
              type: Type.STRING,
              description: "An elegant, intuitive explanation of the core concept behind this problem. Use real-world analogies where helpful."
            },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "Short title of this step, e.g., 'Step 1: Identify the coefficients' or 'Step 1: Balanced chemical equation'." },
                  explanation: { type: Type.STRING, description: "Clear, step-by-step reasoning explaining the 'why' and 'how'." },
                  formula: { type: Type.STRING, description: "Any key equation, formula, or mathematical step shown clearly in plain text or simple formatting, e.g., 'E = mc^2'." }
                },
                required: ["title", "explanation"]
              },
              description: "Step-by-step breakdown of how to solve the problem."
            },
            finalAnswer: {
              type: Type.STRING,
              description: "The clear, direct final answer or conclusion of the problem."
            },
            practiceQuestion: {
              type: Type.STRING,
              description: "A similar but different practice question of a similar difficulty that the student can try to solve on their own to test their understanding."
            },
            practiceAnswer: {
              type: Type.STRING,
              description: "The exact short answer to the practice question (e.g., '14' or 'y = 3x + 2' or 'hydrogen'), used for automatic validation in the UI."
            },
            practiceExplanation: {
              type: Type.STRING,
              description: "A brief, clear explanation of how to solve the practice question, to be revealed after they try."
            }
          },
          required: [
            "problemSummary",
            "concept",
            "steps",
            "finalAnswer",
            "practiceQuestion",
            "practiceAnswer",
            "practiceExplanation"
          ]
        }
      }
    });

    const solutionText = response.text;
    if (!solutionText) {
      throw new Error("Received empty response from Gemini.");
    }

    const solutionJson = JSON.parse(solutionText.trim());
    res.json(solutionJson);
  } catch (error: any) {
    return handleGeminiError(res, error, "problem solving");
  }
});

// Socratic Chat API Endpoint for follow-up questions
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, originalProblemContext } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Please provide messages array." });
    }

    const reqApiKey = (req.headers["x-gemini-api-key"] as string) || req.body?.apiKey;
    const ai = getAiClient(reqApiKey);

    const systemInstruction = `You are an encouraging, friendly AI Socratic homework tutor.
A student is asking follow-up questions about this solved problem:
"${originalProblemContext}"

Guidance rules:
1. Be extremely supportive and friendly. Use encouraging phrases like "Great question!", "Let's figure it out together!", "You're getting so close!".
2. Follow the Socratic Method: Do not directly solve or answer things for the student. Instead, ask leading questions, offer gentle hints, and break down their confusion into smaller pieces.
3. Keep your answers concise and scannable (using bullet points and short paragraphs), so the student doesn't feel overwhelmed.
4. If the student is completely stuck, show them an analogy, or explain a simplified mini-problem first.`;

    const contents: any[] = [];
    
    // Format history for Gemini API
    for (const msg of messages) {
      contents.push({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.text }]
      });
    }

    const response = await generateContentWithFallback(ai, {
      contents: contents,
      config: {
        systemInstruction,
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    return handleGeminiError(res, error, "tutoring chat");
  }
});

// Configure Vite middleware or static serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);

    // Fallback to serving index.html for all non-API routes
    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    console.log("Starting server in PRODUCTION mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Student Doubt Resolution Platform running at http://localhost:${PORT}`);
  });
}

startServer();
