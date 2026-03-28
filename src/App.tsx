/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Timer, RotateCcw, Play, CheckCircle2, XCircle, 
  ChevronRight, BarChart3, FileJson, FileText, Sparkles, 
  Settings, ArrowLeft, Upload, Copy, Check, FileUp,
  X, Pause
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import * as pdfjsLib from 'pdfjs-dist';
import Tesseract from 'tesseract.js';

// Set worker source for pdfjs-dist
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString();

// --- Types ---
interface Question {
  q_en: string;
  q_hi: string;
  options: string[];
  answer: string;
  topic?: string;
  explanation?: string;
}

interface QuizData {
  title: string;
  questions: Question[];
}

interface UserAnswer {
  questionIdx: number;
  selected: string | null;
  isCorrect: boolean;
  timeTaken: number;
}

interface TimerSettings {
  enabled: boolean;
  secondsPerQuestion: number;
}

// --- Default Data ---
const DEFAULT_QUIZ: QuizData = {
  title: "Vocabulary Master",
  questions: [
    { q_en: "Ample", q_hi: "Ample का अर्थ क्या है?", options: ["Enough", "Similar", "Scarce", "Careless"], answer: "Enough", topic: "Vocab" },
    { q_en: "Acme", q_hi: "Acme का अर्थ क्या है?", options: ["Peak", "Error", "Crowd", "Habit"], answer: "Peak", topic: "Vocab" },
    { q_en: "Alimony", q_hi: "Alimony का अर्थ क्या है?", options: ["Maintenance", "Punishment", "Property", "Advice"], answer: "Maintenance", topic: "Vocab" },
    { q_en: "Atone", q_hi: "Atone का अर्थ क्या है?", options: ["Compensate", "Destroy", "Refuse", "Forget"], answer: "Compensate", topic: "Vocab" },
    { q_en: "Amalgamate", q_hi: "Amalgamate का अर्थ क्या है?", options: ["Combine", "Separate", "Reject", "Delay"], answer: "Combine", topic: "Vocab" },
    { q_en: "Animosity", q_hi: "Animosity का अर्थ क्या है?", options: ["Hatred", "Friendship", "Calmness", "Agreement"], answer: "Hatred", topic: "Vocab" },
    { q_en: "Amplify", q_hi: "Amplify का अर्थ क्या है?", options: ["Increase", "Hide", "Reduce", "Stop"], answer: "Increase", topic: "Vocab" },
    { q_en: "Accord", q_hi: "Accord का अर्थ क्या है?", options: ["Agreement", "Argument", "Fight", "Refusal"], answer: "Agreement", topic: "Vocab" },
    { q_en: "Adverse", q_hi: "Adverse का अर्थ क्या है?", options: ["Unfavorable", "Helpful", "Pleasant", "Mild"], answer: "Unfavorable", topic: "Vocab" },
    { q_en: "Ad-Hoc", q_hi: "Ad-Hoc का अर्थ क्या है?", options: ["Temporary", "Permanent", "Usual", "Fixed"], answer: "Temporary", topic: "Vocab" },
    { q_en: "Averse", q_hi: "Averse का अर्थ क्या है?", options: ["Unwilling", "Ready", "Happy", "Interested"], answer: "Unwilling", topic: "Vocab" },
    { q_en: "Aptitude", q_hi: "Aptitude का अर्थ क्या है?", options: ["Ability", "Weakness", "Laziness", "Fear"], answer: "Ability", topic: "Vocab" },
    { q_en: "Amulet", q_hi: "Amulet का अर्थ क्या है?", options: ["Talisman", "Weapon", "Tool", "Machine"], answer: "Talisman", topic: "Vocab" },
    { q_en: "Adhere", q_hi: "Adhere का अर्थ क्या है?", options: ["Follow", "Break", "Ignore", "Refuse"], answer: "Follow", topic: "Vocab" },
    { q_en: "Audacity", q_hi: "Audacity का अर्थ क्या है?", options: ["Boldness", "Fear", "Silence", "Politeness"], answer: "Boldness", topic: "Vocab" },
    { q_en: "Assassination", q_hi: "Assassination का अर्थ क्या है?", options: ["Murder", "Rescue", "Protection", "Praise"], answer: "Murder", topic: "Vocab" },
    { q_en: "Ameliorate", q_hi: "Ameliorate का अर्थ क्या है?", options: ["Improve", "Damage", "Ignore", "Delay"], answer: "Improve", topic: "Vocab" },
    { q_en: "Appease", q_hi: "Appease का अर्थ क्या है?", options: ["Pacify", "Annoy", "Hurt", "Insult"], answer: "Pacify", topic: "Vocab" },
    { q_en: "Apparent", q_hi: "Apparent का अर्थ क्या है?", options: ["Obvious", "Hidden", "Confused", "False"], answer: "Obvious", topic: "Vocab" },
    { q_en: "Adulation", q_hi: "Adulation का अर्थ क्या है?", options: ["Praise", "Criticism", "Blame", "Insult"], answer: "Praise", topic: "Vocab" },
    { q_en: "Amnesty", q_hi: "Amnesty का अर्थ क्या है?", options: ["Pardon", "Punishment", "Arrest", "Trial"], answer: "Pardon", topic: "Vocab" },
    { q_en: "Adamant", q_hi: "Adamant का अर्थ क्या है?", options: ["Firm", "Weak", "Flexible", "Careless"], answer: "Firm", topic: "Vocab" },
    { q_en: "Affable", q_hi: "Affable का अर्थ क्या है?", options: ["Friendly", "Rude", "Angry", "Harsh"], answer: "Friendly", topic: "Vocab" },
    { q_en: "Analogy", q_hi: "Analogy का अर्थ क्या है?", options: ["Comparison", "Decision", "Order", "Story"], answer: "Comparison", topic: "Vocab" },
    { q_en: "Adage", q_hi: "Adage का अर्थ क्या है?", options: ["Proverb", "Rule", "Law", "Command"], answer: "Proverb", topic: "Vocab" }
  ]
};

