import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CameraView } from './components/CameraView';
import { recognizeObject, RecognitionResult, generateSpeech } from './services/gemini';
import { X, Languages, Volume2, Info, ChevronRight, Loader2 } from 'lucide-react';

type Language = 'en' | 'jp' | 'zh';

export default function App() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState<string | null>(null);
  const [result, setResult] = useState<RecognitionResult | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [targetLang, setTargetLang] = useState<Language>('zh');
  const [error, setError] = useState<string | null>(null);

  const handleCapture = useCallback(async (base64: string) => {
    setIsProcessing(true);
    setError(null);
    setCapturedImage(base64);
    
    try {
      const recognition = await recognizeObject(base64);
      if (recognition) {
        setResult(recognition);
      } else {
        setError("Could not recognize the object. Please try again with a clearer view.");
      }
    } catch (err) {
      setError("An error occurred during analysis. Please check your connection.");
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const playPronunciation = async (text: string, lang: Language) => {
    if (isSpeaking) return;
    
    setIsSpeaking(lang);
    try {
      const base64Audio = await generateSpeech(text, lang);
      if (base64Audio) {
        const audioBlob = await fetch(`data:audio/wav;base64,${base64Audio}`).then(r => r.blob());
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audio.onended = () => {
          setIsSpeaking(null);
          URL.revokeObjectURL(audioUrl);
        };
        await audio.play();
      } else {
        setIsSpeaking(null);
      }
    } catch (err) {
      console.error("Error playing audio:", err);
      setIsSpeaking(null);
    }
  };

  const reset = () => {
    setResult(null);
    setCapturedImage(null);
    setIsProcessing(false);
    setError(null);
    setIsSpeaking(null);
  };

  const cycleLanguage = () => {
    const langs: Language[] = ['zh', 'en', 'jp'];
    const currentIndex = langs.indexOf(targetLang);
    const nextIndex = (currentIndex + 1) % langs.length;
    setTargetLang(langs[nextIndex]);
  };

  const getLangLabel = (lang: Language) => {
    switch(lang) {
      case 'zh': return '中文 (Chinese)';
      case 'en': return 'English';
      case 'jp': return '日本語 (Japanese)';
    }
  };

  const getDisplayData = (lang: Language, res: RecognitionResult) => {
    switch(lang) {
      case 'zh': return { word: res.chinese.word, sub: res.chinese.pinyin, meaning: res.chinese.meaning, label: 'Chinese' };
      case 'en': return { word: res.english.word, sub: res.english.pronunciation, meaning: res.english.meaning, label: 'English' };
      case 'jp': return { word: res.japanese.word, sub: res.japanese.reading, meaning: res.japanese.meaning, label: 'Japanese' };
    }
  };

  return (
    <div className="fixed inset-0 bg-black text-white font-sans overflow-hidden">
      {/* Header */}
      <header className="absolute top-0 left-0 right-0 z-20 p-6 flex justify-between items-center bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
            <div className="w-4 h-4 border-2 border-black rounded-full" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Lenz</h1>
        </div>
        
        <button 
          onClick={cycleLanguage}
          className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-full border border-white/20 hover:bg-white/20 transition-colors"
        >
          <Languages size={18} />
          <span className="text-sm font-medium">
            {getLangLabel(targetLang)}
          </span>
        </button>
      </header>

      {/* Main Content */}
      <main className="w-full h-full">
        {!capturedImage ? (
          <CameraView onCapture={handleCapture} isProcessing={isProcessing} />
        ) : (
          <div className="relative w-full h-full">
            <img 
              src={capturedImage} 
              alt="Captured" 
              className="w-full h-full object-cover opacity-60"
            />
            
            <AnimatePresence>
              {result && (
                <motion.div 
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  className="absolute bottom-0 left-0 right-0 bg-white text-black rounded-t-[32px] p-8 pb-12 shadow-2xl overflow-y-auto max-h-[85vh]"
                >
                  <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mb-8 sticky top-0" />
                  
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-1">
                        Recognized Object
                      </p>
                      <h2 className="text-4xl font-bold tracking-tight">{result.objectName}</h2>
                    </div>
                    <button 
                      onClick={reset}
                      className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors"
                    >
                      <X size={24} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-6 mb-8">
                    {/* Primary Language Card (The one selected) */}
                    {(() => {
                      const data = getDisplayData(targetLang, result);
                      return (
                        <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 relative overflow-hidden group">
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-xs font-bold uppercase tracking-widest text-gray-400">
                              {data.label}
                            </span>
                            <button 
                              onClick={() => playPronunciation(data.word, targetLang)}
                              className={`p-2 rounded-full transition-all ${isSpeaking === targetLang ? 'bg-indigo-500 text-white' : 'bg-white text-gray-400 hover:text-black shadow-sm'}`}
                            >
                              {isSpeaking === targetLang ? (
                                <Loader2 size={20} className="animate-spin" />
                              ) : (
                                <Volume2 size={20} />
                              )}
                            </button>
                          </div>
                          <div className="space-y-1">
                            <h3 className="text-4xl font-bold">
                              {data.word}
                            </h3>
                            <p className="text-xl text-gray-500 font-medium">
                              {data.sub}
                            </p>
                          </div>
                          <p className="mt-4 text-gray-600 leading-relaxed text-lg">
                            {data.meaning}
                          </p>
                        </div>
                      );
                    })()}

                    {/* Other Languages (Secondary) */}
                    <div className="grid grid-cols-2 gap-4">
                      {(['zh', 'en', 'jp'] as Language[]).filter(l => l !== targetLang).map(lang => {
                        const data = getDisplayData(lang, result);
                        return (
                          <div key={lang} className="bg-gray-50 p-4 rounded-2xl border border-gray-100 opacity-80">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                                {data.label}
                              </span>
                              <button 
                                onClick={() => playPronunciation(data.word, lang)}
                                className={`p-1.5 rounded-full transition-all ${isSpeaking === lang ? 'bg-indigo-500 text-white' : 'bg-white text-gray-400 hover:text-black shadow-sm'}`}
                              >
                                {isSpeaking === lang ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <Volume2 size={14} />
                                )}
                              </button>
                            </div>
                            <div className="space-y-0.5">
                              <h3 className="text-xl font-bold">
                                {data.word}
                              </h3>
                              <p className="text-xs text-gray-500 truncate">
                                {data.sub}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                    <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
                      <Info size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-indigo-900 mb-1 uppercase tracking-wider">Learning Context</p>
                      <p className="text-indigo-800 leading-relaxed">{result.context}</p>
                    </div>
                  </div>

                  <button 
                    onClick={reset}
                    className="w-full mt-8 bg-black text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-800 transition-all active:scale-[0.98]"
                  >
                    Scan Another Object <ChevronRight size={20} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {isProcessing && !result && !error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                  className="w-16 h-16 border-4 border-white border-t-transparent rounded-full mb-6"
                />
                <p className="text-xl font-medium tracking-wide animate-pulse">Analyzing object...</p>
                <p className="text-sm opacity-60 mt-2">Connecting to AI Vision</p>
              </div>
            )}

            {error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md p-8 text-center">
                <div className="w-16 h-16 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mb-6">
                  <X size={32} />
                </div>
                <h3 className="text-2xl font-bold mb-2">Analysis Failed</h3>
                <p className="text-white/70 mb-8 max-w-xs">{error}</p>
                <button 
                  onClick={reset}
                  className="px-8 py-3 bg-white text-black rounded-full font-bold hover:bg-gray-200 transition-all"
                >
                  Try Again
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer Info */}
      <footer className="absolute bottom-6 left-0 right-0 z-10 pointer-events-none">
        {!capturedImage && (
          <div className="text-center px-6">
            <p className="text-sm font-medium text-white/60 drop-shadow-md">
              Point at an object and tap the shutter to learn
            </p>
          </div>
        )}
      </footer>
    </div>
  );
}
