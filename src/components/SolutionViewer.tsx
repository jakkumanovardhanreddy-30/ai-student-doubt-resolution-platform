import React, { useState, useRef, useEffect } from "react";
import { 
  ChevronLeft, Star, StarOff, Lightbulb, BookOpen, CheckCircle, HelpCircle, 
  Send, User, MessageSquare, Sparkles, Copy, Check, ChevronDown, ChevronUp, AlertCircle
} from "lucide-react";
import { SolvedDoubt, ChatMessage, Subject } from "../types";

interface SolutionViewerProps {
  doubt: SolvedDoubt;
  onBookmark: (id: string) => void;
  onBack: () => void;
}

export default function SolutionViewer({ doubt, onBookmark, onBack }: SolutionViewerProps) {
  // Practice states
  const [userPracticeAnswer, setUserPracticeAnswer] = useState("");
  const [practiceStatus, setPracticeStatus] = useState<"unattempted" | "correct" | "incorrect">("unattempted");
  const [showPracticeExplanation, setShowPracticeExplanation] = useState(false);
  const [hasCheckedAnswer, setHasCheckedAnswer] = useState(false);

  // Chat states
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(doubt.chatHistory || [
    {
      id: "initial",
      role: "model",
      text: `Hi! I'm your Socratic tutor. I've broken down this problem step-by-step above. If any part of the solution is confusing, or if you want to understand the theory behind it, just ask!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const [copiedFormulaIndex, setCopiedFormulaIndex] = useState<number | null>(null);
  const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(0); // expand first step by default
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isChatLoading]);

  // Sync doubt chatHistory when messages change
  useEffect(() => {
    doubt.chatHistory = messages;
  }, [messages, doubt]);

  const handleCopyFormula = (formula: string, index: number) => {
    navigator.clipboard.writeText(formula);
    setCopiedFormulaIndex(index);
    setTimeout(() => setCopiedFormulaIndex(null), 2000);
  };

  const handleCheckPracticeAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userPracticeAnswer.trim()) return;

    // Smart normalized comparison for math/text answers
    const cleanUser = userPracticeAnswer.trim().toLowerCase().replace(/[\s(),]/g, "");
    const cleanCorrect = doubt.practiceAnswer.trim().toLowerCase().replace(/[\s(),]/g, "");

    // Direct check, sub-string check, or simple number matches
    if (cleanUser === cleanCorrect || cleanCorrect.includes(cleanUser) && cleanUser.length > 1) {
      setPracticeStatus("correct");
      setShowPracticeExplanation(true);
    } else {
      setPracticeStatus("incorrect");
    }
    setHasCheckedAnswer(true);
  };

  const handleSendChatMessage = async (textToSend?: string) => {
    const inputMsg = textToSend || chatInput;
    if (!inputMsg.trim() || isChatLoading) return;

    if (!textToSend) {
      setChatInput("");
    }

    const newUserMessage: ChatMessage = {
      id: Math.random().toString(),
      role: "user",
      text: inputMsg,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newUserMessage]);
    setIsChatLoading(true);

    try {
      const customKey = localStorage.getItem("gemini_user_api_key");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customKey) {
        headers["x-gemini-api-key"] = customKey;
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          messages: [...messages, newUserMessage].map(m => ({ role: m.role, text: m.text })),
          originalProblemContext: `Problem summary: ${doubt.problemSummary}. Concept: ${doubt.concept}. Main answer: ${doubt.finalAnswer}`
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to get response from AI Socratic tutor.");
      }

      const data = await response.json();
      
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "model",
          text: data.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err: any) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "model",
          text: `⚠️ Tutor Notice: ${err.message || "I had trouble connecting to my tutoring notes. Please verify your Gemini API key."}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleChipClick = (suggestion: string) => {
    handleSendChatMessage(suggestion);
  };

  const subjectMeta: Record<Subject, { color: string; label: string }> = {
    math: { color: "bg-blue-100 text-blue-800 border-blue-200", label: "Mathematics" },
    physics: { color: "bg-purple-100 text-purple-800 border-purple-200", label: "Physics" },
    chemistry: { color: "bg-amber-100 text-amber-800 border-amber-200", label: "Chemistry" },
    biology: { color: "bg-emerald-100 text-emerald-800 border-emerald-200", label: "Biology" },
    history: { color: "bg-orange-100 text-orange-800 border-orange-200", label: "History" },
    literature: { color: "bg-pink-100 text-pink-800 border-pink-200", label: "Literature" },
    other: { color: "bg-slate-100 text-slate-800 border-slate-200", label: "General" }
  };

  const styleLabels = {
    standard: "Standard Step-by-Step",
    socratic: "Socratic Method Guidance",
    simple: "ELI5 (Explain Like I'm 5)",
    deep: "Deep Academic Proofs"
  };

  return (
    <div className="space-y-8" id="solution-viewer">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/60">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          id="back-to-solver-btn"
        >
          <ChevronLeft className="w-5 h-5" />
          Back to Solver
        </button>
        
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${subjectMeta[doubt.subject].color}`}>
            {subjectMeta[doubt.subject].label}
          </span>
          <span className="px-2.5 py-1 text-xs font-semibold bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-full">
            {styleLabels[doubt.style]}
          </span>
          <span className="px-2.5 py-1 text-xs font-semibold bg-slate-100 border border-slate-200 text-slate-700 rounded-full capitalize">
            {doubt.grade} school
          </span>
          <button
            onClick={() => onBookmark(doubt.id)}
            className={`p-2 rounded-lg border transition-all flex items-center justify-center cursor-pointer ${
              doubt.isBookmarked
                ? "bg-amber-50 border-amber-200 text-amber-500 hover:bg-amber-100"
                : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600"
            }`}
            title={doubt.isBookmarked ? "Starred Doubt" : "Star for Review"}
            id="bookmark-doubt-btn"
          >
            <Star className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>

      {/* Primary solution layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Solution breakdown panel (2/3 width) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Summary and original problem */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <div>
              <span className="text-[10px] font-bold tracking-widest text-indigo-600 uppercase">Extracted Problem</span>
              <h2 className="text-xl font-bold text-slate-900 mt-1 leading-tight" id="solution-summary">
                {doubt.problemSummary}
              </h2>
            </div>
            
            {doubt.inputText && (
              <div className="p-4 bg-slate-50/60 rounded-xl border border-slate-100 text-slate-700 text-sm italic font-mono whitespace-pre-line leading-relaxed">
                "{doubt.inputText}"
              </div>
            )}

            {doubt.imageUrl && (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 max-h-52 inline-block">
                <img 
                  src={doubt.imageUrl.startsWith("data:") ? doubt.imageUrl : `data:image/jpeg;base64,${doubt.imageUrl}`} 
                  alt="Scanned homework attachment" 
                  className="max-h-52 object-contain"
                />
              </div>
            )}
          </div>

          {/* Concept Spotlight Card */}
          <div className="bg-gradient-to-br from-indigo-50 to-purple-50/60 p-6 rounded-2xl border border-indigo-100 shadow-sm relative overflow-hidden">
            <div className="absolute right-4 top-4 text-indigo-200/50 pointer-events-none">
              <Lightbulb className="w-16 h-16 stroke-[1.5]" />
            </div>
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-indigo-900 tracking-wide uppercase">Core Concept Spotlight</h3>
                <p className="text-slate-700 text-sm leading-relaxed font-sans mt-1">
                  {doubt.concept}
                </p>
              </div>
            </div>
          </div>

          {/* Steps list */}
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              Step-by-Step Breakdown
            </h3>
            
            <div className="space-y-3">
              {doubt.steps.map((step, index) => {
                const isExpanded = expandedStepIndex === index;
                return (
                  <div 
                    key={index} 
                    className={`bg-white border rounded-xl overflow-hidden transition-all duration-200 ${
                      isExpanded ? "border-indigo-200 shadow-sm" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {/* Step Header */}
                    <button
                      onClick={() => setExpandedStepIndex(isExpanded ? null : index)}
                      className="w-full px-5 py-4 flex items-center justify-between text-left select-none cursor-pointer hover:bg-slate-50/30"
                      id={`step-header-${index}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          isExpanded ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"
                        }`}>
                          {index + 1}
                        </div>
                        <h4 className="font-semibold text-slate-800 text-[15px]">{step.title}</h4>
                      </div>
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </button>

                    {/* Step Body */}
                    {isExpanded && (
                      <div className="px-5 pb-5 pt-1 border-t border-slate-50 space-y-3 ml-10">
                        <p className="text-sm text-slate-600 leading-relaxed font-sans">{step.explanation}</p>
                        
                        {step.formula && (
                          <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg flex justify-between items-center group">
                            <code className="text-xs font-mono text-slate-800 font-semibold">{step.formula}</code>
                            <button
                              onClick={() => handleCopyFormula(step.formula!, index)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded transition-all shadow-sm md:opacity-0 group-hover:opacity-100 cursor-pointer"
                              title="Copy formula"
                              id={`copy-formula-${index}`}
                            >
                              {copiedFormulaIndex === index ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Final Answer Block */}
          <div className="p-6 bg-emerald-50/60 border border-emerald-100 rounded-2xl flex items-start gap-4">
            <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1 flex-1">
              <h3 className="text-sm font-bold text-emerald-900 uppercase tracking-wider">Final Answer Summary</h3>
              <p className="text-slate-800 font-semibold text-base leading-relaxed font-mono">
                {doubt.finalAnswer}
              </p>
            </div>
          </div>

          {/* Practice Arena */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5" id="practice-arena">
            <div className="border-b border-slate-100 pb-4">
              <span className="text-[10px] font-bold tracking-widest text-emerald-600 uppercase">Comprehension Check</span>
              <h3 className="text-lg font-bold text-slate-800 mt-1">🎓 Lock-In Your Understanding</h3>
              <p className="text-xs text-slate-500 mt-0.5">Solve this parallel problem to verify you master the concept!</p>
            </div>

            <div className="p-4 bg-emerald-50/30 border border-emerald-100/50 rounded-xl">
              <p className="text-sm text-slate-700 font-sans leading-relaxed">
                {doubt.practiceQuestion}
              </p>
            </div>

            <form onSubmit={handleCheckPracticeAnswer} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter your calculation or short answer..."
                value={userPracticeAnswer}
                onChange={(e) => setUserPracticeAnswer(e.target.value)}
                disabled={hasCheckedAnswer && practiceStatus === "correct"}
                className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all text-sm font-mono text-slate-700"
                id="practice-input"
              />
              <button
                type="submit"
                disabled={!userPracticeAnswer.trim() || (hasCheckedAnswer && practiceStatus === "correct")}
                className="px-5 py-2.5 bg-emerald-600 text-white font-medium rounded-xl hover:bg-emerald-700 transition-all text-sm shadow-sm shadow-emerald-100 cursor-pointer disabled:opacity-50 disabled:shadow-none"
                id="submit-practice-btn"
              >
                Check Answer
              </button>
            </form>

            {/* Answer Feedbacks */}
            {hasCheckedAnswer && (
              <div className="space-y-4">
                {practiceStatus === "correct" ? (
                  <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl flex items-start gap-3 border border-emerald-100">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-600 mt-0.5" />
                    <div>
                      <p className="font-bold text-sm">Correct! Amazing job! 🎉</p>
                      <p className="text-xs text-emerald-700 mt-0.5">You've successfully solved this comprehension problem.</p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-amber-50 text-amber-800 rounded-xl flex items-start gap-3 border border-amber-100">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-600 mt-0.5" />
                    <div>
                      <p className="font-bold text-sm">Not quite right, but don't worry!</p>
                      <p className="text-xs text-amber-700 mt-0.5">Double check your steps or reveal the Socratic explanation below.</p>
                      <button
                        type="button"
                        onClick={() => setShowPracticeExplanation(true)}
                        className="mt-2 text-xs font-semibold underline text-amber-900"
                        id="reveal-explanation-btn"
                      >
                        Reveal step explanation
                      </button>
                    </div>
                  </div>
                )}

                {showPracticeExplanation && (
                  <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <h4 className="text-sm font-bold text-slate-800">Practice Problem Solution</h4>
                      <span className="text-xs font-mono font-bold bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                        Correct Answer: {doubt.practiceAnswer}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed font-sans">{doubt.practiceExplanation}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Socratic follow-up Tutor chat (1/3 width) */}
        <div className="lg:col-span-1 flex flex-col h-[650px] lg:h-full min-h-[500px] bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-xl overflow-hidden" id="socratic-chat-card">
          {/* Chat Header */}
          <div className="p-4 bg-slate-850 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                <MessageSquare className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  Socratic AI Tutor
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                </h3>
                <p className="text-[10px] text-slate-400">Ask why, request hints, or clarify steps</p>
              </div>
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 font-sans text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 max-w-[85%] ${msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                  msg.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-800 text-indigo-400 border border-slate-700"
                }`}>
                  {msg.role === "user" ? <User className="w-4 h-4" /> : <MessageSquare className="w-3.5 h-3.5" />}
                </div>
                <div className="space-y-1">
                  <div className={`p-3 rounded-2xl ${
                    msg.role === "user" 
                      ? "bg-indigo-600 text-white rounded-tr-none" 
                      : "bg-slate-800 text-slate-100 rounded-tl-none border border-slate-750"
                  }`}>
                    <p className="leading-relaxed whitespace-pre-line text-xs">{msg.text}</p>
                  </div>
                  <p className={`text-[9px] text-slate-500 ${msg.role === "user" ? "text-right" : "text-left"}`}>
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            ))}
            {isChatLoading && (
              <div className="flex gap-2.5 max-w-[80%] mr-auto">
                <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
                </div>
                <div className="bg-slate-800 p-3 rounded-2xl rounded-tl-none border border-slate-750 text-slate-400 flex items-center gap-1.5 text-xs">
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce delay-100" />
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce delay-200" />
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce delay-300" />
                  Thinking Socrates-style...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Preset Socratic quick chips */}
          <div className="px-4 py-2 bg-slate-950 border-t border-slate-850">
            <p className="text-[10px] text-slate-500 font-semibold uppercase mb-1.5">Quick Doubt Helpers</p>
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                "Why does this concept work?",
                "Give me a real-world example.",
                "Can you give me a Socratic hint?",
                "Show me a simpler example."
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  disabled={isChatLoading}
                  className="px-2.5 py-1 bg-slate-800 border border-slate-750 hover:bg-slate-750 text-[11px] text-indigo-200 font-medium rounded-full flex-shrink-0 transition-colors disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Input */}
          <div className="p-3 bg-slate-950 border-t border-slate-850">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ask your follow-up doubt..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                disabled={isChatLoading}
                className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl focus:outline-none focus:border-indigo-500 text-xs text-white placeholder:text-slate-500"
                id="chat-input"
              />
              <button
                type="button"
                onClick={() => handleSendChatMessage()}
                disabled={!chatInput.trim() || isChatLoading}
                className="p-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                id="chat-send-btn"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
