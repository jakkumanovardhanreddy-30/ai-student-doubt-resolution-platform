import React, { useState, useRef, useEffect } from "react";
import { 
  Camera, Upload, Edit3, Trash2, Binary, Atom, FlaskConical, Dna, 
  History, BookOpen, Sparkles, AlertCircle, RefreshCw, RefreshCw as ResetIcon
} from "lucide-react";
import { Subject, GradeLevel, TutorStyle, SubjectConfig } from "../types";

interface HomeworkInputProps {
  onSolve: (data: {
    text: string;
    subject: Subject;
    grade: GradeLevel;
    style: TutorStyle;
    image?: { data: string; mimeType: string };
  }) => void;
  isLoading: boolean;
}

const SUBJECT_CONFIGS: SubjectConfig[] = [
  { id: "math", label: "Mathematics", icon: "Binary", color: "text-blue-600", bgColor: "bg-blue-50 hover:bg-blue-100", borderColor: "border-blue-200" },
  { id: "physics", label: "Physics", icon: "Atom", color: "text-purple-600", bgColor: "bg-purple-50 hover:bg-purple-100", borderColor: "border-purple-200" },
  { id: "chemistry", label: "Chemistry", icon: "FlaskConical", color: "text-amber-600", bgColor: "bg-amber-50 hover:bg-amber-100", borderColor: "border-amber-200" },
  { id: "biology", label: "Biology", icon: "Dna", color: "text-emerald-600", bgColor: "bg-emerald-50 hover:bg-emerald-100", borderColor: "border-emerald-200" },
  { id: "history", label: "History", icon: "History", color: "text-orange-600", bgColor: "bg-orange-50 hover:bg-orange-100", borderColor: "border-orange-200" },
  { id: "literature", label: "Literature", icon: "BookOpen", color: "text-pink-600", bgColor: "bg-pink-50 hover:bg-pink-100", borderColor: "border-pink-200" },
  { id: "other", label: "Other / General", icon: "Sparkles", color: "text-slate-600", bgColor: "bg-slate-50 hover:bg-slate-100", borderColor: "border-slate-200" },
];

