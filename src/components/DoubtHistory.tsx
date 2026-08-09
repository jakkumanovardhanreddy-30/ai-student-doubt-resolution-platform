import React, { useState } from "react";
import { Trash2, Star, Calendar, MessageSquare, BookOpen, Clock, Binary, Atom, FlaskConical, Dna, History as HistIcon, Sparkles } from "lucide-react";
import { SolvedDoubt, Subject } from "../types";

interface DoubtHistoryProps {
  doubts: SolvedDoubt[];
  onSelectDoubt: (doubt: SolvedDoubt) => void;
  onDeleteDoubt: (id: string) => void;
  onToggleBookmark: (id: string) => void;
}

export default function DoubtHistory({ doubts, onSelectDoubt, onDeleteDoubt, onToggleBookmark }: DoubtHistoryProps) {
  const [filter, setFilter] = useState<"all" | "starred">("all");
  const [subjectFilter, setSubjectFilter] = useState<Subject | "all">("all");

  const filteredDoubts = doubts.filter((doubt) => {
    const matchesStar = filter === "all" || doubt.isBookmarked;
    const matchesSubject = subjectFilter === "all" || doubt.subject === subjectFilter;
    return matchesStar && matchesSubject;
  });

  const subjectMeta: Record<Subject, { color: string; bgColor: string; label: string; icon: any }> = {
    math: { color: "text-blue-600 border-blue-100", bgColor: "bg-blue-50", label: "Math", icon: Binary },
    physics: { color: "text-purple-600 border-purple-100", bgColor: "bg-purple-50", label: "Physics", icon: Atom },
    chemistry: { color: "text-amber-600 border-amber-100", bgColor: "bg-amber-50", label: "Chemistry", icon: FlaskConical },
    biology: { color: "text-emerald-600 border-emerald-100", bgColor: "bg-emerald-50", label: "Biology", icon: Dna },
    history: { color: "text-orange-600 border-orange-100", bgColor: "bg-orange-50", label: "History", icon: HistIcon },
    literature: { color: "text-pink-600 border-pink-100", bgColor: "bg-pink-50", label: "Literature", icon: BookOpen },
    other: { color: "text-slate-600 border-slate-100", bgColor: "bg-slate-50", label: "Other", icon: Sparkles }
  };

  return (
    <div className="space-y-6" id="doubt-history-sidebar">
      {/* Filters bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filter === "all"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
            id="filter-all"
          >
            All Saved Doubts ({doubts.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("starred")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
              filter === "starred"
                ? "bg-amber-500 text-white shadow-sm"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
            id="filter-starred"
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            Starred Review ({doubts.filter(d => d.isBookmarked).length})
          </button>
        </div>

        {/* Subject Filter Dropdown */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-xs font-semibold text-slate-500">Filter Subject:</span>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as Subject | "all")}
            className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            id="subject-filter-select"
          >
            <option value="all">All Subjects</option>
            <option value="math">Mathematics</option>
            <option value="physics">Physics</option>
            <option value="chemistry">Chemistry</option>
            <option value="biology">Biology</option>
            <option value="history">History</option>
            <option value="literature">Literature</option>
            <option value="other">General / Other</option>
          </select>
        </div>
      </div>

      {/* Doubts Grid/List */}
      {filteredDoubts.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200/80 shadow-sm flex flex-col items-center">
          <div className="w-12 h-12 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center mb-4">
            <Calendar className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-700 mb-1">No doubts found</h3>
          <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
            {filter === "starred" 
              ? "You haven't starred any solved doubts for exam review yet. Star your resolved doubts to view them here!" 
              : "No solved doubts yet. Type or scan a homework problem above to trigger instant tutor resolutions."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="doubt-grid">
          {filteredDoubts.map((doubt) => {
            const SubjectIcon = subjectMeta[doubt.subject].icon;
            return (
              <div
                key={doubt.id}
                className="group bg-white rounded-xl border border-slate-200 hover:border-indigo-200 hover:shadow-sm transition-all flex flex-col overflow-hidden"
              >
                {/* Header item */}
                <div className="p-4 flex-1 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border flex items-center gap-1 ${subjectMeta[doubt.subject].color} ${subjectMeta[doubt.subject].bgColor}`}>
                      <SubjectIcon className="w-3 h-3" />
                      {subjectMeta[doubt.subject].label}
                    </span>
                    <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(doubt.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>

                  {/* Problem Summary Text */}
                  <div 
                    onClick={() => onSelectDoubt(doubt)}
                    className="cursor-pointer group-hover:text-indigo-600 transition-colors"
                  >
                    <h4 className="font-bold text-slate-800 text-[14px] line-clamp-1 leading-snug">
                      {doubt.problemSummary}
                    </h4>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                      {doubt.inputText || "Analyzing photo of homework question..."}
                    </p>
                  </div>
                </div>

                {/* Footer action buttons */}
                <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">
                    {doubt.style === "socratic" ? "Socratic" : doubt.style === "simple" ? "ELI5" : "Step-by-Step"}
                  </span>
                  
                  <div className="flex items-center gap-2.5">
                    {/* Bookmark Star */}
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(doubt.id)}
                      className={`p-1.5 rounded-md hover:bg-white transition-all cursor-pointer ${
                        doubt.isBookmarked ? "text-amber-500" : "text-slate-400 hover:text-slate-600"
                      }`}
                      id={`star-btn-${doubt.id}`}
                    >
                      <Star className={`w-4 h-4 ${doubt.isBookmarked ? "fill-current" : ""}`} />
                    </button>
                    {/* Delete Icon */}
                    <button
                      type="button"
                      onClick={() => onDeleteDoubt(doubt.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-white rounded-md transition-all cursor-pointer"
                      title="Delete saved resolution"
                      id={`delete-btn-${doubt.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
