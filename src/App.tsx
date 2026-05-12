/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  Trash2, 
  Image as ImageIcon, 
  Sparkles, 
  Download, 
  Moon, 
  Sun, 
  AlertCircle,
  Youtube,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { analyzeAndGenerateThumbnail, getThumbnailSuggestions } from './lib/gemini';
import { ThumbnailReference, GenerationState, ThumbnailSuggestion } from './types';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') as 'light' | 'dark' || 'dark';
    }
    return 'dark';
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [competitorImg, setCompetitorImg] = useState<ThumbnailReference | null>(null);
  const [references, setReferences] = useState<ThumbnailReference[]>([]);
  const [genState, setGenState] = useState<GenerationState>({
    isAnalyzing: false,
    isGenerating: false,
    error: null,
    generatedImageUrl: null,
  });
  const [hasKey, setHasKey] = useState(false);
  const [suggestions, setSuggestions] = useState<ThumbnailSuggestion[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [researchTopic, setResearchTopic] = useState('');

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
      }
    };
    checkKey();
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'competitor' | 'reference') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const newRef: ThumbnailReference = {
        id: Math.random().toString(36).substring(7),
        dataUrl,
        type
      };

      if (type === 'competitor') {
        setCompetitorImg(newRef);
      } else {
        if (references.length < 5) {
          setReferences(prev => [...prev, newRef]);
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = ''; // Reset
  };

  const removeReference = (id: string) => {
    setReferences(prev => prev.filter(r => r.id !== id));
  };

  const handleGenerate = async () => {
    if (!hasKey) {
      await window.aistudio.openSelectKey();
      setHasKey(true);
      return;
    }

    if (!competitorImg || !title) {
      setGenState(prev => ({ ...prev, error: 'Please provide at least a title and a competitor thumbnail.' }));
      return;
    }

    setGenState({ isAnalyzing: true, isGenerating: true, error: null, generatedImageUrl: null });

    try {
      const result = await analyzeAndGenerateThumbnail(
        competitorImg.dataUrl,
        references.map(r => r.dataUrl),
        title,
        description
      );
      setGenState({ isAnalyzing: false, isGenerating: false, error: null, generatedImageUrl: result });
    } catch (err: any) {
      console.error(err);
      setGenState({ isAnalyzing: false, isGenerating: false, error: err.message, generatedImageUrl: null });
    }
  };

  const downloadThumbnail = () => {
    if (!genState.generatedImageUrl) return;
    const link = document.createElement('a');
    link.href = genState.generatedImageUrl;
    link.download = `thumbnail-${title.replace(/\s+/g, '-').toLowerCase()}.png`;
    link.click();
  };

  const handleGetSuggestions = async () => {
    if (!researchTopic) return;
    setIsSuggesting(true);
    try {
      const results = await getThumbnailSuggestions(researchTopic);
      setSuggestions(results);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSuggesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] dark:bg-[#0A0A0A] text-[#1A1A1A] dark:text-[#E4E3E0] font-sans transition-colors duration-300">
      {/* Header */}
      <header className="border-b border-[#1A1A1A]/10 dark:border-[#E4E3E0]/10 p-6 flex justify-between items-center bg-white/50 dark:bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-lg">
            <Youtube className="text-white" size={24} />
          </div>
          <h1 className="text-xl font-bold tracking-tight uppercase italic font-serif">ViralThumb</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            title="Toggle Theme"
          >
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          {!hasKey && (
            <button 
              onClick={() => window.aistudio.openSelectKey()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold uppercase tracking-widest rounded-full transition-all"
            >
              Setup API Key
            </button>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 lg:p-12 space-y-12">
        {/* Suggestion Section */}
        <section className="bg-black/5 dark:bg-white/5 rounded-[2.5rem] p-8 lg:p-12 space-y-10 border border-black/5 dark:border-white/5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-4 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-red-600">
                <Sparkles size={14} /> Market Intelligence
              </div>
              <h2 className="text-3xl font-bold tracking-tight">Suggest Clickable Concepts</h2>
              <p className="text-sm opacity-60">AI analyzes current YouTube trends to suggest high-CTR archetypes for your niche.</p>
              <div className="relative mt-6">
                <input 
                  type="text" 
                  placeholder="Enter your video topic (e.g., 'iPhone 16 Review' or 'Cooking pasta')..."
                  value={researchTopic}
                  onChange={(e) => setResearchTopic(e.target.value)}
                  className="w-full bg-white dark:bg-black rounded-2xl py-4 pl-6 pr-40 border border-black/10 dark:border-white/10 focus:ring-2 focus:ring-red-600 outline-none transition-all"
                />
                <button 
                  onClick={handleGetSuggestions}
                  disabled={isSuggesting || !researchTopic}
                  className="absolute right-2 top-2 bottom-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-6 rounded-xl font-bold text-sm transition-all"
                >
                  {isSuggesting ? 'Analyzing...' : 'Get Insights'}
                </button>
              </div>
            </div>
            
            {suggestions.length > 0 && (
              <button 
                onClick={() => setSuggestions([])}
                className="text-xs uppercase tracking-widest opacity-40 hover:opacity-100 transition-opacity"
              >
                Clear Insights
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {suggestions.map((suggestion, idx) => (
                <motion.div 
                  key={suggestion.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="bg-white dark:bg-black rounded-3xl overflow-hidden border border-black/10 dark:border-white/10 flex flex-col group"
                >
                  <div className="aspect-video bg-black/5 dark:bg-white/5 overflow-hidden relative">
                    {suggestion.exampleImageUrl ? (
                      <img src={suggestion.exampleImageUrl} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-20">
                        <Sparkles size={32} />
                      </div>
                    )}
                    <div className="absolute top-4 left-4 bg-red-600 text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                      Archetype {idx + 1}
                    </div>
                  </div>
                  <div className="p-6 space-y-3 flex-1 flex flex-col">
                    <h3 className="font-bold text-lg leading-tight">{suggestion.concept}</h3>
                    <p className="text-xs opacity-60 leading-relaxed grow">{suggestion.description}</p>
                    <div className="pt-3 border-t border-black/5 dark:border-white/5">
                      <p className="text-[10px] uppercase font-bold tracking-widest text-red-600 mb-1">Visual Hook</p>
                      <p className="text-xs italic">"{suggestion.visualHook}"</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {!isSuggesting && suggestions.length === 0 && (
              <div className="md:col-span-3 border border-dashed border-black/10 dark:border-white/10 rounded-3xl py-12 flex flex-col items-center justify-center gap-4 opacity-30 text-center">
                <Youtube size={48} />
                <div>
                  <p className="font-bold">No topic researched yet</p>
                  <p className="text-xs">Enter a topic above to see what thumbnails are working right now.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-12">
        {/* Left Column: Inputs */}
        <div className="lg:col-span-12 xl:col-span-7 space-y-10">
          <section className="space-y-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] opacity-50">
              <Plus size={14} /> 01. Context & Title
            </div>
            <div className="space-y-4">
              <input 
                type="text" 
                placeholder="Target Video Title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-transparent border-b-2 border-[#1A1A1A] dark:border-[#E4E3E0] py-4 text-3xl font-light focus:outline-none focus:border-red-600 transition-colors"
              />
              <textarea 
                placeholder="Describe your video or target audience strategy..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-black/5 dark:bg-white/5 rounded-2xl p-6 min-h-[120px] focus:outline-none focus:ring-1 focus:ring-red-600 transition-all text-sm leading-relaxed"
              />
            </div>
          </section>

          <section className="space-y-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] opacity-50">
              <Plus size={14} /> 02. Reference Strategy
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Primary Competitor */}
              <div className="space-y-4">
                <label className="text-sm font-semibold italic font-serif">Competitor Master</label>
                <div className="relative aspect-video rounded-3xl overflow-hidden border-2 border-dashed border-[#1A1A1A]/30 dark:border-[#E4E3E0]/30 group hover:border-red-600/50 transition-colors">
                  {competitorImg ? (
                    <>
                      <img src={competitorImg.dataUrl} className="w-full h-full object-cover" alt="Competitor" />
                      <button 
                        onClick={() => setCompetitorImg(null)}
                        className="absolute top-4 right-4 p-2 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={18} />
                      </button>
                    </>
                  ) : (
                    <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer p-8 text-center gap-4">
                      <div className="p-4 bg-red-600/10 rounded-2xl">
                        <Upload className="text-red-600" size={32} />
                      </div>
                      <div>
                        <p className="font-bold text-sm">Upload Main Competitor</p>
                        <p className="text-xs opacity-50 mt-1">The one you want to beat</p>
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'competitor')} />
                    </label>
                  )}
                </div>
              </div>

              {/* Additional References */}
              <div className="space-y-4">
                <label className="text-sm font-semibold italic font-serif">Style Influences ({references.length}/5)</label>
                <div className="grid grid-cols-3 gap-2">
                  <AnimatePresence mode="popLayout">
                    {references.map(ref => (
                      <motion.div 
                        key={ref.id}
                        layout
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="relative aspect-video rounded-xl overflow-hidden border border-black/10 dark:border-white/10 group"
                      >
                        <img src={ref.dataUrl} className="w-full h-full object-cover" />
                        <button 
                          onClick={() => removeReference(ref.id)}
                          className="absolute inset-0 bg-red-600/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 size={14} />
                        </button>
                      </motion.div>
                    ))}
                    {references.length < 5 && (
                      <motion.label 
                        layout
                        className="aspect-video rounded-xl border border-dashed border-black/20 dark:border-white/20 flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                      >
                        <Plus size={20} className="opacity-30" />
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, 'reference')} />
                      </motion.label>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </section>

          <div className="pt-6">
            <button 
              onClick={handleGenerate}
              disabled={genState.isGenerating || !competitorImg || !title}
              className="w-full h-20 bg-[#1A1A1A] dark:bg-[#E4E3E0] text-white dark:text-black rounded-3xl font-bold text-xl uppercase tracking-widest flex items-center justify-center gap-4 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:hover:scale-100"
            >
              {genState.isGenerating ? (
                <>
                  <div className="w-6 h-6 border-4 border-current border-t-transparent rounded-full animate-spin" />
                  Strategizing...
                </>
              ) : (
                <>
                  <Sparkles size={24} />
                  Generate Viral Thumbnail
                </>
              )}
            </button>
            {genState.error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="mt-4 p-4 bg-red-600/10 border border-red-600/20 rounded-2xl flex items-center gap-3 text-red-600 text-sm"
              >
                <AlertCircle size={18} />
                {genState.error}
              </motion.div>
            )}
          </div>
        </div>

        {/* Right Column: Results */}
        <div className="lg:col-span-12 xl:col-span-5 relative">
          <div className="sticky top-32 space-y-8">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] opacity-50">
              <ImageIcon size={14} /> 03. Preview
            </div>

            <div className="relative aspect-video rounded-[2rem] overflow-hidden bg-white dark:bg-black border-4 border-black dark:border-white shadow-2xl group">
              <AnimatePresence mode="wait">
                {genState.generatedImageUrl ? (
                  <motion.div 
                    key="generated"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="w-full h-full relative"
                  >
                    <img src={genState.generatedImageUrl} className="w-full h-full object-cover" alt="Generated" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-8">
                      <button 
                        onClick={downloadThumbnail}
                        className="flex items-center gap-2 bg-white text-black px-6 py-3 rounded-full font-bold text-sm tracking-tight hover:scale-105 transition-transform"
                      >
                        <Download size={18} />
                        Download Final Asset
                      </button>
                    </div>
                  </motion.div>
                ) : genState.isGenerating ? (
                  <motion.div 
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full h-full flex flex-col items-center justify-center p-12 text-center gap-6"
                  >
                    <div className="relative">
                      <div className="w-20 h-20 border-4 border-red-600/20 border-t-red-600 rounded-full animate-spin" />
                      <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-red-600" size={32} />
                    </div>
                    <div className="space-y-2">
                       <p className="text-xl font-bold font-serif italic">Analyzing Visual DNA</p>
                       <p className="text-xs opacity-50 max-w-[200px] mx-auto">Compiling high-CPM patterns and adjusting chromatic intensity...</p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="w-full h-full flex flex-col items-center justify-center p-12 text-center opacity-20"
                  >
                    <ImageIcon size={64} className="mb-4" />
                    <p className="font-bold">Awaiting Input</p>
                    <p className="text-xs">Your optimized thumbnail will appear here.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Strategy Sidebar (Optional details generated by AI) */}
            <div className="bg-black/5 dark:bg-white/5 rounded-[2rem] p-8 space-y-6">
              <h3 className="text-sm font-bold uppercase tracking-widest text-red-600">The Viral Logic</h3>
              <ul className="space-y-4 text-sm leading-relaxed opacity-80">
                <li className="flex gap-3">
                  <div className="mt-1 w-1 h-1 rounded-full bg-current shrink-0" />
                  <p>AI automatically calibrates saturation to pop on mobile OLED screens.</p>
                </li>
                <li className="flex gap-3">
                  <div className="mt-1 w-1 h-1 rounded-full bg-current shrink-0" />
                  <p>Compositional focal points are aligned with standard YouTube heatmaps.</p>
                </li>
                <li className="flex gap-3">
                  <div className="mt-1 w-1 h-1 rounded-full bg-current shrink-0" />
                  <p>Color contrast ensures legibility against both dark and light mode UI.</p>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>

      <footer className="max-w-7xl mx-auto p-12 border-t border-black/10 dark:border-white/10 flex flex-col md:flex-row justify-between gap-6 items-center opacity-50 text-[10px] uppercase tracking-widest">
        <p>© 2026 ViralThumb // Powered by Gemini 3.1 Pro</p>
        <div className="flex gap-8">
           <a href="#" className="hover:text-red-600 transition-colors">Privacy</a>
           <a href="#" className="hover:text-red-600 transition-colors">Terms of Growth</a>
           <a href="#" className="hover:text-red-600 transition-colors">Documentation</a>
        </div>
      </footer>
    </div>
  );
}