export default function HomeworkInput({ onSolve, isLoading }: HomeworkInputProps) {
  const [text, setText] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<Subject>("math");
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel>("high");
  const [selectedStyle, setSelectedStyle] = useState<TutorStyle>("standard");
  
  // Media Input Tabs: "text", "upload", "camera", "draw"
  const [activeMediaTab, setActiveMediaTab] = useState<"text" | "upload" | "camera" | "draw">("text");
  
  // Image attachments (base64 string and mimeType)
  const [attachedImage, setAttachedImage] = useState<{ data: string; mimeType: string } | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  // Camera references
  const videoRef = useRef<HTMLVideoElement>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Canvas drawing references
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawColor, setDrawColor] = useState("#000000");
  const [drawLineWidth, setDrawLineWidth] = useState(4);

  // Stop camera stream on unmount or tab change
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [activeMediaTab]);

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Camera access failed:", err);
      setCameraError("Could not access your camera. Please check permissions.");
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg");
        const base64Data = dataUrl.split(",")[1];
        setAttachedImage({ data: base64Data, mimeType: "image/jpeg" });
        setImagePreviewUrl(dataUrl);
        stopCamera();
        setActiveMediaTab("text"); // Switch back to main tab to view problem details
      }
    }
  };

  // Canvas Drawing Logic
  useEffect(() => {
    if (activeMediaTab === "draw" && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        // Fill canvas with white background initially
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [activeMediaTab]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    const coords = getEventCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const coords = getEventCoords(e, canvas);
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = drawLineWidth;
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
    e.preventDefault(); // prevent scrolling on touch devices
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const saveCanvasSketch = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const base64Data = dataUrl.split(",")[1];
    setAttachedImage({ data: base64Data, mimeType: "image/png" });
    setImagePreviewUrl(dataUrl);
    setActiveMediaTab("text"); // Switch back
  };

  const getEventCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      if (e.touches.length === 0) return { x: 0, y: 0 };
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
  };

  // File Upload Logic
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const dataUrl = event.target.result as string;
          const base64Data = dataUrl.split(",")[1];
          setAttachedImage({ data: base64Data, mimeType: file.type });
          setImagePreviewUrl(dataUrl);
          setActiveMediaTab("text"); // return
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const removeAttachment = () => {
    setAttachedImage(null);
    setImagePreviewUrl(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !attachedImage) {
      return;
    }
    onSolve({
      text,
      subject: selectedSubject,
      grade: selectedGrade,
      style: selectedStyle,
      image: attachedImage || undefined,
    });
  };

  // Helper for rendering icons dynamically
  const renderSubjectIcon = (iconName: string) => {
    switch (iconName) {
      case "Binary": return <Binary className="w-5 h-5 mr-2" />;
      case "Atom": return <Atom className="w-5 h-5 mr-2" />;
      case "FlaskConical": return <FlaskConical className="w-5 h-5 mr-2" />;
      case "Dna": return <Dna className="w-5 h-5 mr-2" />;
      case "History": return <History className="w-5 h-5 mr-2" />;
      case "BookOpen": return <BookOpen className="w-5 h-5 mr-2" />;
      default: return <Sparkles className="w-5 h-5 mr-2" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden" id="homework-input-container">
      {/* Visual Input Media Selector Header */}
      <div className="flex border-b border-slate-100 bg-slate-50/50">
        <button
          type="button"
          onClick={() => setActiveMediaTab("text")}
          className={`flex-1 py-3.5 px-4 text-sm font-medium border-b-2 flex items-center justify-center transition-all ${
            activeMediaTab === "text"
              ? "border-indigo-600 text-indigo-600 bg-white"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
          id="tab-text"
        >
          <Edit3 className="w-4 h-4 mr-2" />
          Doubt details
        </button>
        <button
          type="button"
          onClick={() => setActiveMediaTab("upload")}
          className={`flex-1 py-3.5 px-4 text-sm font-medium border-b-2 flex items-center justify-center transition-all ${
            activeMediaTab === "upload"
              ? "border-indigo-600 text-indigo-600 bg-white"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
          id="tab-upload"
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Image
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveMediaTab("camera");
            startCamera();
          }}
          className={`flex-1 py-3.5 px-4 text-sm font-medium border-b-2 flex items-center justify-center transition-all ${
            activeMediaTab === "camera"
              ? "border-indigo-600 text-indigo-600 bg-white"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
          id="tab-camera"
        >
          <Camera className="w-4 h-4 mr-2" />
          Scan Camera
        </button>
        <button
          type="button"
          onClick={() => setActiveMediaTab("draw")}
          className={`flex-1 py-3.5 px-4 text-sm font-medium border-b-2 flex items-center justify-center transition-all ${
            activeMediaTab === "draw"
              ? "border-indigo-600 text-indigo-600 bg-white"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
          id="tab-draw"
        >
          <Edit3 className="w-4 h-4 mr-2 text-slate-500" />
          Sketchpad
        </button>
      </div>

      {/* Main Form Fields / Interactive Areas */}
      <div className="p-6">
        {activeMediaTab === "text" && (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Display Attached Image Preview if available */}
            {imagePreviewUrl && (
              <div className="flex items-center space-x-4 p-3 bg-indigo-50/50 rounded-xl border border-indigo-100">
                <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-indigo-200 bg-white flex-shrink-0">
                  <img src={imagePreviewUrl} alt="Homework Scanned" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-700 truncate">Homework Attachment Scanned</p>
                  <p className="text-xs text-slate-500">This image will be analyzed by our AI tutor.</p>
                </div>
                <button
                  type="button"
                  onClick={removeAttachment}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  title="Remove image"
                  id="remove-image-btn"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Problem Textarea */}
            <div>
              <label htmlFor="problem-text" className="block text-sm font-semibold text-slate-700 mb-2">
                {attachedImage ? "Add extra question details or note (optional):" : "Type, paste, or write your doubt/problem:"}
              </label>
              <textarea
                id="problem-text"
                rows={5}
                placeholder={
                  attachedImage 
                    ? "E.g., 'Please solve question number 3' or 'I need help understanding Step B'" 
                    : "E.g., 'Solve the quadratic equation: 2x^2 - 5x + 2 = 0' or 'Why did the Roman Empire fall in the west but survive in the east?'"
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all placeholder:text-slate-400 text-slate-700 text-[15px]"
              />
            </div>

            {/* Grid options for Subject, Grade, Style */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Subject Select */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">Subject Field</label>
                <div className="grid grid-cols-2 gap-2">
                  {SUBJECT_CONFIGS.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubject(sub.id)}
                      className={`flex items-center px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                        selectedSubject === sub.id
                          ? `${sub.bgColor} ${sub.borderColor} ${sub.color} shadow-sm ring-1 ring-indigo-500`
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                      id={`subject-select-${sub.id}`}
                    >
                      {renderSubjectIcon(sub.icon)}
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tutor style and grade */}
              <div className="space-y-4">
                {/* Grade Level */}
                <div className="space-y-2">
                  <label htmlFor="grade-select" className="block text-sm font-semibold text-slate-700">Grade Level</label>
                  <select
                    id="grade-select"
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value as GradeLevel)}
                    className="w-full px-3 py-2.5 border border-slate-200 bg-white rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm text-slate-700"
                  >
                    <option value="elementary">Elementary School (Grades 1-5)</option>
                    <option value="middle">Middle School (Grades 6-8)</option>
                    <option value="high">High School (Grades 9-12)</option>
                    <option value="university">College / University</option>
                  </select>
                </div>

                {/* Tutoring Style */}
                <div className="space-y-2">
                  <label htmlFor="style-select" className="block text-sm font-semibold text-slate-700">AI Tutoring Style</label>
                  <select
                    id="style-select"
                    value={selectedStyle}
                    onChange={(e) => setSelectedStyle(e.target.value as TutorStyle)}
                    className="w-full px-3 py-2.5 border border-slate-200 bg-white rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm text-slate-700"
                  >
                    <option value="standard">Standard Tutor (Step-by-Step solutions)</option>
                    <option value="socratic">Socratic Guide (Lead with questions/hints)</option>
                    <option value="simple">Explain Like I'm 5 (Analogy & simplified concepts)</option>
                    <option value="deep">Deep Dive (Rigorous proofs & theory details)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Submit doubt Button */}
            <div className="pt-2 border-t border-slate-100">
              <button
                type="submit"
                disabled={isLoading || (!text.trim() && !attachedImage)}
                className="w-full py-3.5 px-6 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-medium rounded-xl hover:from-indigo-700 hover:to-violet-700 transition-all shadow-md shadow-indigo-200 disabled:opacity-50 disabled:shadow-none flex items-center justify-center gap-2 cursor-pointer text-base"
                id="solve-homework-btn"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    Analyzing and Solving Homework...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 text-indigo-200" />
                    Get Instant Explanation
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {activeMediaTab === "upload" && (
          <div className="space-y-4">
            <div className="border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-2xl p-8 text-center transition-all bg-slate-50/50 cursor-pointer relative">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                id="file-upload-input"
              />
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 mb-4">
                  <Upload className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-700 mb-1">Drag and drop your homework photo</h3>
                <p className="text-sm text-slate-500 mb-4">Supports PNG, JPG, JPEG, and WEBP formats</p>
                <span className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors">
                  Select File from Computer
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveMediaTab("text")}
              className="w-full py-2.5 px-4 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors text-sm"
              id="cancel-upload-btn"
            >
              Cancel
            </button>
          </div>
        )}

        {activeMediaTab === "camera" && (
          <div className="space-y-4">
            {cameraError ? (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-start gap-3 border border-red-100">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Camera Error</p>
                  <p className="text-xs text-red-600 mt-1">{cameraError}</p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="mt-2 text-xs font-semibold underline text-red-800"
                  >
                    Retry connection
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-2xl bg-black aspect-video max-w-lg mx-auto border border-slate-800">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                {/* Visual scan overlay guideline */}
                <div className="absolute inset-6 border border-white/20 rounded-xl pointer-events-none flex items-center justify-center">
                  <div className="w-8 h-8 border-t-2 border-l-2 border-white absolute top-0 left-0" />
                  <div className="w-8 h-8 border-t-2 border-r-2 border-white absolute top-0 right-0" />
                  <div className="w-8 h-8 border-b-2 border-l-2 border-white absolute bottom-0 left-0" />
                  <div className="w-8 h-8 border-b-2 border-r-2 border-white absolute bottom-0 right-0" />
                  <p className="text-white/60 text-xs text-center px-4 bg-black/40 py-1 rounded-full">
                    Position homework text/image inside box
                  </p>
                </div>
              </div>
            )}

            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={capturePhoto}
                disabled={!cameraStream}
                className="py-3 px-6 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 text-sm cursor-pointer disabled:opacity-50"
                id="capture-photo-btn"
              >
                <Camera className="w-4 h-4" />
                Capture Snapshot
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setActiveMediaTab("text");
                }}
                className="py-3 px-6 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors text-sm"
                id="cancel-camera-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {activeMediaTab === "draw" && (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700 mb-2">
                Draw formulas, geometry, or sketches below:
              </p>
              
              {/* Brush Controls */}
              <div className="flex items-center justify-center gap-4 mb-3 bg-slate-50 p-2 rounded-xl border border-slate-100 max-w-sm mx-auto">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500">Color:</span>
                  <div className="flex gap-1">
                    {["#000000", "#1e40af", "#b91c1c", "#15803d"].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDrawColor(c)}
                        className={`w-5 h-5 rounded-full border transition-transform ${
                          drawColor === c ? "scale-125 ring-1 ring-indigo-500" : ""
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div className="h-4 w-px bg-slate-200" />
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500">Brush:</span>
                  <input
                    type="range"
                    min="2"
                    max="12"
                    value={drawLineWidth}
                    onChange={(e) => setDrawLineWidth(Number(e.target.value))}
                    className="w-16 accent-indigo-600"
                  />
                  <span className="text-[10px] font-mono font-bold text-slate-600 w-4">{drawLineWidth}px</span>
                </div>
              </div>
            </div>

            {/* Drawing Canvas */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-inner bg-white max-w-md mx-auto">
              <canvas
                ref={canvasRef}
                width={400}
                height={260}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full cursor-crosshair block bg-white"
                id="scratchpad-canvas"
              />
            </div>

            {/* Canvas Actions */}
            <div className="flex gap-2 justify-center max-w-md mx-auto">
              <button
                type="button"
                onClick={clearCanvas}
                className="flex-1 py-2 px-4 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-colors text-sm flex items-center justify-center gap-1"
                id="clear-canvas-btn"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
              <button
                type="button"
                onClick={saveCanvasSketch}
                className="flex-1 py-2 px-4 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-colors text-sm flex items-center justify-center gap-1 cursor-pointer"
                id="save-sketch-btn"
              >
                <Sparkles className="w-4 h-4 text-indigo-200" />
                Use Sketch
              </button>
              <button
                type="button"
                onClick={() => setActiveMediaTab("text")}
                className="py-2 px-4 border border-slate-200 text-slate-500 hover:bg-slate-50 rounded-xl transition-colors text-sm"
                id="cancel-sketch-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
