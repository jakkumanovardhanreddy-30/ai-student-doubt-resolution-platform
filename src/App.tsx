import React, { useState, useEffect } from "react";
import { Sparkles, GraduationCap, History as HistIcon, AlertCircle, BookOpen, RefreshCw, Star, Key } from "lucide-react";
import HomeworkInput from "./components/HomeworkInput";
import SolutionViewer from "./components/SolutionViewer";
import DoubtHistory from "./components/DoubtHistory";
import ApiKeyModal from "./components/ApiKeyModal";
import { SolvedDoubt, Subject, GradeLevel, TutorStyle } from "./types";

const LOADING_TIPS = [
  "Reading your problem statement thoroughly...",
  "Analyzing math equations, sketches, and diagram values...",
  "Formulating the ideal step-by-step Socratic pedagogy...",
  "Drafting friendly analogies and real-world explanations...",
  "Creating a comprehension check practice problem for you...",
  "Polishing final details to make it super easy to understand!..."
];

export default function App() {
  const [savedDoubts, setSavedDoubts] = useState<SolvedDoubt[]>([]);
  const [activeDoubt, setActiveDoubt] = useState<SolvedDoubt | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressTipIndex, setProgressTipIndex] = useState(0);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{
    isConfigured: boolean;
    isProjectId: boolean;
    isValidFormat: boolean;
    preview: string | null;
    projectId: string | null;
  } | null>(null);

  const checkKeyStatus = async () => {
    try {
      const res = await fetch("/api/config/key");
      if (res.ok) {
        const data = await res.json();
        setKeyStatus(data);
      }
    } catch (e) {
      console.error("Failed to check key status:", e);
    }
  };

  useEffect(() => {
    checkKeyStatus();
  }, []);

  // Load from local storage on mount
  useEffect(() => {
    try {
      const data = localStorage.getItem("ai_student_doubts");
      if (data) {
        setSavedDoubts(JSON.parse(data));
      }
    } catch (e) {
      console.error("Failed to parse doubts from local storage:", e);
    }
  }, []);

  // Save to local storage on modification
  const saveToLocalStorage = (updated: SolvedDoubt[]) => {
    setSavedDoubts(updated);
    try {
      localStorage.setItem("ai_student_doubts", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to write doubts to local storage:", e);
    }
  };

  // Rotating tips timer
  useEffect(() => {
    let interval: any;
    if (isLoading) {
      interval = setInterval(() => {
        setProgressTipIndex((prev) => (prev + 1) % LOADING_TIPS.length);
      }, 3000);
    } else {
      setProgressTipIndex(0);
    }
    return () => clearInterval(interval);
  }, [isLoading]);

  const handleSolveHomework = async (params: {
    text: string;
    subject: Subject;
    grade: GradeLevel;
    style: TutorStyle;
    image?: { data: string; mimeType: string };
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      const customKey = localStorage.getItem("gemini_user_api_key");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customKey) {
        headers["x-gemini-api-key"] = customKey;
      }
      const response = await fetch("/api/solve", {
        method: "POST",
        headers,
        body: JSON.stringify(params),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate explanations. Please try again.");
      }

      const result = await response.json();

      // Create new SolvedDoubt item
      const newDoubt: SolvedDoubt = {
        id: Math.random().toString(),
        timestamp: new Date().toISOString(),
        subject: params.subject,
        grade: params.grade,
        style: params.style,
        inputText: params.text,
        imageUrl: params.image ? `data:${params.image.mimeType};base64,${params.image.data}` : undefined,
        
        problemSummary: result.problemSummary,
        concept: result.concept,
        steps: result.steps,
        finalAnswer: result.finalAnswer,
        practiceQuestion: result.practiceQuestion,
        practiceAnswer: result.practiceAnswer,
        practiceExplanation: result.practiceExplanation,
        isBookmarked: false,
        chatHistory: []
      };

      const updatedHistory = [newDoubt, ...savedDoubts];
      saveToLocalStorage(updatedHistory);
      setActiveDoubt(newDoubt);
    } catch (err: any) {
      console.error("Solving error:", err);
      setError(err.message || "An unexpected error occurred while contacting the tutoring network.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectDoubt = (doubt: SolvedDoubt) => {
    setActiveDoubt(doubt);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteDoubt = (id: string) => {
    const updated = savedDoubts.filter((d) => d.id !== id);
    saveToLocalStorage(updated);
    if (activeDoubt?.id === id) {
      setActiveDoubt(null);
    }
  };

  const handleToggleBookmark = (id: string) => {
    const updated = savedDoubts.map((d) => {
      if (d.id === id) {
        const nextState = !d.isBookmarked;
        // Sync active doubt if displayed
        if (activeDoubt?.id === id) {
          setActiveDoubt({ ...activeDoubt, isBookmarked: nextState });
        }
        return { ...d, isBookmarked: nextState };
      }
      return d;
    });
    saveToLocalStorage(updated);
  };

  const handleBackToSolver = () => {
    setActiveDoubt(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#fafbfc] text-slate-800 flex flex-col font-sans selection:bg-indigo-100 selection:text-indigo-900" id="app-root-container">
      
      {/* Visual Navigation Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-100 py-4 px-6 md:px-12 flex justify-between items-center shadow-sm shadow-slate-100/40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-indigo-200">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 leading-tight tracking-tight">AI Student Doubt Resolver</h1>
            <p className="text-[10px] text-slate-500 font-semibold tracking-wider uppercase">Socratic Pedagogical Assistant</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsApiKeyModalOpen(true)}
            className={`text-xs font-semibold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all shadow-sm ${
              keyStatus?.isValidFormat
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70"
                : keyStatus?.isProjectId
                ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 ring-2 ring-amber-200 animate-pulse"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
            title="Configure Gemini API Key"
            id="header-api-key-button"
          >
            <Key className="w-3.5 h-3.5" />
            {keyStatus?.isValidFormat
              ? `Key: ${keyStatus.preview}`
              : keyStatus?.isProjectId
              ? "Project ID Detected (Fix Key)"
              : "Configure API Key"}
          </button>

          {activeDoubt && (
            <button
              onClick={handleBackToSolver}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors border border-indigo-100 rounded-lg px-3 py-1.5 bg-indigo-50/50 hover:bg-indigo-50"
              id="header-solver-nav"
            >
              New Doubt Solving
            </button>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-12 py-8 md:py-12 space-y-12">
        {error && (
          <div className="p-4 bg-red-50 text-red-700 rounded-2xl flex items-start gap-3 border border-red-100/80 shadow-sm max-w-2xl mx-auto" id="app-error-box">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-500" />
            <div className="flex-1">
              <h3 className="font-bold text-sm">Resolution Interrupted</h3>
              <p className="text-xs text-red-600 mt-1 leading-relaxed">{error}</p>
              <div className="flex items-center gap-3 mt-3">
                <button
                  onClick={() => setIsApiKeyModalOpen(true)}
                  className="text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-1.5 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Key className="w-3.5 h-3.5" />
                  Fix Gemini API Key
                </button>
                <button
                  onClick={() => setError(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loading overlay / spinner */}
        {isLoading && (
          <div className="bg-white/80 backdrop-blur-sm p-8 rounded-2xl border border-slate-200/50 max-w-lg mx-auto text-center space-y-6 shadow-xl" id="loading-spinner-overlay">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 border-4 border-slate-100 rounded-full" />
              <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin" />
              <GraduationCap className="w-6 h-6 text-indigo-600" />
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-800">Resolving Doubt Instantaneously</h3>
              <p className="text-xs text-slate-500 max-w-xs mx-auto animate-pulse" id="loading-progress-tip">
                {LOADING_TIPS[progressTipIndex]}
              </p>
            </div>
          </div>
        )}

        {/* App state routes */}
        {!isLoading && (
          activeDoubt ? (
            /* Solution presentation route */
            <SolutionViewer
              doubt={activeDoubt}
              onBookmark={handleToggleBookmark}
              onBack={handleBackToSolver}
            />
          ) : (
            /* Solver inputs and notebooks grid route */
            <div className="space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
                
                {/* Text intro (2/5 size) */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="space-y-3">
                    <span className="text-[10px] font-bold tracking-widest text-indigo-600 uppercase flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Free Homework Solver
                    </span>
                    <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                      Master any homework concept, step-by-step.
                    </h2>
                    <p className="text-slate-500 text-sm leading-relaxed font-sans">
                      Ditch dry, generic answers. Our platform uses advanced reasoning models to guide you Socratic-style, explaining core mathematical, scientific, and literary rules with personalized comprehension tests.
                    </p>
                  </div>

                  {/* Highlights checklist */}
                  <div className="space-y-3.5">
                    {[
                      { title: "Multimodal Scanning", desc: "Snap camera shots, draw math sketches, or type doubt summaries." },
                      { title: "Socratic Method Tutor", desc: "Interactive follow-up chat that guides you carefully to understanding." },
                      { title: "Interactive Practice Arena", desc: "Auto-validates comprehension checks for similar questions." }
                    ].map((h, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-5 h-5 bg-indigo-50 border border-indigo-100 rounded-md text-indigo-600 flex items-center justify-center flex-shrink-0 font-bold text-[10px]">
                          {i + 1}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-800 leading-snug">{h.title}</h4>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{h.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Main input solver container (3/5 size) */}
                <div className="lg:col-span-3">
                  <HomeworkInput
                    onSolve={handleSolveHomework}
                    isLoading={isLoading}
                  />
                </div>

              </div>

              {/* Doubt history section */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <HistIcon className="w-5 h-5 text-indigo-600" />
                  Your Doubt Notebook & Exam Reviews
                </h3>
                <p className="text-xs text-slate-400">
                  Review solved doubts, checkStarred questions for test prep, and retrieve Socratic chats. Saved directly on your device.
                </p>
                <DoubtHistory
                  doubts={savedDoubts}
                  onSelectDoubt={handleSelectDoubt}
                  onDeleteDoubt={handleDeleteDoubt}
                  onToggleBookmark={handleToggleBookmark}
                />
              </div>
            </div>
          )
        )}
      </main>

      {/* Humble Footer */}
      <footer className="mt-auto py-8 bg-white border-t border-slate-100 text-center">
        <p className="text-xs text-slate-400">
          AI Student Doubt Resolution Platform • Designed for Socratic STEM Learning
        </p>
      </footer>

      {/* API Key Configuration Modal */}
      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
        onKeySaved={() => {
          checkKeyStatus();
          setError(null);
        }}
        currentProjectId={keyStatus?.projectId || (keyStatus?.isProjectId ? keyStatus.preview : "gen-lang-client-0530462466")}
      />
    </div>
  );
}
