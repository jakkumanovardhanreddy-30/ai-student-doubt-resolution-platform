import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import express from "express";
import path from "path";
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

// Lazy initializer for GoogleGenAI
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not defined. Please add it to your secrets or environment configuration.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Solve API Endpoint
app.post("/api/solve", async (req, res) => {
  try {
    const { text, subject, grade, style, image } = req.body;

    if (!text && !image) {
      return res.status(400).json({ error: "Please provide either problem text or an image." });
    }

    const ai = getAiClient();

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

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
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
    console.error("Error solving problem:", error);
    res.status(500).json({ error: error.message || "An unexpected error occurred while resolving your doubt." });
  }
});

// Socratic Chat API Endpoint for follow-up questions
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, originalProblemContext } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Please provide messages array." });
    }

    const ai = getAiClient();

    // Use Chats API to continue conversation
    // Set up system instruction to act as a Socratic tutor on the context of the solved problem
    const systemInstruction = `You are an encouraging, friendly AI Socratic homework tutor.
A student is asking follow-up questions about this solved problem:
"${originalProblemContext}"

Guidance rules:
1. Be extremely supportive and friendly. Use encouraging phrases like "Great question!", "Let's figure it out together!", "You're getting so close!".
2. Follow the Socratic Method: Do not directly solve or answer things for the student. Instead, ask leading questions, offer gentle hints, and break down their confusion into smaller pieces.
3. Keep your answers concise and scannable (using bullet points and short paragraphs), so the student doesn't feel overwhelmed.
4. If the student is completely stuck, show them an analogy, or explain a simplified mini-problem first.`;

    const chat = ai.chats.create({
      model: "gemini-3.5-flash",
      config: {
        systemInstruction,
      },
    });

    // Populate history
    // In @google/genai SDK, chat history can be fed, but chats.create doesn't have an direct initialHistory param in standard create,
    // so we can send the messages sequentially, or use a single generateContent call with history structured inside.
    // Sequentially running is slow, so doing a structured chat message query is ideal.
    // Let's model this using a standard chat model or generateContent.
    // Let's use generateContent with conversational history formatted in contents for efficiency and speed!
    const contents: any[] = [];
    
    // Format history for Gemini API
    // Gemini API format for contents array: list of content objects with role ("user" or "model") and parts.
    for (const msg of messages) {
      contents.push({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.text }]
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction,
      }
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Error in Socratic chat:", error);
    res.status(500).json({ error: error.message || "An unexpected error occurred in tutoring chat." });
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