// --- Helper Functions ---
const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// --- Main App ---
export default function App() {
  const [view, setView] = useState<'start' | 'quiz' | 'result' | 'creator'>('start');
  const [quizData, setQuizData] = useState<QuizData>(DEFAULT_QUIZ);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(10);
  const [selected, setSelected] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
  const [startTime, setStartTime] = useState<number>(0);
  const [totalTimeTaken, setTotalTimeTaken] = useState(0);
  const [timerSettings, setTimerSettings] = useState<TimerSettings>({
    enabled: true,
    secondsPerQuestion: 15
  });
  const [showTimerSettings, setShowTimerSettings] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showHindi, setShowHindi] = useState(true);
  
  // Creator State
  const [rawInput, setRawInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const correctSound = useRef<HTMLAudioElement | null>(null);
  const wrongSound = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('quiz_best_score');
    if (saved) setBestScore(parseInt(saved, 10));
    correctSound.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3');
    wrongSound.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2003/2003-preview.mp3');
  }, []);

  const startQuiz = (data: QuizData = quizData) => {
    const shuffled = shuffleArray(data.questions).map(q => ({
      ...q,
      options: shuffleArray(q.options)
    }));
    setQuestions(shuffled);
    setCurrentIdx(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setUserAnswers([]);
    setStartTime(Date.now());
    setView('quiz');
    setIsPaused(false);
    setShowExitConfirm(false);
    resetQuestion();
  };

  const exitQuiz = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setView('start');
    setCurrentIdx(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setUserAnswers([]);
    setIsPaused(false);
    setShowExitConfirm(false);
  };

  const resetQuestion = useCallback(() => {
    setSelected(null);
    setIsAnswered(false);
    setTimeLeft(timerSettings.enabled ? timerSettings.secondsPerQuestion : 999);
    setStartTime(Date.now());
  }, [timerSettings]);

  const handleNext = useCallback(() => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(prev => prev + 1);
      resetQuestion();
    } else {
      const finalTime = Math.round((Date.now() - startTime) / 1000);
      setTotalTimeTaken(finalTime);
      setView('result');
      if (score > bestScore) {
        setBestScore(score);
        localStorage.setItem('quiz_best_score', score.toString());
      }
    }
  }, [currentIdx, questions.length, score, bestScore, resetQuestion, startTime]);

  const handleAnswer = (option: string | null) => {
    if (isAnswered || isPaused || showExitConfirm) return;
    
    const currentQ = questions[currentIdx];
    const isCorrect = option === currentQ.answer;
    const timeTaken = Math.round((Date.now() - startTime) / 1000);

    setSelected(option);
    setIsAnswered(true);
    
    setUserAnswers(prev => [...prev, {
      questionIdx: currentIdx,
      selected: option,
      isCorrect,
      timeTaken
    }]);

    if (isCorrect) {
      setScore(prev => prev + 1);
      setStreak(prev => {
        const newStreak = prev + 1;
        if (newStreak > maxStreak) setMaxStreak(newStreak);
        return newStreak;
      });
      correctSound.current?.play().catch(() => {});
    } else {
      setStreak(0);
      wrongSound.current?.play().catch(() => {});
    }

    setTimeout(handleNext, 1500);
  };

  useEffect(() => {
    if (view === 'quiz' && !isAnswered && timerSettings.enabled && !isPaused && !showExitConfirm) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleAnswer(null); // Time's up
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [view, isAnswered, handleNext, timerSettings.enabled, isPaused, showExitConfirm]);

  // --- AI Processing ---
  const processAI = async (textOverride?: string) => {
    const textToProcess = textOverride || rawInput;
    if (!textToProcess.trim()) return;
    setIsProcessing(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Act as a senior exam system designer and data extraction expert.
Convert the following text into a clean JSON quiz format suitable for competitive exams like SSC CGL.

The input text is likely from a PDF (possibly OCR-scanned) and contains multiple sets of questions (e.g., Vocab, One Word Substitution).

Rules:
1. EXTRACT ALL QUESTIONS: Aim to find every single question in the text. There may be 50+ questions.
2. HANDLE MULTIPLE FORMATS: Detect questions starting with "1.", "2.", etc., OR "Q1.", "Q2.", etc.
3. SMART CLEANING: OCR often breaks lines randomly or splits options. Reconstruct the full question and its 4 options (A, B, C, D).
4. AUTO-ANSWER DETECTION: The text might not explicitly mark the correct answer. Use your internal knowledge (especially for English Vocab and One Word Substitution) to determine the correct answer for each question.
5. DUAL LANGUAGE QUESTIONS: Translate only the questions into Hindi. Keep options in English only.
6. Each question must include:
   - "q_en": question text in English
   - "q_hi": question text in Hindi
   - "options": array of exactly 4 options (English only)
   - "answer": the correct option (must be an exact string match to one of the options)
   - "topic": topic tag (e.g. Vocab, One Word Substitution, Grammar)
   - "explanation": A detailed step-by-step explanation or reasoning for why that answer is correct.

7. Important:
- No duplicate questions.
- Clean text (remove extra symbols, numbers, OCR errors).
- If missing options, intelligently generate plausible distractors.
- Ensure the JSON is perfectly formatted.

TEXT:
${textToProcess}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    q_en: { type: Type.STRING },
                    q_hi: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    answer: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    explanation: { type: Type.STRING }
                  },
                  required: ["q_en", "q_hi", "options", "answer", "explanation"]
                }
              }
            },
            required: ["title", "questions"]
          }
        }
      });

      const data = JSON.parse(response.text);
      setQuizData(data);
      startQuiz(data);
    } catch (err) {
      console.error(err);
      setError("Failed to process text. Ensure it contains enough quiz content.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleJSONImport = () => {
    try {
      const data = JSON.parse(rawInput);
      if (!data.questions || !Array.isArray(data.questions)) throw new Error("Invalid structure");
      setQuizData(data);
      startQuiz(data);
    } catch (err) {
      setError("Invalid JSON format. Please check the structure.");
    }
  };

  const handlePDFUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setOcrProgress(0);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = "";

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        
        // Try to extract text first
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => item.str)
          .join(" ");
        
        if (pageText.trim().length > 50) {
          // If there's enough selectable text, use it
          fullText += pageText + "\n";
        } else {
          // Otherwise, use OCR
          const viewport = page.getViewport({ scale: 2 });
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          canvas.height = viewport.height;
          canvas.width = viewport.width;

          await page.render({ canvasContext: ctx, viewport: viewport, canvas: canvas }).promise;

          const { data: { text } } = await Tesseract.recognize(canvas, 'eng', {
            logger: m => {
              if (m.status === 'recognizing text') {
                const progress = (i - 1) / pdf.numPages + (m.progress / pdf.numPages);
                setOcrProgress(Math.round(progress * 100));
              }
            }
          });
          fullText += text + "\n";
        }
        setOcrProgress(Math.round((i / pdf.numPages) * 100));
      }

      if (!fullText.trim()) throw new Error("No text found in PDF.");
      
      setRawInput(fullText);
      await processAI(fullText);
    } catch (err) {
      console.error(err);
      setError("Failed to extract text. Ensure the PDF is not password protected.");
    } finally {
      setIsProcessing(false);
      setOcrProgress(0);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans selection:bg-indigo-500/30">
      {/* Background Glows */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-indigo-600/20 blur-[120px] rounded-full" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-purple-600/20 blur-[120px] rounded-full" />
      </div>

      <AnimatePresence mode="wait">
        {view === 'start' && (
          <motion.div
            key="start"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="w-full max-w-md p-8 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl text-center z-10"
          >
            <div className="w-20 h-20 bg-indigo-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-indigo-500/30">
              <Sparkles className="w-10 h-10 text-indigo-400" />
            </div>
            <h1 className="text-4xl font-bold mb-2 tracking-tight">QuizGenius</h1>
            <p className="text-slate-400 mb-8">Play the default vocab quiz or create your own from raw text or JSON.</p>
            
            <div className="space-y-3">
              <button
                onClick={() => startQuiz()}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
              >
                <Play className="w-5 h-5 fill-current" />
                Play Default Quiz
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setView('creator')}
                  className="py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Upload className="w-5 h-5" />
                  Create
                </button>
                <button
                  onClick={() => setShowTimerSettings(true)}
                  className="py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Timer className="w-5 h-5" />
                  Timer
                </button>
              </div>
            </div>

            {bestScore > 0 && (
              <div className="mt-8 p-4 rounded-2xl bg-white/5 border border-white/5 inline-block">
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mb-1">Best Score</p>
                <p className="text-2xl font-mono text-indigo-400">{bestScore}</p>
              </div>
            )}
          </motion.div>
        )}

        {view === 'creator' && (
          <motion.div
            key="creator"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-2xl p-8 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl z-10"
          >
            <button onClick={() => setView('start')} className="flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition-colors">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-3xl font-bold">Quiz Creator</h2>
              <div className="flex items-center gap-2 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full">
                <div className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse" />
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Smart AI Extraction</span>
              </div>
            </div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-slate-400">Paste messy PDF text to use AI extraction, or paste valid JSON directly.</p>
              <button 
                onClick={() => {
                  const template = JSON.stringify({
                    title: "SSC Quiz",
                    questions: [{
                      q: "Question text",
                      options: ["Option A", "Option B", "Option C", "Option D"],
                      answer: "Option A",
                      topic: "Vocab"
                    }]
                  }, null, 2);
                  navigator.clipboard.writeText(template);
                  setRawInput(template);
                }}
                className="text-xs flex items-center gap-1 text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                <Copy className="w-3 h-3" /> Copy Template
              </button>
              <button 
                onClick={() => setShowJsonPreview(true)}
                className="text-xs flex items-center gap-1 text-indigo-400 hover:text-indigo-300 transition-colors ml-4"
              >
                <FileJson className="w-3 h-3" /> Preview JSON
              </button>
            </div>

            <textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder='Paste your text or JSON here...'
              className="w-full h-64 bg-slate-900/50 border border-white/10 rounded-2xl p-4 font-mono text-sm focus:outline-none focus:border-indigo-500/50 transition-colors resize-none mb-4"
            />

            {error && <p className="text-red-400 text-sm mb-4 flex items-center gap-2"><XCircle className="w-4 h-4" /> {error}</p>}

            <div className="grid grid-cols-2 gap-4">
              <div className="relative">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handlePDFUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  disabled={isProcessing}
                />
                <button
                  disabled={isProcessing}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-2xl font-bold flex flex-col items-center justify-center gap-1 transition-all"
                >
                  <div className="flex items-center gap-2">
                    {isProcessing ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FileUp className="w-5 h-5" />}
                    Upload PDF
                  </div>
                  {ocrProgress > 0 && ocrProgress < 100 && (
                    <span className="text-[10px] uppercase tracking-widest opacity-70">OCR: {ocrProgress}%</span>
                  )}
                </button>
              </div>
              <button
                disabled={isProcessing}
                onClick={() => processAI()}
                className="py-4 bg-white/10 hover:bg-white/20 disabled:opacity-50 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Sparkles className="w-5 h-5" />
                AI Extract (Text)
              </button>
              <button
                onClick={handleJSONImport}
                className="col-span-2 py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-white/10"
              >
                <FileJson className="w-5 h-5" />
                Import JSON
              </button>
            </div>
          </motion.div>
        )}

        {view === 'quiz' && (
          <motion.div
            key="quiz"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-2xl z-10"
          >
            <div className="flex items-center justify-between mb-6 px-2">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setShowExitConfirm(true)}
                  className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all active:scale-90"
                  title="Exit Quiz"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-mono text-slate-400">
                  Q{currentIdx + 1}/{questions.length}
                </div>
                <div className="flex items-center gap-2 text-indigo-400">
                  <Timer className={`w-5 h-5 ${timeLeft <= 3 ? 'animate-pulse text-red-400' : ''}`} />
                  <span className={`font-mono text-lg font-bold ${timeLeft <= 3 ? 'text-red-400' : ''}`}>
                    {timeLeft}s
                  </span>
                </div>
                <button 
                  onClick={() => setIsPaused(!isPaused)}
                  className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10 transition-all active:scale-90"
                  title={isPaused ? "Resume" : "Pause"}
                >
                  {isPaused ? <Play className="w-5 h-5 fill-current" /> : <Pause className="w-5 h-5 fill-current" />}
                </button>
                <button 
                  onClick={() => setShowHindi(!showHindi)}
                  className={`p-2 rounded-xl border transition-all active:scale-90 flex items-center gap-1 ${
                    showHindi ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-400' : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                  title="Toggle Hindi"
                >
                  <Sparkles className="w-4 h-4" />
                  <span className="text-[10px] font-bold">HI</span>
                </button>
                {streak >= 2 && (
                  <motion.div 
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex items-center gap-1 px-2 py-1 bg-orange-500/20 border border-orange-500/30 rounded-lg text-orange-400 text-[10px] font-bold uppercase"
                  >
                    <Sparkles className="w-3 h-3" /> {streak} Streak
                  </motion.div>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold">{quizData.title}</p>
                <p className="text-xl font-mono font-bold text-indigo-400">Score: {score}</p>
              </div>
            </div>

            <div className="w-full h-1.5 bg-white/5 rounded-full mb-8 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
                className="h-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
              />
            </div>

            <div className="p-8 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl mb-6 relative overflow-hidden">
              <AnimatePresence>
                {isPaused && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center"
                  >
                    <div className="w-20 h-20 bg-indigo-500/20 rounded-full flex items-center justify-center mb-6 border border-indigo-500/30">
                      <Pause className="w-10 h-10 text-indigo-400 fill-current" />
                    </div>
                    <h3 className="text-3xl font-bold mb-2">Quiz Paused</h3>
                    <p className="text-slate-400 mb-8">Take a breath. Your progress is safe.</p>
                    <button 
                      onClick={() => setIsPaused(false)}
                      className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center gap-2"
                    >
                      <Play className="w-5 h-5 fill-current" /> Resume Quiz
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {questions[currentIdx].topic && (
                <p className="text-xs uppercase tracking-widest text-indigo-400 font-bold mb-2">{questions[currentIdx].topic}</p>
              )}
              <h2 className="text-3xl font-bold leading-tight mb-2 text-white">
                {questions[currentIdx].q_en}
              </h2>
              {showHindi && (
                <p className="text-lg text-slate-400 mb-8 leading-relaxed italic">
                  {questions[currentIdx].q_hi}
                </p>
              )}
              {!showHindi && <div className="mb-8" />}

              <div className="grid gap-4">
                {questions[currentIdx].options.map((option, idx) => {
                  const isCorrect = option === questions[currentIdx].answer;
                  const isSelected = option === selected;
                  
                  let buttonClass = "w-full p-5 rounded-2xl border text-left transition-all flex items-center justify-between group ";
                  if (!isAnswered) {
                    buttonClass += "bg-white/5 border-white/10 hover:bg-white/10 hover:border-indigo-500/50 active:scale-[0.98]";
                  } else {
                    if (isCorrect) buttonClass += "bg-emerald-500/20 border-emerald-500/50 text-emerald-400";
                    else if (isSelected) buttonClass += "bg-red-500/20 border-red-500/50 text-red-400";
                    else buttonClass += "bg-white/5 border-white/5 opacity-40";
                  }

                  return (
                    <button
                      key={idx}
                      disabled={isAnswered}
                      onClick={() => handleAnswer(option)}
                      className={buttonClass}
                    >
                      <span className="flex items-center gap-4">
                        <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold border ${
                          isAnswered ? 'border-transparent' : 'border-white/10 group-hover:border-indigo-500/50'
                        }`}>
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="font-medium">{option}</span>
                      </span>
                      {isAnswered && isCorrect && <CheckCircle2 className="w-6 h-6 text-emerald-400" />}
                      {isAnswered && isSelected && !isCorrect && <XCircle className="w-6 h-6 text-red-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {view === 'result' && (
          <motion.div
            key="result"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl p-10 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl text-center z-10"
          >
            <div className="mb-8">
              <div className="w-24 h-24 bg-indigo-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-indigo-500/30 relative">
                <Trophy className="w-12 h-12 text-indigo-400" />
                <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 2 }} className="absolute inset-0 bg-indigo-500/10 rounded-full blur-xl" />
              </div>
              <h2 className="text-3xl font-bold mb-2">Performance Analysis</h2>
              <p className="text-slate-400">{quizData.title} • SSC CGL Style Report</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Score</p>
                <p className="text-2xl font-mono text-indigo-400">{score}/{questions.length}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Accuracy</p>
                <p className="text-2xl font-mono text-emerald-400">{Math.round((score / questions.length) * 100)}%</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Max Streak</p>
                <p className="text-2xl font-mono text-orange-400">{maxStreak}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Correct</p>
                <p className="text-2xl font-mono text-emerald-400">{score}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Wrong</p>
                <p className="text-2xl font-mono text-red-400">{questions.length - score}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">Total Time</p>
                <p className="text-2xl font-mono text-purple-400">{totalTimeTaken}s</p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => startQuiz()}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                Restart Quiz
              </button>
              <button
                onClick={() => setView('solutions')}
                className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                View Solutions
              </button>
              <button
                onClick={() => setView('start')}
                className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 rounded-2xl font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                Main Menu
              </button>
            </div>
          </motion.div>
        )}

        {view === 'solutions' && (
          <motion.div
            key="solutions"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-3xl z-10"
          >
            <div className="flex items-center justify-between mb-6">
              <button onClick={() => setView('result')} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back to Results
              </button>
              <h2 className="text-2xl font-bold">Detailed Solutions</h2>
            </div>

            <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-4 custom-scrollbar">
              {questions.map((q, idx) => {
                const answer = userAnswers.find(a => a.questionIdx === idx);
                return (
                  <div key={idx} className="p-6 rounded-3xl bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-slate-500 uppercase tracking-widest">Question {idx + 1}</span>
                        {answer?.timeTaken !== undefined && (
                          <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                            <Timer className="w-3 h-3" /> {answer.timeTaken}s
                          </span>
                        )}
                      </div>
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                        answer?.isCorrect ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                      }`}>
                        {answer?.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    </div>
                    <div className="mb-4">
                      <p className="text-lg font-medium text-white">{q.q_en}</p>
                      <p className="text-sm text-slate-400 italic">{q.q_hi}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                      {q.options.map((opt, oIdx) => (
                        <div 
                          key={oIdx}
                          className={`p-3 rounded-xl border text-sm ${
                            opt === q.answer 
                              ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' 
                              : opt === answer?.selected && !answer?.isCorrect
                                ? 'bg-red-500/10 border-red-500/50 text-red-400'
                                : 'bg-white/5 border-white/5 text-slate-400'
                          }`}
                        >
                          {opt}
                        </div>
                      ))}
                    </div>
                    <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/20">
                      <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                        <Sparkles className="w-3 h-3" /> AI Explanation
                      </p>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {q.explanation || "No explanation available for this question."}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {/* Exit Confirmation Modal */}
        {showExitConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full max-w-md p-8 rounded-3xl bg-slate-900 border border-white/10 shadow-2xl text-center"
            >
              <div className="w-16 h-16 bg-red-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-red-500/30">
                <XCircle className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="text-2xl font-bold mb-2">Exit Quiz?</h3>
              <p className="text-slate-400 mb-8">Are you sure you want to exit? Your current progress will be lost.</p>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setShowExitConfirm(false)}
                  className="py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={exitQuiz}
                  className="py-4 bg-red-600 hover:bg-red-500 text-white rounded-2xl font-bold transition-all"
                >
                  Yes, Exit
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Timer Settings Modal */}
        {showTimerSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-sm bg-slate-900 border border-white/10 rounded-3xl p-8 shadow-2xl"
            >
              <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <Timer className="w-6 h-6 text-indigo-400" /> Timer Settings
              </h3>
              
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-medium">Enable Timer</span>
                  <button
                    onClick={() => setTimerSettings(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`w-12 h-6 rounded-full transition-colors relative ${timerSettings.enabled ? 'bg-indigo-600' : 'bg-slate-700'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${timerSettings.enabled ? 'left-7' : 'left-1'}`} />
                  </button>
                </div>

                {timerSettings.enabled && (
                  <div className="space-y-3">
                    <p className="text-xs uppercase tracking-widest text-slate-500 font-bold">Seconds per Question</p>
                    <div className="grid grid-cols-3 gap-2">
                      {[5, 15, 30].map(sec => (
                        <button
                          key={sec}
                          onClick={() => setTimerSettings(prev => ({ ...prev, secondsPerQuestion: sec }))}
                          className={`py-2 rounded-xl border font-mono text-sm transition-all ${
                            timerSettings.secondsPerQuestion === sec 
                              ? 'bg-indigo-600 border-indigo-500 text-white' 
                              : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setShowTimerSettings(false)}
                  className="w-full py-4 bg-white text-slate-950 rounded-2xl font-bold mt-4 hover:bg-slate-200 transition-colors"
                >
                  Save Settings
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* JSON Preview Modal */}
      <AnimatePresence>
        {showJsonPreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-2xl bg-slate-900 border border-white/10 rounded-3xl p-8 shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold flex items-center gap-2">
                  <FileJson className="w-6 h-6 text-indigo-400" /> JSON Preview
                </h3>
                <button onClick={() => setShowJsonPreview(false)} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                  <XCircle className="w-6 h-6 text-slate-500" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto bg-black/50 rounded-2xl p-4 font-mono text-xs text-indigo-300 custom-scrollbar">
                <pre>{JSON.stringify(quizData, null, 2)}</pre>
              </div>

              <button
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(quizData, null, 2));
                  setShowJsonPreview(false);
                }}
                className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold mt-6 hover:bg-indigo-500 transition-colors flex items-center justify-center gap-2"
              >
                <Copy className="w-5 h-5" /> Copy JSON & Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
