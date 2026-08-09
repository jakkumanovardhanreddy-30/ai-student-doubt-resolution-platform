export type Subject = "math" | "physics" | "chemistry" | "biology" | "history" | "literature" | "other";

export type GradeLevel = "elementary" | "middle" | "high" | "university";

export type TutorStyle = "standard" | "simple" | "deep" | "socratic";

export interface Step {
  title: string;
  explanation: string;
  formula?: string;
}

export interface SolvedDoubt {
  id: string;
  timestamp: string;
  subject: Subject;
  grade: GradeLevel;
  style: TutorStyle;
  inputText?: string;
  imageUrl?: string;
  
  // API Response fields
  problemSummary: string;
  concept: string;
  steps: Step[];
  finalAnswer: string;
  practiceQuestion: string;
  practiceAnswer: string;
  practiceExplanation: string;
  
  // App states
  isBookmarked?: boolean;
  chatHistory?: ChatMessage[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}

export interface SubjectConfig {
  id: Subject;
  label: string;
  icon: string;
  color: string;
  bgColor: string;
  borderColor: string;
}
