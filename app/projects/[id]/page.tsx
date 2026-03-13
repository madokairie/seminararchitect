'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Sparkles, Loader2, ChevronDown, ChevronUp, Clock, Copy, Check,
  Download, Pencil, Send, FileText, Play, RotateCcw, Layers, BarChart3, Activity, Plus, Trash2, Palette, Mail, MessageCircle, Hand, HelpCircle, Coffee, Vote, BookOpen,
} from 'lucide-react';
import {
  SeminarProject, SeminarSection, SeminarSlide, SeminarResult,
  SEMINAR_TYPE_META, BLOCK_META, BlockType,
} from '@/app/lib/types';
import { getProject, updateProject, getPastResults } from '@/app/lib/store';
import { estimateSectionMinutes, formatEstimate } from '@/app/lib/time-estimate';

type ViewMode = 'structure' | 'script' | 'export' | 'emotion' | 'result' | 'followup';

interface EngagementMarker {
  afterSlideId: string;
  actionType: 'chat' | 'raise_hand' | 'question' | 'break' | 'poll' | 'reflection';
  label: string;
  script: string;
  reason: string;
}

interface FollowupResult {
  subject?: string;
  body: string;
}

interface EmotionScore {
  slideIndex: number;
  score: number;
  reason: string;
}

interface EmotionSuggestion {
  slideIndex: number;
  suggestion: string;
}

interface EmotionResult {
  scores: EmotionScore[];
  overallAssessment: string;
  suggestions: EmotionSuggestion[];
}

interface VariationState {
  sectionId: string;
  patterns: {
    type: 'standard' | 'emotional' | 'data_driven';
    label: string;
    slides: SeminarSlide[];
  }[];
  selectedTab: number;
}

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [project, setProject] = useState<SeminarProject | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('structure');
  const [generatingSection, setGeneratingSection] = useState<string | null>(null);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingPart1, setGeneratingPart1] = useState(false);
  const [generatingPart2, setGeneratingPart2] = useState(false);
  const [exportPart1, setExportPart1] = useState<string | null>(null);
  const [exportPart2, setExportPart2] = useState<string | null>(null);
  const [expandedExportPart1, setExpandedExportPart1] = useState(true);
  const [expandedExportPart2, setExpandedExportPart2] = useState(true);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [editingSlide, setEditingSlide] = useState<{ sectionId: string; slideIndex: number } | null>(null);
  const [editInstruction, setEditInstruction] = useState('');
  const [refiningSlide, setRefiningSlide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [emotionResult, setEmotionResult] = useState<EmotionResult | null>(null);
  const [analyzingEmotion, setAnalyzingEmotion] = useState(false);
  const [dragState, setDragState] = useState<{ sectionId: string; fromIndex: number } | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [variationState, setVariationState] = useState<VariationState | null>(null);
  const [generatingVariations, setGeneratingVariations] = useState<string | null>(null);
  const [engagementMarkers, setEngagementMarkers] = useState<EngagementMarker[]>([]);
  const [generatingEngagement, setGeneratingEngagement] = useState(false);
  const [showEngagement, setShowEngagement] = useState(true);
  const [followupResults, setFollowupResults] = useState<Record<string, FollowupResult>>({});
  const [generatingFollowup, setGeneratingFollowup] = useState<string | null>(null);
  const [followupChannel, setFollowupChannel] = useState<'email' | 'line'>('line');

  useEffect(() => {
    const p = getProject(id);
    if (!p) { router.push('/'); return; }
    setProject(p);
    if (p.sections.length > 0) setExpandedSection(p.sections[0].id);
  }, [id, router]);

  if (!project) return null;

  const meta = SEMINAR_TYPE_META[project.config.seminarType];
  const totalMinutes = project.sections.reduce((sum, s) => sum + s.duration, 0);
  const totalSlides = project.sections.reduce((sum, s) => sum + s.slides.length, 0);
  const generatedCount = project.sections.filter(s => s.generated).length;
  const estimatedTotal = project.sections.reduce(
    (sum, s) => sum + (s.generated ? estimateSectionMinutes(s.slides) : 0), 0
  );
  const totalEstFmt = formatEstimate(estimatedTotal, totalMinutes);

  // Check if section uses new blockType or legacy sectionType
  const getBlockMeta = (section: SeminarSection) => {
    const bt = section.blockType;
    if (bt && BLOCK_META[bt]) return BLOCK_META[bt];
    // Fallback for any edge case
    return { label: 'セクション', icon: '📄', description: '', part: 1 as const, slideRange: '' };
  };

  // Determine expected slide count from slideRange string like "約15枚" or "約30〜45枚"
  const getExpectedSlides = (slideRange: string): number => {
    const match = slideRange.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 8;
  };

  // Fetch one chunk of slides from the API (streaming response) with retry
  const fetchSlides = async (body: Record<string, unknown>, signal: AbortSignal, retries = 2): Promise<Record<string, string>[]> => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch('/api/generate-structure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        });
        if (!res.ok) {
          const err = await res.text().catch(() => '生成に失敗しました');
          throw new Error(err);
        }
        const text = await res.text();
        const jsonStr = text.replace(/^ +/, '').trim();
        if (!jsonStr) throw new Error('空のレスポンス');
        const parsed = JSON.parse(jsonStr);
        if (parsed.error) throw new Error(parsed.error);
        if (!parsed.slides || !Array.isArray(parsed.slides)) throw new Error('スライドデータが不正');
        return parsed.slides;
      } catch (err) {
        if (signal.aborted) throw err;
        if (attempt < retries) {
          console.warn(`Chunk fetch attempt ${attempt + 1} failed, retrying...`, err);
          await new Promise(r => setTimeout(r, 2000)); // Wait 2s before retry
          continue;
        }
        throw err;
      }
    }
    throw new Error('生成に失敗しました');
  };

  const handleGenerateSection = async (sectionId: string) => {
    const section = project.sections.find(s => s.id === sectionId);
    if (!section || generatingSection) return;

    setGeneratingSection(sectionId);
    setExpandedSection(sectionId);

    try {
      const blockMeta = getBlockMeta(section);
      const previousBlocks = project.sections
        .filter(s => s.generated && s.id !== sectionId && s.slides.length > 0)
        .map(s => {
          const bm = getBlockMeta(s);
          return {
            blockType: s.blockType,
            blockLabel: bm.label,
            slideSummaries: s.slides.map(sl => ({
              title: sl.title,
              mainMessage: sl.content.slice(0, 100),
            })),
          };
        });
      const pastResults = getPastResults();
      const expectedSlides = getExpectedSlides(blockMeta.slideRange);
      const CHUNK_SIZE = 20; // Most blocks (≤15 slides) don't need splitting; only BLOCK 3 (30-45) does
      const needsSplit = expectedSlides > CHUNK_SIZE;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 600000);

      const baseBody = {
        config: project.config,
        blockType: section.blockType,
        blockLabel: blockMeta.label,
        duration: section.duration,
        previousBlocks,
        pastResults,
      };

      let allRawSlides: Record<string, string>[] = [];

      if (needsSplit) {
        const chunks: { start: number; end: number }[] = [];
        for (let i = 1; i <= expectedSlides; i += CHUNK_SIZE) {
          chunks.push({ start: i, end: Math.min(i + CHUNK_SIZE - 1, expectedSlides) });
        }

        for (let ci = 0; ci < chunks.length; ci++) {
          const chunk = chunks[ci];
          if (ci > 0) await new Promise(r => setTimeout(r, 3000));

          const slides = await fetchSlides({
            ...baseBody,
            slideRangeStart: chunk.start,
            slideRangeEnd: chunk.end,
            totalExpectedSlides: expectedSlides,
          }, controller.signal);
          allRawSlides = [...allRawSlides, ...slides];

          // Save partial progress after each chunk
          const partialSlides: SeminarSlide[] = allRawSlides.map((s, i) => ({
            id: crypto.randomUUID(),
            blockType: section.blockType,
            slideNumber: i + 1,
            title: s.title || '', purpose: s.purpose || '', content: s.content || '',
            talkScript: s.talkScript || '', visualDirection: s.visualDirection || '',
            customizationHints: s.customizationHints || '', designTone: s.designTone || '',
            notes: s.notes || '',
          }));
          const latestProj = getProject(id);
          if (latestProj) {
            const partialSections = latestProj.sections.map(s =>
              s.id === sectionId ? { ...s, slides: partialSlides, generated: true } : s
            );
            const partialUpdate = updateProject(id, { sections: partialSections });
            if (partialUpdate) setProject(partialUpdate);
          }
        }
      } else {
        allRawSlides = await fetchSlides(baseBody, controller.signal);
      }

      clearTimeout(timeoutId);

      const newSlides: SeminarSlide[] = allRawSlides.map((s, i) => ({
        id: crypto.randomUUID(),
        blockType: section.blockType,
        slideNumber: i + 1,
        title: s.title || '', purpose: s.purpose || '', content: s.content || '',
        talkScript: s.talkScript || '', visualDirection: s.visualDirection || '',
        customizationHints: s.customizationHints || '', designTone: s.designTone || '',
        notes: s.notes || '',
      }));

      const updatedSections = project.sections.map(s =>
        s.id === sectionId ? { ...s, slides: newSlides, generated: true } : s
      );
      const updated = updateProject(id, { sections: updatedSections });
      if (updated) setProject(updated);
    } catch (err) {
      alert(err instanceof Error ? err.message : '生成に失敗しました');
    } finally {
      setGeneratingSection(null);
    }
  };

  const handleGenerateAll = async () => {
    if (generatingAll) return;
    setGeneratingAll(true);

    const ungeneratedSections = project.sections.filter(s => !s.generated);
    for (const section of ungeneratedSections) {
      setGeneratingSection(section.id);
      setExpandedSection(section.id);
      try {
        const blockMeta = getBlockMeta(section);
        // Get latest project state so previousBlocks includes all prior generated blocks
        const latestProject = getProject(id);
        const previousBlocks = (latestProject?.sections || [])
          .filter(s => s.generated && s.id !== section.id && s.slides.length > 0)
          .map(s => {
            const bm = getBlockMeta(s);
            return {
              blockType: s.blockType,
              blockLabel: bm.label,
              slideSummaries: s.slides.map(sl => ({
                title: sl.title,
                mainMessage: sl.content.slice(0, 100),
              })),
            };
          });
        const pastResults = getPastResults();
        const expectedSlides = getExpectedSlides(blockMeta.slideRange);
        const CHUNK_SIZE = 20;
        const needsSplit = expectedSlides > CHUNK_SIZE;
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 600000);

        const baseBody = {
          config: project.config,
          blockType: section.blockType,
          blockLabel: blockMeta.label,
          duration: section.duration,
          previousBlocks,
          pastResults,
        };

        let allRawSlides: Record<string, string>[] = [];

        if (needsSplit) {
          const chunks: { start: number; end: number }[] = [];
          for (let i = 1; i <= expectedSlides; i += CHUNK_SIZE) {
            chunks.push({ start: i, end: Math.min(i + CHUNK_SIZE - 1, expectedSlides) });
          }
          for (const chunk of chunks) {
            try {
              const slides = await fetchSlides({
                ...baseBody,
                slideRangeStart: chunk.start,
                slideRangeEnd: chunk.end,
                totalExpectedSlides: expectedSlides,
              }, ctrl.signal);
              allRawSlides = [...allRawSlides, ...slides];
            } catch {
              if (allRawSlides.length > 0) break; // Keep partial results
              throw new Error('生成に失敗');
            }
          }
        } else {
          allRawSlides = await fetchSlides(baseBody, ctrl.signal);
        }

        clearTimeout(tid);

        const newSlides: SeminarSlide[] = allRawSlides.map((s, i) => ({
          id: crypto.randomUUID(),
          blockType: section.blockType,
          slideNumber: i + 1,
          title: s.title || '', purpose: s.purpose || '', content: s.content || '',
          talkScript: s.talkScript || '', visualDirection: s.visualDirection || '',
          customizationHints: s.customizationHints || '', designTone: s.designTone || '',
          notes: s.notes || '',
        }));

        const current = getProject(id);
        if (current) {
          const updatedSections = current.sections.map(s =>
            s.id === section.id ? { ...s, slides: newSlides, generated: true } : s
          );
          const updated = updateProject(id, { sections: updatedSections });
          if (updated) setProject(updated);
        }
      } catch {
        // Continue to next section
      }
    }

    setGeneratingSection(null);
    setGeneratingAll(false);
  };

  // Insert a new slide at a specific position (insertAt = index to insert before)
  const handleAddSlide = (sectionId: string, insertAt?: number) => {
    const section = project.sections.find(s => s.id === sectionId);
    if (!section) return;
    const newSlide: SeminarSlide = {
      id: crypto.randomUUID(),
      blockType: section.blockType,
      slideNumber: 0, // will be recalculated
      title: '新しいスライド',
      purpose: '',
      content: '',
      talkScript: '',
      visualDirection: '',
      customizationHints: '',
      designTone: '',
      notes: '',
    };
    const pos = insertAt ?? section.slides.length;
    const newSlides = [...section.slides.slice(0, pos), newSlide, ...section.slides.slice(pos)]
      .map((s, i) => ({ ...s, slideNumber: i + 1 }));
    const updatedSections = project.sections.map(s =>
      s.id === sectionId ? { ...s, slides: newSlides } : s
    );
    const updated = updateProject(id, { sections: updatedSections });
    if (updated) setProject(updated);
    setEditingSlide({ sectionId, slideIndex: pos });
    setEditInstruction('');
  };

  const handleDeleteSlide = (sectionId: string, slideIndex: number) => {
    const section = project.sections.find(s => s.id === sectionId);
    if (!section) return;
    if (!confirm(`スライド${slideIndex + 1}を削除しますか？`)) return;
    const newSlides = section.slides.filter((_, i) => i !== slideIndex)
      .map((s, i) => ({ ...s, slideNumber: i + 1 }));
    const updatedSections = project.sections.map(s =>
      s.id === sectionId ? { ...s, slides: newSlides } : s
    );
    const updated = updateProject(id, { sections: updatedSections });
    if (updated) setProject(updated);
    if (editingSlide?.sectionId === sectionId) { setEditingSlide(null); setEditInstruction(''); }
  };

  // Drag & drop slide reordering
  const handleDragStart = (sectionId: string, fromIndex: number) => {
    setDragState({ sectionId, fromIndex });
  };

  const handleDragOver = (e: React.DragEvent, toIndex: number) => {
    e.preventDefault();
    setDragOverIndex(toIndex);
  };

  const handleDrop = (sectionId: string, toIndex: number) => {
    if (!dragState || dragState.sectionId !== sectionId) { setDragState(null); setDragOverIndex(null); return; }
    const section = project.sections.find(s => s.id === sectionId);
    if (!section) { setDragState(null); setDragOverIndex(null); return; }

    const from = dragState.fromIndex;
    if (from === toIndex) { setDragState(null); setDragOverIndex(null); return; }

    const slides = [...section.slides];
    const [moved] = slides.splice(from, 1);
    slides.splice(toIndex > from ? toIndex - 1 : toIndex, 0, moved);
    const reordered = slides.map((s, i) => ({ ...s, slideNumber: i + 1 }));

    const updatedSections = project.sections.map(s =>
      s.id === sectionId ? { ...s, slides: reordered } : s
    );
    const updated = updateProject(id, { sections: updatedSections });
    if (updated) setProject(updated);
    setDragState(null);
    setDragOverIndex(null);
  };

  const handleRefineSlide = async () => {
    if (!editingSlide || !editInstruction.trim() || refiningSlide) return;

    const section = project.sections.find(s => s.id === editingSlide.sectionId);
    if (!section) return;
    const slide = section.slides[editingSlide.slideIndex];
    if (!slide) return;

    setRefiningSlide(true);
    try {
      const blockMeta = getBlockMeta(section);
      const res = await fetch('/api/refine-slide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slide: {
            title: slide.title,
            purpose: slide.purpose,
            content: slide.content,
            talkScript: slide.talkScript,
            visualDirection: slide.visualDirection,
            customizationHints: slide.customizationHints,
            designTone: slide.designTone,
            notes: slide.notes,
          },
          instruction: editInstruction.trim(),
          sectionLabel: blockMeta.label,
          config: project.config,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '修正に失敗しました' }));
        throw new Error(err.error);
      }

      const { slide: updatedSlide } = await res.json();
      const updatedSections = project.sections.map(s => {
        if (s.id !== editingSlide.sectionId) return s;
        const newSlides = [...s.slides];
        newSlides[editingSlide.slideIndex] = {
          ...newSlides[editingSlide.slideIndex],
          title: updatedSlide.title,
          purpose: updatedSlide.purpose || '',
          content: updatedSlide.content,
          talkScript: updatedSlide.talkScript,
          visualDirection: updatedSlide.visualDirection,
          customizationHints: updatedSlide.customizationHints || '',
          designTone: updatedSlide.designTone || '',
          notes: updatedSlide.notes,
        };
        return { ...s, slides: newSlides };
      });

      const updated = updateProject(id, { sections: updatedSections });
      if (updated) setProject(updated);
      setEditingSlide(null);
      setEditInstruction('');
    } catch (err) {
      alert(err instanceof Error ? err.message : '修正に失敗しました');
    } finally {
      setRefiningSlide(false);
    }
  };

  const handleGenerateExportPart = async (part: 1 | 2) => {
    if (part === 1 && generatingPart1) return;
    if (part === 2 && generatingPart2) return;

    if (part === 1) setGeneratingPart1(true);
    else setGeneratingPart2(true);

    try {
      const sectionsData = project.sections
        .filter(s => s.generated && s.slides.length > 0 && getBlockMeta(s).part === part)
        .map(s => {
          const bm = getBlockMeta(s);
          return {
            blockType: s.blockType,
            label: bm.label,
            duration: s.duration,
            slides: s.slides.map(sl => ({
              title: sl.title,
              purpose: sl.purpose,
              content: sl.content,
              talkScript: sl.talkScript,
              visualDirection: sl.visualDirection,
              designTone: sl.designTone,
              notes: sl.notes,
            })),
          };
        });

      const brandDesign = {
        brandPrimaryColor: project.config.brandPrimaryColor || '',
        brandSecondaryColor: project.config.brandSecondaryColor || '',
        brandAccentColor: project.config.brandAccentColor || '',
        brandFontStyle: project.config.brandFontStyle || '',
        brandDesignNotes: project.config.brandDesignNotes || '',
      };

      const res = await fetch('/api/generate-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: project.config,
          sections: sectionsData,
          part,
          brandDesign,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '生成に失敗しました' }));
        throw new Error(err.error);
      }

      const { exportText } = await res.json();
      if (part === 1) setExportPart1(exportText);
      else setExportPart2(exportText);
    } catch (err) {
      alert(err instanceof Error ? err.message : '生成に失敗しました');
    } finally {
      if (part === 1) setGeneratingPart1(false);
      else setGeneratingPart2(false);
    }
  };

  // Split export text into BLOCK sections for per-block copy
  const parseExportBlocks = (text: string): { header: string; content: string }[] => {
    const blocks: { header: string; content: string }[] = [];
    // Split by "## BLOCK" pattern
    const parts = text.split(/(?=## BLOCK \d+)/);
    for (const p of parts) {
      const trimmed = p.trim();
      if (!trimmed) continue;
      const match = trimmed.match(/^(## BLOCK \d+[：:].*)$/m);
      if (match) {
        blocks.push({ header: match[1], content: trimmed });
      } else {
        // Preamble (design direction etc.) - treat as intro block
        blocks.push({ header: 'デザイン方針', content: trimmed });
      }
    }
    return blocks;
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (text: string, filename: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleAnalyzeEmotion = async () => {
    if (analyzingEmotion) return;
    setAnalyzingEmotion(true);
    try {
      const allSlides = project.sections
        .filter(s => s.generated && s.slides.length > 0)
        .flatMap(s => s.slides.map(sl => ({
          title: sl.title,
          content: sl.content,
          talkScript: sl.talkScript,
          blockType: sl.blockType,
        })));

      if (allSlides.length === 0) {
        alert('分析するスライドがありません。先にBLOCKを生成してください。');
        return;
      }

      const res = await fetch('/api/analyze-emotion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slides: allSlides }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '分析に失敗しました' }));
        throw new Error(err.error);
      }

      const result = await res.json();
      setEmotionResult(result);
    } catch (err) {
      alert(err instanceof Error ? err.message : '感情分析に失敗しました');
    } finally {
      setAnalyzingEmotion(false);
    }
  };

  const handleGenerateVariations = async (sectionId: string) => {
    const section = project.sections.find(s => s.id === sectionId);
    if (!section || generatingVariations) return;

    setGeneratingVariations(sectionId);

    const blockMeta = getBlockMeta(section);
    const previousBlocks = project.sections
      .filter(s => s.generated && s.id !== sectionId && s.slides.length > 0)
      .map(s => {
        const bm = getBlockMeta(s);
        return {
          blockType: s.blockType,
          blockLabel: bm.label,
          slideSummaries: s.slides.map(sl => ({
            title: sl.title,
            mainMessage: sl.content.slice(0, 100),
          })),
        };
      });
    const pastResults = getPastResults();

    const variationTypes: { type: 'standard' | 'emotional' | 'data_driven'; label: string }[] = [
      { type: 'standard', label: 'パターンA: 王道構成' },
      { type: 'emotional', label: 'パターンB: 感情重視' },
      { type: 'data_driven', label: 'パターンC: データ重視' },
    ];

    try {
      const results = await Promise.all(
        variationTypes.map(async (v) => {
          const res = await fetch('/api/generate-structure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              config: project.config,
              blockType: section.blockType,
              blockLabel: blockMeta.label,
              duration: section.duration,
              previousBlocks,
              pastResults,
              variationType: v.type,
            }),
          });

          if (!res.ok) throw new Error(`${v.label}の生成に失敗しました`);
          const vText = await res.text();
          const vJson = JSON.parse(vText.replace(/^ +/, '').trim());
          if (vJson.error) throw new Error(vJson.error);
          const { slides } = vJson;
          const newSlides: SeminarSlide[] = slides.map((s: Record<string, string>, i: number) => ({
            id: crypto.randomUUID(),
            blockType: section.blockType,
            slideNumber: i + 1,
            title: s.title || '',
            purpose: s.purpose || '',
            content: s.content || '',
            talkScript: s.talkScript || '',
            visualDirection: s.visualDirection || '',
            customizationHints: s.customizationHints || '',
            designTone: s.designTone || '',
            notes: s.notes || '',
          }));

          return {
            type: v.type,
            label: v.label,
            slides: newSlides,
          };
        })
      );

      setVariationState({
        sectionId,
        patterns: results,
        selectedTab: 0,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'バリエーション生成に失敗しました');
    } finally {
      setGeneratingVariations(null);
    }
  };

  const handleAdoptVariation = (patternIndex: number) => {
    if (!variationState) return;
    const pattern = variationState.patterns[patternIndex];
    if (!pattern) return;

    const updatedSections = project.sections.map(s =>
      s.id === variationState.sectionId ? { ...s, slides: pattern.slides, generated: true } : s
    );
    const updated = updateProject(id, { sections: updatedSections });
    if (updated) setProject(updated);
    setVariationState(null);
    setExpandedSection(variationState.sectionId);
  };

  // Find which section a global slide index belongs to
  const findSectionForSlideIndex = (globalSlideIndex: number): { sectionId: string; localIndex: number } | null => {
    let count = 0;
    for (const section of project.sections) {
      if (!section.generated) continue;
      for (let i = 0; i < section.slides.length; i++) {
        if (count === globalSlideIndex) {
          return { sectionId: section.id, localIndex: i };
        }
        count++;
      }
    }
    return null;
  };

  const updateSectionDuration = (sectionId: string, duration: number) => {
    const updatedSections = project.sections.map(s =>
      s.id === sectionId ? { ...s, duration: Math.max(1, duration) } : s
    );
    const updated = updateProject(id, { sections: updatedSections });
    if (updated) setProject(updated);
  };

  const moveSection = (sectionId: string, direction: -1 | 1) => {
    const sections = [...project.sections];
    const idx = sections.findIndex(s => s.id === sectionId);
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= sections.length) return;
    [sections[idx], sections[newIdx]] = [sections[newIdx], sections[idx]];
    const updated = updateProject(id, { sections });
    if (updated) setProject(updated);
  };

  // Build full script text
  const buildFullScript = () => {
    let text = `# ${project.config.seminarTitle || project.name} — 登壇用台本\n`;
    text += `${meta.label}（${totalMinutes}分）/ 全${totalSlides}枚\n`;
    text += `※この台本はセミナー登壇者用です。スライドを見ながら読み進めてください。\n\n`;

    let slideNum = 1;
    let currentPart = 0;
    for (const section of project.sections) {
      const bm = getBlockMeta(section);

      // Part header
      if (bm.part !== currentPart) {
        currentPart = bm.part;
        text += `\n${'═'.repeat(60)}\n`;
        text += currentPart === 1
          ? `第1部：価値提供・信頼構築パート\n`
          : `第2部：セールスパート\n`;
        text += `${'═'.repeat(60)}\n`;
      }

      text += `\n${'─'.repeat(50)}\n`;
      text += `## ${bm.icon} ${bm.label}（${section.duration}分）\n`;
      text += `${'─'.repeat(50)}\n\n`;

      for (const slide of section.slides) {
        text += `▶ スライド${slideNum}: ${slide.title}\n`;
        if (slide.purpose) text += `  狙い: ${slide.purpose}\n`;
        text += `\n`;
        text += `【話す内容】\n${slide.talkScript}\n\n`;
        if (slide.notes) text += `💡 ${slide.notes}\n\n`;
        text += `---\n\n`;
        slideNum++;
      }
    }
    return text;
  };

  // Determine which part a section belongs to
  const getPartLabel = (section: SeminarSection, prevSection?: SeminarSection) => {
    const bm = getBlockMeta(section);
    const prevBm = prevSection ? getBlockMeta(prevSection) : null;
    if (!prevBm || prevBm.part !== bm.part) {
      return bm.part === 1 ? '第1部：価値提供・信頼構築' : '第2部：セールス';
    }
    return null;
  };

  const handleGenerateEngagement = async () => {
    if (generatingEngagement) return;
    setGeneratingEngagement(true);
    try {
      const allSlides = project.sections
        .filter(s => s.generated && s.slides.length > 0)
        .flatMap(s => {
          const bm = getBlockMeta(s);
          return s.slides.map(sl => ({
            id: sl.id,
            title: sl.title,
            content: sl.content.slice(0, 100),
            talkScript: sl.talkScript.slice(0, 150),
            blockType: s.blockType,
            sectionLabel: bm.label,
          }));
        });
      const res = await fetch('/api/generate-engagement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slides: allSlides, totalMinutes }),
      });
      if (!res.ok) throw new Error('生成に失敗しました');
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setEngagementMarkers(data.markers || []);
    } catch (err) {
      alert(err instanceof Error ? err.message : '生成に失敗しました');
    } finally {
      setGeneratingEngagement(false);
    }
  };

  const handleGenerateFollowup = async (templateType: string) => {
    if (generatingFollowup) return;
    setGeneratingFollowup(templateType);
    try {
      const res = await fetch('/api/generate-followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: project.config, templateType, channel: followupChannel }),
      });
      if (!res.ok) throw new Error('生成に失敗しました');
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setFollowupResults(prev => ({ ...prev, [`${templateType}_${followupChannel}`]: data }));
    } catch (err) {
      alert(err instanceof Error ? err.message : '生成に失敗しました');
    } finally {
      setGeneratingFollowup(null);
    }
  };

  const ENGAGEMENT_ICONS: Record<string, { icon: typeof MessageCircle; color: string; bg: string }> = {
    chat: { icon: MessageCircle, color: '#2B5F8A', bg: '#E8F1F8' },
    raise_hand: { icon: Hand, color: '#B8975A', bg: '#FDF6ED' },
    question: { icon: HelpCircle, color: '#7B9E87', bg: '#EDF5EF' },
    break: { icon: Coffee, color: '#C47A5A', bg: '#FDF0EB' },
    poll: { icon: Vote, color: '#503B8D', bg: '#F0EDF8' },
    reflection: { icon: BookOpen, color: '#50515D', bg: '#F0F0F2' },
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#1A1A1A]" style={{ fontFamily: "'Georgia', 'Noto Serif JP', serif" }}>
      {/* Header */}
      <div className="border-b border-[#E5E0D8] px-6 py-3 sticky top-0 bg-[#FAFAF8] z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/')} className="text-[#888880] hover:text-[#666660] transition-colors">
              <ArrowLeft size={18} />
            </button>
            <div>
              <div className="text-xs text-[#B8975A] tracking-[2px]">Seminar Architect</div>
              <h1 className="text-base font-medium">{project.name}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View mode toggle */}
            <div className="flex bg-[#F5F3F0] rounded-lg p-0.5 mr-2">
              {[
                { mode: 'structure' as ViewMode, icon: Layers, label: '構成' },
                { mode: 'script' as ViewMode, icon: FileText, label: '台本' },
                { mode: 'export' as ViewMode, icon: Send, label: '出力' },
                { mode: 'emotion' as ViewMode, icon: Activity, label: '感情曲線' },
                { mode: 'followup' as ViewMode, icon: Mail, label: 'フォロー' },
                { mode: 'result' as ViewMode, icon: BarChart3, label: '成果' },
              ].map(({ mode, icon: Icon, label }) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs transition-colors ${
                    viewMode === mode ? 'bg-white text-[#1A1A1A] shadow-sm' : 'text-[#888880] hover:text-[#666660]'
                  }`}
                >
                  <Icon size={12} />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[#888880] mr-2">
              <Clock size={12} />
              {generatedCount > 0 ? (
                <span className={totalEstFmt.color}>想定{totalEstFmt.text}</span>
              ) : null}
              {generatedCount > 0 && <span>/</span>}
              <span>設定{totalMinutes}分</span>
              <span>·</span>
              <span>{totalSlides}枚</span>
              <span>·</span>
              <span className={generatedCount === project.sections.length ? 'text-[#7B9E87]' : ''}>
                {generatedCount}/{project.sections.length}
              </span>
            </div>

            {generatedCount < project.sections.length && (
              <button
                onClick={handleGenerateAll}
                disabled={generatingAll}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#B8975A] text-white rounded text-sm font-medium hover:bg-[#A6854D] transition-colors disabled:opacity-50"
              >
                {generatingAll ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {generatingAll ? '生成中...' : '全BLOCK生成'}
              </button>
            )}

            {generatedCount > 0 && (
              <button
                onClick={() => setViewMode('export')}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-sm text-[#666660] hover:border-[#B8975A] transition-colors"
              >
                <Send size={13} />
                AI用指示書
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {/* Structure view */}
        {viewMode === 'structure' && (
          <div className="space-y-3">
            {project.sections.map((section, sIdx) => {
              const bm = getBlockMeta(section);
              const isExpanded = expandedSection === section.id;
              const isGenerating = generatingSection === section.id;
              const partLabel = getPartLabel(section, sIdx > 0 ? project.sections[sIdx - 1] : undefined);

              return (
                <div key={section.id}>
                  {/* Part divider */}
                  {partLabel && (
                    <div className="flex items-center gap-3 mb-3 mt-2">
                      <div className={`text-xs font-medium tracking-[2px] uppercase ${bm.part === 1 ? 'text-[#7B9E87]' : 'text-[#C8956C]'}`}>
                        {partLabel}
                      </div>
                      <div className="flex-1 h-px bg-[#E5E0D8]" />
                    </div>
                  )}

                  <div className="bg-white border border-[#E5E0D8] rounded-lg overflow-hidden">
                    {/* Section header */}
                    <div
                      className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-[#FAFAF8] transition-colors"
                      onClick={() => setExpandedSection(isExpanded ? null : section.id)}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-lg flex-shrink-0">{bm.icon}</span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{bm.label}</div>
                          <div className="text-xs text-[#888880] truncate">{bm.description}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        {/* Slide range hint */}
                        <span className="text-[10px] text-[#AAAAAA] hidden sm:inline">{bm.slideRange}</span>

                        {/* Duration control */}
                        <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          <Clock size={12} className="text-[#AAAAAA]" />
                          <input
                            type="number"
                            value={section.duration}
                            onChange={e => updateSectionDuration(section.id, parseInt(e.target.value) || 1)}
                            className="w-12 px-1 py-0.5 text-xs text-center bg-[#F5F3F0] border border-[#E5E0D8] rounded focus:outline-none focus:border-[#B8975A]"
                            min={1}
                          />
                          <span className="text-xs text-[#AAAAAA]">分</span>
                          {section.generated && section.slides.length > 0 && (() => {
                            const est = estimateSectionMinutes(section.slides);
                            const fmt = formatEstimate(est, section.duration);
                            return <span className={`text-[10px] ${fmt.color}`}>(想定{fmt.text})</span>;
                          })()}
                        </div>

                        {/* Reorder */}
                        <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
                          <button onClick={() => moveSection(section.id, -1)} disabled={sIdx === 0} className="p-1 text-[#AAAAAA] hover:text-[#B8975A] disabled:opacity-30"><ChevronUp size={14} /></button>
                          <button onClick={() => moveSection(section.id, 1)} disabled={sIdx === project.sections.length - 1} className="p-1 text-[#AAAAAA] hover:text-[#B8975A] disabled:opacity-30"><ChevronDown size={14} /></button>
                        </div>

                        {/* Status & actions */}
                        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                          {section.generated ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-[#7B9E87]">{section.slides.length}枚</span>
                              <button
                                onClick={() => handleGenerateSection(section.id)}
                                disabled={!!generatingSection || !!generatingVariations}
                                className="flex items-center gap-1 px-2 py-1 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-[10px] text-[#666660] hover:border-[#B8975A] hover:text-[#B8975A] transition-colors disabled:opacity-50"
                                title="再生成"
                              >
                                {isGenerating ? <Loader2 size={11} className="animate-spin" /> : <RotateCcw size={11} />}
                                再生成
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleGenerateSection(section.id)}
                              disabled={!!generatingSection || !!generatingVariations}
                              className="flex items-center gap-1 px-2.5 py-1 bg-[#B8975A] text-white rounded text-xs hover:bg-[#A6854D] transition-colors disabled:opacity-50"
                            >
                              {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                              生成
                            </button>
                          )}
                          <button
                            onClick={() => handleGenerateVariations(section.id)}
                            disabled={!!generatingSection || !!generatingVariations}
                            className="flex items-center gap-1 px-2 py-1 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-[10px] text-[#666660] hover:border-[#B8975A] hover:text-[#B8975A] transition-colors disabled:opacity-50"
                            title="3パターン比較生成"
                          >
                            {generatingVariations === section.id ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                            3パターン
                          </button>
                        </div>

                        <ChevronDown size={16} className={`text-[#AAAAAA] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </div>
                    </div>

                    {/* Expanded slides */}
                    {isExpanded && (
                      <div className="border-t border-[#E5E0D8]">
                        {isGenerating && (
                          <div className="flex items-center justify-center gap-2 py-4 text-sm text-[#888880] bg-[#FAFAF8] border-b border-[#E5E0D8]">
                            <Loader2 size={16} className="animate-spin" />
                            {section.generated ? 'スライドを再生成中...' : 'まどか式でスライド構成を生成中...'}
                          </div>
                        )}

                        {section.slides.length === 0 && !isGenerating && (
                          <div className="text-center py-8 text-sm text-[#AAAAAA]">
                            まだスライドがありません。「生成」ボタンでAIが構成を作成します
                          </div>
                        )}

                        {/* Variation comparison UI */}
                        {variationState?.sectionId === section.id && (
                          <div className="border-t border-[#B8975A]/30 bg-[#B8975A]/5 px-5 py-4">
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="text-sm font-medium text-[#B8975A]">3パターン比較</h4>
                              <button
                                onClick={() => setVariationState(null)}
                                className="text-xs text-[#888880] hover:text-[#666660]"
                              >
                                閉じる
                              </button>
                            </div>
                            <div className="flex bg-[#F5F3F0] rounded-lg p-0.5 mb-4">
                              {variationState.patterns.map((pattern, pIdx) => (
                                <button
                                  key={pattern.type}
                                  onClick={() => setVariationState({ ...variationState, selectedTab: pIdx })}
                                  className={`flex-1 px-3 py-1.5 rounded text-xs transition-colors ${
                                    variationState.selectedTab === pIdx
                                      ? 'bg-white text-[#1A1A1A] shadow-sm'
                                      : 'text-[#888880] hover:text-[#666660]'
                                  }`}
                                >
                                  {pattern.label}
                                </button>
                              ))}
                            </div>

                            {/* Selected variation slides */}
                            <div className="space-y-3 mb-4">
                              {variationState.patterns[variationState.selectedTab]?.slides.map((slide, slideIdx) => (
                                <div key={slide.id} className="bg-white border border-[#E5E0D8] rounded-lg px-4 py-3">
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="flex items-center justify-center w-5 h-5 bg-[#C8956C] text-white rounded text-[10px] font-bold">
                                      {slideIdx + 1}
                                    </span>
                                    <h5 className="text-xs font-medium">{slide.title}</h5>
                                  </div>
                                  {slide.purpose && (
                                    <div className="text-[10px] text-[#888880] mb-2 bg-[#F5F3F0] rounded px-2 py-1 inline-block">
                                      {slide.purpose}
                                    </div>
                                  )}
                                  <div className="grid grid-cols-2 gap-3 text-[10px]">
                                    <div>
                                      <div className="font-medium text-[#B8975A] mb-0.5">スライド内容</div>
                                      <div className="text-[#333330] whitespace-pre-wrap leading-relaxed bg-[#FAFAF8] rounded p-2">{slide.content}</div>
                                    </div>
                                    <div>
                                      <div className="font-medium text-[#B8975A] mb-0.5">トークスクリプト</div>
                                      <div className="text-[#333330] whitespace-pre-wrap leading-relaxed bg-[#FAFAF8] rounded p-2">{slide.talkScript}</div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <button
                              onClick={() => handleAdoptVariation(variationState.selectedTab)}
                              className="flex items-center gap-1.5 px-4 py-2 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors mx-auto"
                            >
                              <Check size={14} />
                              このパターンを採用
                            </button>
                          </div>
                        )}

                        {section.slides.map((slide, slideIdx) => {
                          const isEditing = editingSlide?.sectionId === section.id && editingSlide?.slideIndex === slideIdx;
                          const globalSlideNum = project.sections
                            .slice(0, sIdx)
                            .reduce((sum, s) => sum + s.slides.length, 0) + slideIdx + 1;
                          const isDragOver = dragState?.sectionId === section.id && dragOverIndex === slideIdx;

                          return (
                            <div key={slide.id}>
                              {/* Drop zone & insert button between slides */}
                              <div
                                className={`border-t border-[#E5E0D8] relative group/insert ${isDragOver ? 'border-t-2 border-t-[#B8975A]' : ''}`}
                                onDragOver={(e) => handleDragOver(e, slideIdx)}
                                onDrop={() => handleDrop(section.id, slideIdx)}
                              >
                                <div className="absolute inset-x-0 -top-3 flex justify-center z-10 opacity-0 group-hover/insert:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => handleAddSlide(section.id, slideIdx)}
                                    className="flex items-center gap-0.5 px-2 py-0.5 bg-white border border-[#D5D0C8] rounded-full text-[9px] text-[#AAAAAA] hover:border-[#B8975A] hover:text-[#B8975A] shadow-sm transition-colors"
                                  >
                                    <Plus size={10} />
                                    挿入
                                  </button>
                                </div>
                              </div>
                              <div
                                className={`${isEditing ? 'bg-[#B8975A]/5' : ''} ${dragState?.sectionId === section.id && dragState.fromIndex === slideIdx ? 'opacity-40' : ''}`}
                                draggable
                                onDragStart={() => handleDragStart(section.id, slideIdx)}
                                onDragEnd={() => { setDragState(null); setDragOverIndex(null); }}
                              >
                              <div className="px-5 py-4">
                                <div className="flex items-start justify-between mb-2">
                                  <div className="flex items-center gap-2 cursor-grab active:cursor-grabbing">
                                    <span className="flex items-center justify-center w-6 h-6 bg-[#C8956C] text-white rounded text-xs font-bold">
                                      {globalSlideNum}
                                    </span>
                                    <h4 className="text-sm font-medium">{slide.title}</h4>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => {
                                        if (isEditing) { setEditingSlide(null); setEditInstruction(''); }
                                        else { setEditingSlide({ sectionId: section.id, slideIndex: slideIdx }); setEditInstruction(''); }
                                      }}
                                      className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                                        isEditing
                                          ? 'bg-[#B8975A] text-white'
                                          : 'bg-[#F5F3F0] border border-[#D5D0C8] text-[#666660] hover:border-[#B8975A]'
                                      }`}
                                    >
                                      <Pencil size={11} />
                                      修正
                                    </button>
                                    <button
                                      onClick={() => handleDeleteSlide(section.id, slideIdx)}
                                      className="p-1 text-[#CCCCCC] hover:text-[#C47A5A] transition-colors"
                                      title="スライド削除"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>

                                {/* Purpose */}
                                {slide.purpose && (
                                  <div className="text-xs text-[#888880] mb-3 bg-[#F5F3F0] rounded px-3 py-1.5 inline-block">
                                    🎯 {slide.purpose}
                                  </div>
                                )}

                                <div className="grid grid-cols-2 gap-4 text-xs">
                                  <div>
                                    <div className="font-medium text-[#B8975A] mb-1">📝 スライド内容</div>
                                    <div className="text-[#333330] whitespace-pre-wrap leading-relaxed bg-[#FAFAF8] rounded p-3">{slide.content}</div>
                                  </div>
                                  <div>
                                    <div className="font-medium text-[#B8975A] mb-1">🎤 トークスクリプト</div>
                                    <div className="text-[#333330] whitespace-pre-wrap leading-relaxed bg-[#FAFAF8] rounded p-3">{slide.talkScript}</div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4 mt-3 text-xs">
                                  <div>
                                    <div className="font-medium text-[#888880] mb-1">🎨 ビジュアル方向性</div>
                                    <div className="text-[#666660]">{slide.visualDirection}</div>
                                  </div>
                                  {slide.designTone && (
                                    <div>
                                      <div className="font-medium text-[#888880] mb-1">🎨 デザイントーン</div>
                                      <div className="text-[#666660]">{slide.designTone}</div>
                                    </div>
                                  )}
                                  {slide.notes && (
                                    <div>
                                      <div className="font-medium text-[#888880] mb-1">💡 演出メモ</div>
                                      <div className="text-[#666660]">{slide.notes}</div>
                                    </div>
                                  )}
                                </div>

                                {slide.customizationHints && (
                                  <div className="mt-3 text-xs">
                                    <div className="font-medium text-[#888880] mb-1">💬 カスタマイズのヒント</div>
                                    <div className="text-[#999990] whitespace-pre-wrap">{slide.customizationHints}</div>
                                  </div>
                                )}

                                {/* Edit form */}
                                {isEditing && (
                                  <div className="mt-3 pt-3 border-t border-[#E5E0D8]">
                                    <div className="flex gap-2">
                                      <input
                                        type="text"
                                        value={editInstruction}
                                        onChange={e => setEditInstruction(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleRefineSlide(); } }}
                                        placeholder="修正内容を入力... 例: トークをもっと感情的にして"
                                        className="flex-1 px-3 py-2 bg-white border border-[#D5D0C8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
                                        autoFocus
                                        disabled={refiningSlide}
                                      />
                                      <button
                                        onClick={handleRefineSlide}
                                        disabled={!editInstruction.trim() || refiningSlide}
                                        className="px-4 py-2 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors disabled:opacity-50 flex items-center gap-1.5"
                                      >
                                        {refiningSlide ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                        {refiningSlide ? '修正中...' : 'AI修正'}
                                      </button>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                      {['もっと感情的に', 'もっと具体的に', 'トークを短く', 'インパクトを強く', '問いかけを入れて', 'データを追加', '危機感を強く', '希望を持たせて'].map(s => (
                                        <button
                                          key={s}
                                          onClick={() => setEditInstruction(s)}
                                          className="px-2 py-0.5 bg-white border border-[#E5E0D8] rounded text-[10px] text-[#888880] hover:border-[#B8975A] hover:text-[#B8975A] transition-colors"
                                        >
                                          {s}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                              </div>
                            </div>
                          );
                        })}

                        {/* Add slide button + last drop zone */}
                        {section.generated && section.slides.length > 0 && (
                          <div
                            className={`border-t border-[#E5E0D8] px-5 py-3 flex justify-center ${dragState?.sectionId === section.id && dragOverIndex === section.slides.length ? 'border-t-2 border-t-[#B8975A]' : ''}`}
                            onDragOver={(e) => handleDragOver(e, section.slides.length)}
                            onDrop={() => handleDrop(section.id, section.slides.length)}
                          >
                            <button
                              onClick={() => handleAddSlide(section.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-dashed border-[#D5D0C8] rounded-lg text-xs text-[#888880] hover:border-[#B8975A] hover:text-[#B8975A] transition-colors"
                            >
                              <Plus size={13} />
                              スライドを末尾に追加
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Script view */}
        {viewMode === 'script' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-medium text-[#888880]">登壇用台本</h2>
                <p className="text-xs text-[#AAAAAA] mt-0.5">話す内容・演出ポイント + エンゲージメントアクション</p>
                {generatedCount > 0 && (
                  <p className="text-xs mt-0.5">
                    <span className={totalEstFmt.color}>想定{totalEstFmt.text}</span>
                    <span className="text-[#AAAAAA]"> / 設定{totalMinutes}分</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {totalSlides > 0 && (
                  <button
                    onClick={handleGenerateEngagement}
                    disabled={generatingEngagement}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#E8F1F8] border border-[#A5C5DF] rounded text-xs text-[#2B5F8A] hover:bg-[#D6E5EF] transition-colors disabled:opacity-50"
                  >
                    {generatingEngagement ? <Loader2 size={12} className="animate-spin" /> : <MessageCircle size={12} />}
                    {engagementMarkers.length > 0 ? 'エンゲージメント再生成' : 'エンゲージメント生成'}
                  </button>
                )}
                {engagementMarkers.length > 0 && (
                  <button
                    onClick={() => setShowEngagement(!showEngagement)}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded text-xs transition-colors ${
                      showEngagement ? 'bg-[#2B5F8A] text-white' : 'bg-[#F5F3F0] border border-[#D5D0C8] text-[#888880]'
                    }`}
                  >
                    <Hand size={11} />
                    {showEngagement ? 'ON' : 'OFF'}
                  </button>
                )}
                <button
                  onClick={() => handleCopy(buildFullScript())}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-xs text-[#666660] hover:border-[#B8975A] transition-colors"
                >
                  {copied ? <Check size={13} className="text-[#7B9E87]" /> : <Copy size={13} />}
                  {copied ? 'コピー済み' : 'コピー'}
                </button>
                <button
                  onClick={() => handleDownload(buildFullScript(), `${project.name}_台本.txt`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#B8975A] text-white rounded text-xs font-medium hover:bg-[#A6854D] transition-colors"
                >
                  <Download size={13} />
                  DL
                </button>
              </div>
            </div>

            {totalSlides === 0 ? (
              <div className="text-center py-12 text-sm text-[#AAAAAA]">
                まだスライドが生成されていません。「構成」タブでBLOCKを生成してください。
              </div>
            ) : (
              <div className="space-y-0">
                {(() => {
                  let slideNum = 0;
                  let currentPart = 0;
                  return project.sections.map((section, sIdx) => {
                    const bm = getBlockMeta(section);
                    if (!section.generated || section.slides.length === 0) return null;
                    const showPartHeader = bm.part !== currentPart;
                    if (showPartHeader) currentPart = bm.part;

                    return (
                      <div key={section.id}>
                        {showPartHeader && (
                          <div className="bg-[#1A1A1A] text-white px-6 py-3 rounded-t-lg mt-6 first:mt-0">
                            <span className="text-xs tracking-[2px] uppercase opacity-70">
                              {bm.part === 1 ? '第1部：価値提供・信頼構築パート' : '第2部：セールスパート'}
                            </span>
                          </div>
                        )}
                        <div className={`bg-white border border-[#E5E0D8] ${showPartHeader ? 'border-t-0' : sIdx === 0 ? 'rounded-t-lg' : ''}`}>
                          <div className="px-6 py-3 bg-[#F5F3F0] border-b border-[#E5E0D8]">
                            <span className="text-sm font-medium">{bm.icon} {bm.label}</span>
                            <span className="text-xs text-[#AAAAAA] ml-2">（{section.duration}分）</span>
                          </div>
                          {section.slides.map((slide) => {
                            slideNum++;
                            const markers = showEngagement
                              ? engagementMarkers.filter(m => m.afterSlideId === slide.id)
                              : [];
                            return (
                              <div key={slide.id}>
                                <div className="px-6 py-4 border-b border-[#F0EDE8]">
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="flex items-center justify-center w-6 h-6 bg-[#C8956C] text-white rounded text-xs font-bold">{slideNum}</span>
                                    <span className="text-sm font-medium">{slide.title}</span>
                                  </div>
                                  {slide.purpose && (
                                    <p className="text-[11px] text-[#888880] mb-2 ml-8">狙い: {slide.purpose}</p>
                                  )}
                                  <div className="ml-8 text-sm text-[#333330] whitespace-pre-wrap leading-relaxed">
                                    {slide.talkScript}
                                  </div>
                                  {slide.notes && (
                                    <div className="ml-8 mt-2 text-xs text-[#888880] flex items-start gap-1">
                                      <span>💡</span>
                                      <span>{slide.notes}</span>
                                    </div>
                                  )}
                                </div>
                                {markers.map((marker, mi) => {
                                  const ei = ENGAGEMENT_ICONS[marker.actionType] || ENGAGEMENT_ICONS.chat;
                                  const EIcon = ei.icon;
                                  return (
                                    <div key={mi} className="mx-4 my-1 px-4 py-2.5 rounded-lg border-l-4 flex items-start gap-3" style={{ backgroundColor: ei.bg, borderLeftColor: ei.color }}>
                                      <EIcon size={16} style={{ color: ei.color, marginTop: 2, flexShrink: 0 }} />
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-medium" style={{ color: ei.color }}>{marker.label}</span>
                                          <span className="text-[9px] text-[#AAAAAA]">{marker.reason}</span>
                                        </div>
                                        <div className="text-xs text-[#333330] mt-0.5 whitespace-pre-wrap">{marker.script}</div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        )}

        {/* Export view */}
        {viewMode === 'export' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-sm font-medium text-[#888880]">AI用スライド作成指示書</h2>
              <p className="text-xs text-[#AAAAAA] mt-0.5">Claude・ChatGPT・Canva AIにそのまま貼り付けてスライドを作成できます（生成済みBLOCKのみで出力可能・全BLOCK不要）</p>
            </div>

            {/* Brand Design Settings */}
            <div className="bg-white border border-[#E5E0D8] rounded-lg overflow-hidden">
              <button
                onClick={() => {
                  const el = document.getElementById('brand-design-panel');
                  if (el) el.classList.toggle('hidden');
                }}
                className="w-full flex items-center justify-between px-5 py-3 hover:bg-[#FAFAF8] transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Palette size={14} className="text-[#B8975A]" />
                  <span className="text-sm font-medium">ブランドデザイン設定</span>
                  {(project.config.brandPrimaryColor || project.config.brandDesignNotes) ? (
                    <span className="text-[10px] px-1.5 py-0.5 bg-[#7B9E87]/10 text-[#7B9E87] rounded">設定済み</span>
                  ) : (
                    <span className="text-[10px] px-1.5 py-0.5 bg-[#C47A5A]/10 text-[#C47A5A] rounded">未設定（指示書の品質に影響します）</span>
                  )}
                </div>
                <ChevronDown size={14} className="text-[#AAAAAA]" />
              </button>
              <div id="brand-design-panel" className={project.config.brandPrimaryColor || project.config.brandDesignNotes ? 'hidden' : ''}>
                <div className="px-5 pb-5 space-y-3 border-t border-[#E5E0D8] pt-4">
                  <p className="text-xs text-[#AAAAAA]">スライド作成AIへの指示書に反映されます。設定するとデザインの一貫性が大幅に向上します。</p>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] text-[#888880] mb-1 block">メインカラー</label>
                      <div className="flex gap-1.5">
                        <input
                          type="color"
                          value={project.config.brandPrimaryColor || '#B8975A'}
                          onChange={e => {
                            const updated = updateProject(id, { config: { ...project.config, brandPrimaryColor: e.target.value } });
                            if (updated) setProject(updated);
                          }}
                          className="w-8 h-8 rounded border border-[#D5D0C8] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={project.config.brandPrimaryColor || ''}
                          onChange={e => {
                            const updated = updateProject(id, { config: { ...project.config, brandPrimaryColor: e.target.value } });
                            if (updated) setProject(updated);
                          }}
                          placeholder="#B8975A"
                          className="flex-1 px-2 py-1.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded text-xs focus:outline-none focus:border-[#B8975A]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-[#888880] mb-1 block">サブカラー</label>
                      <div className="flex gap-1.5">
                        <input
                          type="color"
                          value={project.config.brandSecondaryColor || '#1A1A1A'}
                          onChange={e => {
                            const updated = updateProject(id, { config: { ...project.config, brandSecondaryColor: e.target.value } });
                            if (updated) setProject(updated);
                          }}
                          className="w-8 h-8 rounded border border-[#D5D0C8] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={project.config.brandSecondaryColor || ''}
                          onChange={e => {
                            const updated = updateProject(id, { config: { ...project.config, brandSecondaryColor: e.target.value } });
                            if (updated) setProject(updated);
                          }}
                          placeholder="#1A1A1A"
                          className="flex-1 px-2 py-1.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded text-xs focus:outline-none focus:border-[#B8975A]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-[#888880] mb-1 block">アクセントカラー</label>
                      <div className="flex gap-1.5">
                        <input
                          type="color"
                          value={project.config.brandAccentColor || '#C8956C'}
                          onChange={e => {
                            const updated = updateProject(id, { config: { ...project.config, brandAccentColor: e.target.value } });
                            if (updated) setProject(updated);
                          }}
                          className="w-8 h-8 rounded border border-[#D5D0C8] cursor-pointer"
                        />
                        <input
                          type="text"
                          value={project.config.brandAccentColor || ''}
                          onChange={e => {
                            const updated = updateProject(id, { config: { ...project.config, brandAccentColor: e.target.value } });
                            if (updated) setProject(updated);
                          }}
                          placeholder="#C8956C"
                          className="flex-1 px-2 py-1.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded text-xs focus:outline-none focus:border-[#B8975A]"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-[#888880] mb-1.5 block">フォントスタイル</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: '高級感・エレガント', font: '"Shippori Mincho", serif', sample: '成功への道筋', desc: '明朝体 — 上品で格式ある印象', value: '高級感・エレガント（明朝体系：Shippori Mincho / 游明朝 / ヒラギノ明朝）' },
                        { label: 'モダン・スタイリッシュ', font: '"Zen Kaku Gothic New", sans-serif', sample: '新時代の戦略', desc: 'ゴシック体 — 洗練されたモダンな印象', value: 'モダン・スタイリッシュ（ゴシック体系：Zen Kaku Gothic / 游ゴシック / ヒラギノ角ゴ）' },
                        { label: 'カジュアル・親しみやすい', font: '"M PLUS Rounded 1c", sans-serif', sample: 'あなたの未来が変わる', desc: '丸ゴシック — 柔らかく親近感のある印象', value: 'カジュアル・親しみやすい（丸ゴシック系：M PLUS Rounded / Zen Maru Gothic）' },
                        { label: '信頼感・堅実', font: '"Noto Sans JP", sans-serif', sample: '実績に基づく確かな方法', desc: 'スタンダード — 信頼感と読みやすさ', value: '信頼感・堅実（スタンダード系：Noto Sans JP / メイリオ）' },
                        { label: '和モダン・伝統', font: '"Zen Old Mincho", serif', sample: '匠の技を受け継ぐ', desc: 'オールド明朝 — 伝統と風格の融合', value: '和モダン・伝統美（オールド明朝系：Zen Old Mincho / 筑紫明朝）' },
                        { label: 'やさしい・ナチュラル', font: '"Kiwi Maru", serif', sample: 'ありのままの自分で', desc: '手書き風 — 温かみとやさしさ', value: 'やさしい・ナチュラル（手書き風系：Kiwi Maru / Zen Maru Gothic）' },
                      ].map(preset => {
                        const isSelected = project.config.brandFontStyle === preset.value;
                        return (
                          <button
                            key={preset.label}
                            onClick={() => {
                              const updated = updateProject(id, { config: { ...project.config, brandFontStyle: preset.value } });
                              if (updated) setProject(updated);
                            }}
                            className={`text-left px-3 py-2.5 border rounded-lg transition-all ${
                              isSelected
                                ? 'border-[#B8975A] bg-[#B8975A]/5 ring-1 ring-[#B8975A]/30'
                                : 'border-[#E5E0D8] hover:border-[#B8975A]/50 bg-white'
                            }`}
                          >
                            <div className="text-base mb-0.5" style={{ fontFamily: preset.font }}>{preset.sample}</div>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[10px] font-medium ${isSelected ? 'text-[#B8975A]' : 'text-[#666660]'}`}>{preset.label}</span>
                            </div>
                            <div className="text-[9px] text-[#AAAAAA] mt-0.5">{preset.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      value={project.config.brandFontStyle || ''}
                      onChange={e => {
                        const updated = updateProject(id, { config: { ...project.config, brandFontStyle: e.target.value } });
                        if (updated) setProject(updated);
                      }}
                      placeholder="上から選択、またはカスタム入力"
                      className="w-full px-3 py-1.5 mt-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded text-xs text-[#888880] focus:outline-none focus:border-[#B8975A]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#888880] mb-1 block">デザインの方向性・詳細指示</label>
                    <textarea
                      value={project.config.brandDesignNotes || ''}
                      onChange={e => {
                        const updated = updateProject(id, { config: { ...project.config, brandDesignNotes: e.target.value } });
                        if (updated) setProject(updated);
                      }}
                      placeholder="例: ピンク×ゴールド×クリームの配色で女性向けの華やかな雰囲気。ゴールドフレーム装飾、背景は淡いグラデーション。高級感がありつつ親しみやすいデザイン。写真は使わずイラスト中心。"
                      rows={3}
                      className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded text-xs focus:outline-none focus:border-[#B8975A] resize-none"
                    />
                  </div>
                  {/* Color palette presets - from まどか式カラーコード32選 */}
                  <div>
                    <label className="text-[10px] text-[#888880] mb-1.5 block">カラーパレット（32パターン）</label>
                    {[
                      { category: '① 高級感のある配色', palettes: [
                        { primary: '#1F2F54', secondary: '#FDFDFD', accent: '#EBDB4D', notes: 'ネイビー×ホワイト×ゴールドの高級配色。背景はダークネイビー、本文は白、見出しやアクセントにゴールド。信頼感と格式を演出' },
                        { primary: '#6DD6DA', secondary: '#FDFDFD', accent: '#0A2B42', notes: 'ターコイズ×ホワイト×ダークネイビーの高級配色。爽やかさと深みの対比で洗練された印象' },
                        { primary: '#000000', secondary: '#FDFDFD', accent: '#AA0000', notes: 'ブラック×ホワイト×ディープレッドの高級配色。力強さと情熱。背景は黒、アクセントに深紅' },
                        { primary: '#422123', secondary: '#FDFDFD', accent: '#284B63', notes: 'ダークブラウン×ホワイト×ネイビーブルーの高級配色。落ち着きと知的な印象' },
                      ]},
                      { category: '② 柔らかい配色', palettes: [
                        { primary: '#EEE3E1', secondary: '#FDFDFD', accent: '#68483F', notes: 'ピンクベージュ×ホワイト×ブラウンの柔らかい配色。上品で女性的な温かみのある雰囲気' },
                        { primary: '#CFD8BD', secondary: '#FDFDFD', accent: '#CBB1A1', notes: 'セージグリーン×ホワイト×ベージュの柔らかい配色。ナチュラルで安心感のある雰囲気' },
                        { primary: '#D6E5EF', secondary: '#FDFDFD', accent: '#284B63', notes: 'ライトブルー×ホワイト×ネイビーの柔らかい配色。清潔感と信頼感を兼ね備えた上品さ' },
                        { primary: '#C8BEE4', secondary: '#FDFDFD', accent: '#F8CBAA', notes: 'ラベンダー×ホワイト×ピーチの柔らかい配色。優しく癒される印象。女性向けサービスに最適' },
                        { primary: '#FFF5E8', secondary: '#FDFDFD', accent: '#A5C5DF', notes: 'クリーム×ホワイト×スカイブルーの柔らかい配色。明るく爽やかで親しみやすい印象' },
                        { primary: '#EBE7DA', secondary: '#FDFDFD', accent: '#BBC6A7', notes: 'ベージュ×ホワイト×オリーブの柔らかい配色。ナチュラルで穏やかな印象' },
                        { primary: '#E6E08F', secondary: '#FDFDFD', accent: '#C1C3C4', notes: 'ライトイエロー×ホワイト×グレーの柔らかい配色。明るさと落ち着きのバランス' },
                        { primary: '#FDF7C3', secondary: '#FDFDFD', accent: '#F48D8D', notes: 'ライトイエロー×ホワイト×コーラルピンクの柔らかい配色。華やかで可愛らしい印象' },
                      ]},
                      { category: '③ 明るい配色', palettes: [
                        { primary: '#FFDE59', secondary: '#FDFDFD', accent: '#EFC3B7', notes: 'イエロー×ホワイト×ピンクベージュの明るい配色。元気で明るく、ポジティブな印象' },
                        { primary: '#FF5757', secondary: '#FDFDFD', accent: '#5CE1E6', notes: 'レッド×ホワイト×シアンの明るい配色。情熱と爽やかさの対比でインパクト大' },
                        { primary: '#7ED957', secondary: '#FDFDFD', accent: '#0097B2', notes: 'グリーン×ホワイト×ティールの明るい配色。活力と信頼感。健康・成長系に最適' },
                        { primary: '#0CC0DF', secondary: '#FDFDFD', accent: '#68483F', notes: 'シアン×ホワイト×ブラウンの明るい配色。新鮮さと安定感の組み合わせ' },
                      ]},
                      { category: '④ 男性らしい配色', palettes: [
                        { primary: '#1F2F54', secondary: '#FDFDFD', accent: '#C1C3C4', notes: 'ネイビー×ホワイト×グレーの男性的配色。堅実で信頼感のあるビジネス向け' },
                        { primary: '#3D3A3A', secondary: '#FDFDFD', accent: '#740505', notes: 'チャコール×ホワイト×ダークレッドの男性的配色。力強く重厚な印象' },
                        { primary: '#150574', secondary: '#FDFDFD', accent: '#422123', notes: 'ディープパープル×ホワイト×ダークブラウンの男性的配色。知的で深みのある印象' },
                        { primary: '#000000', secondary: '#FDFDFD', accent: '#51545B', notes: 'ブラック×ホワイト×ダークグレーの男性的配色。ミニマルで洗練されたモノトーン' },
                      ]},
                      { category: '⑤ 温かい配色', palettes: [
                        { primary: '#F1A372', secondary: '#FDFDFD', accent: '#FFDE59', notes: 'オレンジ×ホワイト×イエローの温かい配色。太陽のような明るさと温もり' },
                        { primary: '#F67B7B', secondary: '#FDFDFD', accent: '#FFB383', notes: 'コーラル×ホワイト×ピーチの温かい配色。親しみやすく優しい印象' },
                        { primary: '#FFF27F', secondary: '#FDFDFD', accent: '#BA9892', notes: 'レモン×ホワイト×モーヴの温かい配色。明るさの中に上品さ' },
                        { primary: '#F17C30', secondary: '#FDFDFD', accent: '#ED9C9C', notes: 'オレンジ×ホワイト×ピンクの温かい配色。エネルギッシュで心地よい印象' },
                      ]},
                      { category: '⑥ クールな配色', palettes: [
                        { primary: '#708699', secondary: '#FDFDFD', accent: '#1F2F54', notes: 'スレートブルー×ホワイト×ネイビーのクール配色。知的で冷静な印象' },
                        { primary: '#224414', secondary: '#FDFDFD', accent: '#0A2B42', notes: 'ダークグリーン×ホワイト×ダークネイビーのクール配色。深みと落ち着き' },
                        { primary: '#503B8D', secondary: '#FDFDFD', accent: '#150574', notes: 'パープル×ホワイト×ディープパープルのクール配色。神秘的でクリエイティブ' },
                        { primary: '#50515D', secondary: '#FDFDFD', accent: '#867B77', notes: 'チャコール×ホワイト×トープのクール配色。ニュートラルで品のある印象' },
                      ]},
                      { category: '⑦ ポップな配色', palettes: [
                        { primary: '#89C1F1', secondary: '#FDFDFD', accent: '#7ED957', notes: 'スカイブルー×ホワイト×グリーンのポップ配色。爽やかで楽しい印象' },
                        { primary: '#FFDE59', secondary: '#FDFDFD', accent: '#F67B7B', notes: 'イエロー×ホワイト×コーラルのポップ配色。明るく目を引くデザイン' },
                        { primary: '#F68C47', secondary: '#FDFDFD', accent: '#ADF48F', notes: 'オレンジ×ホワイト×ライトグリーンのポップ配色。活気とフレッシュさ' },
                        { primary: '#EF4A4A', secondary: '#FDFDFD', accent: '#FFDD52', notes: 'レッド×ホワイト×イエローのポップ配色。情熱的でエネルギッシュ' },
                      ]},
                    ].map(group => (
                      <div key={group.category} className="mb-3">
                        <div className="text-[10px] text-[#888880] font-medium mb-1.5">{group.category}</div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {group.palettes.map(p => {
                            const isSelected = project.config.brandPrimaryColor === p.primary && project.config.brandAccentColor === p.accent;
                            return (
                              <button
                                key={`${p.primary}${p.accent}`}
                                onClick={() => {
                                  const updated = updateProject(id, {
                                    config: {
                                      ...project.config,
                                      brandPrimaryColor: p.primary,
                                      brandSecondaryColor: p.secondary,
                                      brandAccentColor: p.accent,
                                      brandDesignNotes: p.notes,
                                    },
                                  });
                                  if (updated) setProject(updated);
                                }}
                                className={`flex items-center gap-1 px-2 py-1.5 rounded border transition-all ${
                                  isSelected ? 'border-[#B8975A] ring-1 ring-[#B8975A]/30 bg-[#B8975A]/5' : 'border-[#E5E0D8] hover:border-[#B8975A]/50'
                                }`}
                                title={p.notes}
                              >
                                <div className="flex gap-0.5">
                                  <span className="w-5 h-5 rounded-sm border border-black/10" style={{ backgroundColor: p.primary }} />
                                  <span className="w-5 h-5 rounded-sm border border-black/10" style={{ backgroundColor: p.secondary }} />
                                  <span className="w-5 h-5 rounded-sm border border-black/10" style={{ backgroundColor: p.accent }} />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* Preview */}
                  {project.config.brandPrimaryColor && (
                    <div className="flex items-center gap-3 pt-2 px-3 py-2 bg-[#FAFAF8] rounded-lg border border-[#E5E0D8]">
                      <span className="text-[10px] text-[#AAAAAA]">選択中:</span>
                      <div className="flex gap-1">
                        <span className="w-7 h-7 rounded" style={{ backgroundColor: project.config.brandPrimaryColor }} />
                        <span className="w-7 h-7 rounded" style={{ backgroundColor: project.config.brandSecondaryColor || '#FDFDFD' }} />
                        <span className="w-7 h-7 rounded" style={{ backgroundColor: project.config.brandAccentColor || '#C8956C' }} />
                      </div>
                      <div className="text-[10px] text-[#666660]">
                        {project.config.brandPrimaryColor} / {project.config.brandSecondaryColor || '#FDFDFD'} / {project.config.brandAccentColor || ''}
                      </div>
                      {project.config.brandFontStyle && (
                        <span className="text-[10px] text-[#888880] ml-auto">{project.config.brandFontStyle.split('（')[0]}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {generatedCount === 0 && (
              <div className="text-center py-12">
                <Send size={32} className="mx-auto text-[#D5D0C8] mb-4" />
                <p className="text-sm text-[#888880]">まずBLOCKのスライドを生成してください</p>
              </div>
            )}

            {generatedCount > 0 && (
              <div className="space-y-6">
                {/* Part 1 */}
                {(() => {
                  const part1Sections = project.sections.filter(s => s.generated && s.slides.length > 0 && getBlockMeta(s).part === 1);
                  const part1BlockLabels = part1Sections.map(s => getBlockMeta(s).label);
                  const part1Blocks = exportPart1 ? parseExportBlocks(exportPart1) : [];

                  return (
                    <div className="border-l-4 rounded-lg" style={{ borderLeftColor: '#7B9E87' }}>
                      <div className="bg-white border border-[#E5E0D8] border-l-0 rounded-r-lg overflow-hidden">
                        <div className="px-5 py-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium tracking-[1px] uppercase text-[#7B9E87]">第1部</span>
                              <span className="text-sm font-medium">価値提供・信頼構築パート</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {exportPart1 && (
                                <>
                                  <button
                                    onClick={() => handleCopy(exportPart1)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-xs text-[#666660] hover:border-[#B8975A] transition-colors"
                                  >
                                    {copied ? <Check size={12} className="text-[#7B9E87]" /> : <Copy size={12} />}
                                    {copied ? 'コピー済み' : 'コピー'}
                                  </button>
                                  <button
                                    onClick={() => handleDownload(exportPart1, `${project.name}_第1部_指示書.txt`)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7B9E87] text-white rounded text-xs font-medium hover:bg-[#6A8D76] transition-colors"
                                  >
                                    <Download size={12} />
                                    DL
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="text-xs text-[#AAAAAA] mb-3">
                            {part1BlockLabels.length > 0
                              ? part1BlockLabels.join('、')
                              : 'BLOCK 1〜4'}
                          </div>

                          {part1Sections.length === 0 ? (
                            <p className="text-xs text-[#AAAAAA] py-4 text-center">第1部のBLOCK（1〜4）がまだ生成されていません。1つでも生成すれば指示書を出力できます</p>
                          ) : (
                            <button
                              onClick={() => handleGenerateExportPart(1)}
                              disabled={generatingPart1}
                              className="flex items-center gap-2 px-5 py-2.5 bg-[#7B9E87] text-white rounded-lg text-sm font-medium hover:bg-[#6A8D76] transition-colors disabled:opacity-50"
                            >
                              {generatingPart1 ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                              {generatingPart1 ? '生成中...' : exportPart1 ? '第1部を再生成' : '第1部の指示書を生成'}
                            </button>
                          )}

                          {generatingPart1 && (
                            <div className="flex items-center justify-center gap-2 py-6 text-sm text-[#888880]">
                              <Loader2 size={16} className="animate-spin" />
                              第1部の指示書を生成中...
                            </div>
                          )}

                          {exportPart1 && !generatingPart1 && (
                            <div className="mt-4">
                              <button
                                onClick={() => setExpandedExportPart1(!expandedExportPart1)}
                                className="flex items-center gap-1.5 text-xs text-[#888880] hover:text-[#666660] mb-2"
                              >
                                {expandedExportPart1 ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                {expandedExportPart1 ? '指示書を折りたたむ' : '指示書を表示'}
                              </button>

                              {expandedExportPart1 && (
                                <div className="bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg p-6 mb-3">
                                  <pre className="text-sm leading-[1.9] text-[#333330] whitespace-pre-wrap font-[Georgia,'Noto_Serif_JP',serif]">
                                    {exportPart1}
                                  </pre>
                                </div>
                              )}

                              {/* BLOCK-level copy buttons */}
                              {part1Blocks.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-3">
                                  <span className="text-[10px] text-[#AAAAAA] self-center mr-1">BLOCK別コピー:</span>
                                  {part1Blocks.map((block, i) => (
                                    <button
                                      key={i}
                                      onClick={() => handleCopy(block.content)}
                                      className="flex items-center gap-1 px-2.5 py-1 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-[10px] text-[#666660] hover:border-[#7B9E87] hover:text-[#7B9E87] transition-colors"
                                    >
                                      <Copy size={10} />
                                      {block.header.length > 25 ? block.header.slice(0, 25) + '...' : block.header}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Part 2 */}
                {(() => {
                  const part2Sections = project.sections.filter(s => s.generated && s.slides.length > 0 && getBlockMeta(s).part === 2);
                  const part2BlockLabels = part2Sections.map(s => getBlockMeta(s).label);
                  const part2Blocks = exportPart2 ? parseExportBlocks(exportPart2) : [];
                  const part2Disabled = !exportPart1;

                  return (
                    <div className="border-l-4 rounded-lg" style={{ borderLeftColor: '#C8956C' }}>
                      <div className={`bg-white border border-[#E5E0D8] border-l-0 rounded-r-lg overflow-hidden ${part2Disabled ? 'opacity-60' : ''}`}>
                        <div className="px-5 py-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium tracking-[1px] uppercase text-[#C8956C]">第2部</span>
                              <span className="text-sm font-medium">セールスパート</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {exportPart2 && (
                                <>
                                  <button
                                    onClick={() => handleCopy(exportPart2)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-xs text-[#666660] hover:border-[#B8975A] transition-colors"
                                  >
                                    {copied ? <Check size={12} className="text-[#7B9E87]" /> : <Copy size={12} />}
                                    {copied ? 'コピー済み' : 'コピー'}
                                  </button>
                                  <button
                                    onClick={() => handleDownload(exportPart2, `${project.name}_第2部_指示書.txt`)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#C8956C] text-white rounded text-xs font-medium hover:bg-[#B5845B] transition-colors"
                                  >
                                    <Download size={12} />
                                    DL
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="text-xs text-[#AAAAAA] mb-3">
                            {part2BlockLabels.length > 0
                              ? part2BlockLabels.join('、')
                              : 'BLOCK 5〜14'}
                          </div>

                          {part2Sections.length === 0 ? (
                            <p className="text-xs text-[#AAAAAA] py-4 text-center">第2部のBLOCK（5〜14）がまだ生成されていません。1つでも生成すれば指示書を出力できます</p>
                          ) : (
                            <div className="relative group inline-block">
                              <button
                                onClick={() => handleGenerateExportPart(2)}
                                disabled={generatingPart2 || part2Disabled}
                                className="flex items-center gap-2 px-5 py-2.5 bg-[#C8956C] text-white rounded-lg text-sm font-medium hover:bg-[#B5845B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {generatingPart2 ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                                {generatingPart2 ? '生成中...' : exportPart2 ? '第2部を再生成' : '第2部の指示書を生成'}
                              </button>
                              {part2Disabled && (
                                <div className="absolute bottom-full left-0 mb-2 px-3 py-1.5 bg-[#1A1A1A] text-white text-[10px] rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                  先に第1部を生成してください
                                  <div className="absolute top-full left-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-[#1A1A1A]" />
                                </div>
                              )}
                            </div>
                          )}

                          {generatingPart2 && (
                            <div className="flex items-center justify-center gap-2 py-6 text-sm text-[#888880]">
                              <Loader2 size={16} className="animate-spin" />
                              第2部の指示書を生成中...
                            </div>
                          )}

                          {exportPart2 && !generatingPart2 && (
                            <div className="mt-4">
                              <button
                                onClick={() => setExpandedExportPart2(!expandedExportPart2)}
                                className="flex items-center gap-1.5 text-xs text-[#888880] hover:text-[#666660] mb-2"
                              >
                                {expandedExportPart2 ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                {expandedExportPart2 ? '指示書を折りたたむ' : '指示書を表示'}
                              </button>

                              {expandedExportPart2 && (
                                <div className="bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg p-6 mb-3">
                                  <pre className="text-sm leading-[1.9] text-[#333330] whitespace-pre-wrap font-[Georgia,'Noto_Serif_JP',serif]">
                                    {exportPart2}
                                  </pre>
                                </div>
                              )}

                              {/* BLOCK-level copy buttons */}
                              {part2Blocks.length > 0 && (
                                <div className="flex flex-wrap gap-2 mt-3">
                                  <span className="text-[10px] text-[#AAAAAA] self-center mr-1">BLOCK別コピー:</span>
                                  {part2Blocks.map((block, i) => (
                                    <button
                                      key={i}
                                      onClick={() => handleCopy(block.content)}
                                      className="flex items-center gap-1 px-2.5 py-1 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-[10px] text-[#666660] hover:border-[#C8956C] hover:text-[#C8956C] transition-colors"
                                    >
                                      <Copy size={10} />
                                      {block.header.length > 25 ? block.header.slice(0, 25) + '...' : block.header}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Workflow guide */}
                <div className="bg-[#F5F3F0] border border-[#E5E0D8] rounded-lg px-5 py-4">
                  <div className="flex items-start gap-3">
                    <FileText size={16} className="text-[#B8975A] mt-0.5 flex-shrink-0" />
                    <div>
                      <div className="text-xs font-medium text-[#666660] mb-1.5">スライド作成の流れ</div>
                      <div className="text-xs text-[#888880] leading-relaxed">
                        <span className="inline-flex items-center justify-center w-4 h-4 bg-[#7B9E87] text-white rounded-full text-[9px] font-bold mr-1">1</span>
                        第1部の指示書をコピー → AIでスライド作成 →
                        <span className="inline-flex items-center justify-center w-4 h-4 bg-[#C8956C] text-white rounded-full text-[9px] font-bold mx-1">2</span>
                        第2部の指示書をコピー → AIでスライド作成
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Emotion curve view */}
        {viewMode === 'emotion' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-medium text-[#888880]">感情曲線分析</h2>
                <p className="text-xs text-[#AAAAAA] mt-0.5">参加者の感情スコア（-5〜+5）をスライドごとに可視化します</p>
              </div>
              <button
                onClick={handleAnalyzeEmotion}
                disabled={analyzingEmotion || generatedCount === 0}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors disabled:opacity-50"
              >
                {analyzingEmotion ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
                {analyzingEmotion ? '分析中...' : '分析する'}
              </button>
            </div>

            {generatedCount === 0 && (
              <div className="text-center py-12 text-sm text-[#AAAAAA]">
                まだスライドが生成されていません。「構成」タブでBLOCKを生成してください。
              </div>
            )}

            {analyzingEmotion && (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#888880]">
                <Loader2 size={20} className="animate-spin" />
                全スライドの感情スコアを分析中...
              </div>
            )}

            {emotionResult && !analyzingEmotion && (() => {
              const scores = emotionResult.scores;
              if (scores.length === 0) return null;

              // Compute BLOCK boundaries for vertical lines
              const blockBoundaries: { slideIndex: number; label: string }[] = [];
              let slideCount = 0;
              for (const section of project.sections) {
                if (!section.generated || section.slides.length === 0) continue;
                if (slideCount > 0) {
                  const bm = getBlockMeta(section);
                  blockBoundaries.push({ slideIndex: slideCount, label: bm.label.replace(/BLOCK \d+：/, '') });
                }
                slideCount += section.slides.length;
              }

              // Ideal curve from API system prompt
              const idealCurvePoints: { slideIndex: number; score: number }[] = [];
              let idealIdx = 0;
              for (const section of project.sections) {
                if (!section.generated || section.slides.length === 0) continue;
                const bt = section.blockType;
                let idealScore = 0;
                if (bt === 'block_01_opening') idealScore = -1;
                else if (bt === 'block_02_story') idealScore = 3.5;
                else if (bt === 'block_03_education') idealScore = 2;
                else if (bt === 'block_04_transition') idealScore = 1;
                else if (bt === 'block_05_product_reveal') idealScore = 3;
                else if (bt === 'block_06_product_detail') idealScore = 3.5;
                else if (bt === 'block_07_bonuses') idealScore = 4;
                else if (bt === 'block_08_social_proof') idealScore = 4;
                else if (bt === 'block_09_pricing') idealScore = 3.5;
                else if (bt === 'block_10_roi') idealScore = 2;
                else if (bt === 'block_11_qa') idealScore = 2;
                else if (bt === 'block_12_urgency') idealScore = 4;
                else if (bt === 'block_13_cta') idealScore = 5;
                else if (bt === 'block_14_closing') idealScore = 3;

                for (let i = 0; i < section.slides.length; i++) {
                  idealCurvePoints.push({ slideIndex: idealIdx, score: idealScore });
                  idealIdx++;
                }
              }

              // SVG dimensions
              const svgWidth = 800;
              const svgHeight = 300;
              const padding = { top: 30, right: 30, bottom: 40, left: 50 };
              const chartWidth = svgWidth - padding.left - padding.right;
              const chartHeight = svgHeight - padding.top - padding.bottom;

              const maxSlides = scores.length;
              const xScale = (i: number) => padding.left + (i / Math.max(maxSlides - 1, 1)) * chartWidth;
              const yScale = (score: number) => padding.top + ((5 - score) / 10) * chartHeight;

              // Build actual line path with color segments
              const actualPoints = scores.map((s, i) => ({
                x: xScale(s.slideIndex !== undefined ? s.slideIndex : i),
                y: yScale(s.score),
                score: s.score,
              }));

              const actualPath = actualPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

              // Build ideal line path
              const idealPath = idealCurvePoints.map((p, i) => {
                const x = xScale(p.slideIndex);
                const y = yScale(p.score);
                return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
              }).join(' ');

              // Color segments for actual line
              const segments: { path: string; color: string }[] = [];
              for (let i = 0; i < actualPoints.length - 1; i++) {
                const p1 = actualPoints[i];
                const p2 = actualPoints[i + 1];
                const avgScore = (p1.score + p2.score) / 2;
                const color = avgScore >= 1 ? '#7B9E87' : avgScore <= -1 ? '#C85A5A' : '#B8975A';
                segments.push({ path: `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`, color });
              }

              return (
                <div className="space-y-4">
                  {/* SVG Chart */}
                  <div className="bg-white border border-[#E5E0D8] rounded-lg p-6">
                    <h3 className="text-sm font-medium mb-4">感情スコア推移</h3>
                    <div className="overflow-x-auto">
                      <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full" style={{ minWidth: '600px' }}>
                        {/* Grid lines */}
                        {[-5, -3, -1, 0, 1, 3, 5].map(score => (
                          <g key={score}>
                            <line
                              x1={padding.left} y1={yScale(score)}
                              x2={svgWidth - padding.right} y2={yScale(score)}
                              stroke={score === 0 ? '#888880' : '#E5E0D8'}
                              strokeWidth={score === 0 ? 1 : 0.5}
                              strokeDasharray={score === 0 ? undefined : '4 4'}
                            />
                            <text
                              x={padding.left - 8} y={yScale(score) + 4}
                              textAnchor="end" fontSize="10" fill="#888880"
                            >
                              {score > 0 ? `+${score}` : score}
                            </text>
                          </g>
                        ))}

                        {/* BLOCK boundaries */}
                        {blockBoundaries.map((b, i) => (
                          <g key={i}>
                            <line
                              x1={xScale(b.slideIndex)} y1={padding.top}
                              x2={xScale(b.slideIndex)} y2={svgHeight - padding.bottom}
                              stroke="#D5D0C8" strokeWidth={1} strokeDasharray="3 3"
                            />
                            <text
                              x={xScale(b.slideIndex)} y={svgHeight - padding.bottom + 14}
                              textAnchor="middle" fontSize="8" fill="#AAAAAA"
                              transform={`rotate(-30, ${xScale(b.slideIndex)}, ${svgHeight - padding.bottom + 14})`}
                            >
                              {b.label}
                            </text>
                          </g>
                        ))}

                        {/* Ideal curve (dashed) */}
                        <path d={idealPath} fill="none" stroke="#D5D0C8" strokeWidth={1.5} strokeDasharray="6 4" />

                        {/* Actual line segments with colors */}
                        {segments.map((seg, i) => (
                          <path key={i} d={seg.path} fill="none" stroke={seg.color} strokeWidth={2} />
                        ))}

                        {/* Data points */}
                        {actualPoints.map((p, i) => (
                          <circle
                            key={i}
                            cx={p.x} cy={p.y} r={3}
                            fill={p.score >= 1 ? '#7B9E87' : p.score <= -1 ? '#C85A5A' : '#B8975A'}
                            stroke="white" strokeWidth={1}
                          />
                        ))}

                        {/* X-axis labels */}
                        {scores.filter((_, i) => i % Math.max(1, Math.floor(scores.length / 15)) === 0).map((s, _i) => {
                          const idx = s.slideIndex !== undefined ? s.slideIndex : _i;
                          return (
                            <text
                              key={idx}
                              x={xScale(idx)} y={svgHeight - padding.bottom + 28}
                              textAnchor="middle" fontSize="9" fill="#888880"
                            >
                              {idx + 1}
                            </text>
                          );
                        })}

                        {/* Legend */}
                        <g transform={`translate(${svgWidth - padding.right - 180}, ${padding.top - 15})`}>
                          <line x1={0} y1={0} x2={20} y2={0} stroke="#D5D0C8" strokeWidth={1.5} strokeDasharray="6 4" />
                          <text x={24} y={4} fontSize="9" fill="#AAAAAA">理想曲線</text>
                          <line x1={80} y1={0} x2={100} y2={0} stroke="#7B9E87" strokeWidth={2} />
                          <text x={104} y={4} fontSize="9" fill="#888880">実際の曲線</text>
                        </g>
                      </svg>
                    </div>
                    <div className="text-[10px] text-[#AAAAAA] text-center mt-2">スライド番号</div>
                  </div>

                  {/* Overall Assessment */}
                  <div className="bg-white border border-[#E5E0D8] rounded-lg p-5">
                    <h3 className="text-sm font-medium mb-2 text-[#B8975A]">総合評価</h3>
                    <p className="text-sm text-[#333330] leading-relaxed">{emotionResult.overallAssessment}</p>
                  </div>

                  {/* Suggestions */}
                  {emotionResult.suggestions.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium mb-2 text-[#888880]">改善提案</h3>
                      <div className="space-y-2">
                        {emotionResult.suggestions.map((sug, i) => {
                          const sectionInfo = findSectionForSlideIndex(sug.slideIndex);
                          return (
                            <button
                              key={i}
                              onClick={() => {
                                if (sectionInfo) {
                                  setViewMode('structure');
                                  setExpandedSection(sectionInfo.sectionId);
                                }
                              }}
                              className="w-full text-left bg-white border border-[#E5E0D8] rounded-lg p-4 hover:border-[#B8975A] transition-colors"
                            >
                              <div className="flex items-center gap-2 mb-1">
                                <span className="flex items-center justify-center w-5 h-5 bg-[#C8956C] text-white rounded text-[10px] font-bold">
                                  {sug.slideIndex + 1}
                                </span>
                                <span className="text-xs text-[#B8975A]">スライド{sug.slideIndex + 1}</span>
                              </div>
                              <p className="text-sm text-[#333330]">{sug.suggestion}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Score details */}
                  <div>
                    <h3 className="text-sm font-medium mb-2 text-[#888880]">スライド別スコア</h3>
                    <div className="bg-white border border-[#E5E0D8] rounded-lg overflow-hidden">
                      {scores.map((s, i) => {
                        const scoreColor = s.score >= 1 ? 'text-[#7B9E87]' : s.score <= -1 ? 'text-[#C85A5A]' : 'text-[#B8975A]';
                        const scoreBg = s.score >= 1 ? 'bg-[#7B9E87]/10' : s.score <= -1 ? 'bg-[#C85A5A]/10' : 'bg-[#B8975A]/10';
                        return (
                          <div key={i} className={`flex items-center gap-3 px-4 py-2 text-xs ${i > 0 ? 'border-t border-[#F5F3F0]' : ''}`}>
                            <span className="w-8 text-[#AAAAAA] text-right">{(s.slideIndex !== undefined ? s.slideIndex : i) + 1}</span>
                            <span className={`w-10 text-center font-bold ${scoreColor} ${scoreBg} rounded px-1.5 py-0.5`}>
                              {s.score > 0 ? `+${s.score}` : s.score}
                            </span>
                            <span className="text-[#666660] flex-1">{s.reason}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Followup view */}
        {viewMode === 'followup' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-sm font-medium text-[#888880]">フォローアップ文面</h2>
              <p className="text-xs text-[#AAAAAA] mt-0.5">セミナー内容をもとに、成約率を高めるフォローメッセージを自動生成します</p>
            </div>

            {/* Channel toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#888880]">配信チャネル:</span>
              <div className="flex bg-[#F5F3F0] rounded-lg p-0.5">
                {[
                  { value: 'line' as const, label: 'LINE' },
                  { value: 'email' as const, label: 'メール' },
                ].map(ch => (
                  <button
                    key={ch.value}
                    onClick={() => setFollowupChannel(ch.value)}
                    className={`px-3 py-1 rounded text-xs transition-colors ${
                      followupChannel === ch.value ? 'bg-white text-[#1A1A1A] shadow-sm' : 'text-[#888880]'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Template cards */}
            <div className="grid grid-cols-2 gap-4">
              {[
                { type: 'thank_you', label: '申込者向けお礼', desc: '申し込んでくれた方に安心と期待を伝える', icon: '🎉', color: '#7B9E87' },
                { type: 'reapproach', label: '未申込者向け再アプローチ', desc: '迷っている方の背中をそっと押す', icon: '💌', color: '#2B5F8A' },
                { type: 'deadline_reminder', label: '期限リマインド', desc: '特別価格の締切を知らせて行動を促す', icon: '⏰', color: '#C47A5A' },
                { type: 'consultation_invite', label: '個別相談誘導', desc: '審査制個別相談への申込を促す', icon: '🤝', color: '#503B8D' },
              ].map(tmpl => {
                const resultKey = `${tmpl.type}_${followupChannel}`;
                const result = followupResults[resultKey];
                const isGenerating = generatingFollowup === tmpl.type;
                return (
                  <div key={tmpl.type} className="bg-white border border-[#E5E0D8] rounded-lg overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#F0EDE8]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{tmpl.icon}</span>
                          <div>
                            <div className="text-sm font-medium">{tmpl.label}</div>
                            <div className="text-[10px] text-[#AAAAAA]">{tmpl.desc}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="px-4 py-3">
                      {result ? (
                        <div>
                          {result.subject && (
                            <div className="text-xs text-[#888880] mb-1">
                              件名: <span className="text-[#333330] font-medium">{result.subject}</span>
                            </div>
                          )}
                          <div className="text-xs text-[#333330] whitespace-pre-wrap leading-relaxed bg-[#FAFAF8] rounded p-3 max-h-60 overflow-y-auto border border-[#F0EDE8]">
                            {result.body}
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              onClick={() => handleCopy(result.subject ? `件名: ${result.subject}\n\n${result.body}` : result.body)}
                              className="flex items-center gap-1 px-2 py-1 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-[10px] text-[#666660] hover:border-[#B8975A] transition-colors"
                            >
                              <Copy size={10} />
                              コピー
                            </button>
                            <button
                              onClick={() => handleGenerateFollowup(tmpl.type)}
                              disabled={!!generatingFollowup}
                              className="flex items-center gap-1 px-2 py-1 text-[10px] text-[#888880] hover:text-[#B8975A] transition-colors disabled:opacity-50"
                            >
                              <RotateCcw size={10} />
                              再生成
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleGenerateFollowup(tmpl.type)}
                          disabled={!!generatingFollowup}
                          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-medium text-white transition-colors disabled:opacity-50"
                          style={{ backgroundColor: tmpl.color }}
                        >
                          {isGenerating ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                          {isGenerating ? '生成中...' : '文面を生成する'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Result view */}
        {viewMode === 'result' && (
          <ResultForm project={project} onUpdate={(updated) => setProject(updated)} projectId={id} />
        )}
      </div>
    </div>
  );
}

function ResultForm({ project, onUpdate, projectId }: { project: SeminarProject; onUpdate: (p: SeminarProject) => void; projectId: string }) {
  const existing = project.result;
  const [eventDate, setEventDate] = useState(existing?.eventDate || '');
  const [attendees, setAttendees] = useState(existing?.attendees || 0);
  const [conversions, setConversions] = useState(existing?.conversions || 0);
  const [revenue, setRevenue] = useState(existing?.revenue || 0);
  const [goodPoints, setGoodPoints] = useState(existing?.goodPoints || '');
  const [improvements, setImprovements] = useState(existing?.improvements || '');
  const [feedback, setFeedback] = useState(existing?.feedback || '');
  const [saved, setSaved] = useState(false);

  const conversionRate = attendees > 0 ? Math.round((conversions / attendees) * 1000) / 10 : 0;

  const handleSave = () => {
    const result: SeminarResult = {
      eventDate,
      attendees,
      conversions,
      conversionRate,
      revenue,
      goodPoints,
      improvements,
      feedback,
    };
    const updated = updateProject(projectId, { result });
    if (updated) {
      onUpdate(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  return (
    <div>
      <h2 className="text-sm font-medium text-[#888880] mb-4">セミナー成果フィードバック</h2>
      <div className="bg-white border border-[#E5E0D8] rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-[#666660] mb-1">開催日</label>
            <input
              type="date"
              value={eventDate}
              onChange={e => setEventDate(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#666660] mb-1">売上金額（円）</label>
            <input
              type="number"
              value={revenue || ''}
              onChange={e => setRevenue(parseInt(e.target.value) || 0)}
              placeholder="0"
              className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-medium text-[#666660] mb-1">参加者数</label>
            <input
              type="number"
              value={attendees || ''}
              onChange={e => setAttendees(parseInt(e.target.value) || 0)}
              placeholder="0"
              className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#666660] mb-1">申込者数</label>
            <input
              type="number"
              value={conversions || ''}
              onChange={e => setConversions(parseInt(e.target.value) || 0)}
              placeholder="0"
              className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#666660] mb-1">成約率</label>
            <div className="w-full px-3 py-2 bg-[#F5F3F0] border border-[#E5E0D8] rounded-lg text-sm text-[#7B9E87] font-medium">
              {conversionRate}%
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#666660] mb-1">良かった点</label>
          <textarea
            value={goodPoints}
            onChange={e => setGoodPoints(e.target.value)}
            placeholder="反応が良かった部分、効果的だった演出など"
            rows={3}
            className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A] resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#666660] mb-1">改善点</label>
          <textarea
            value={improvements}
            onChange={e => setImprovements(e.target.value)}
            placeholder="次回改善したい部分、反応が薄かった部分など"
            rows={3}
            className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A] resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#666660] mb-1">参加者からのフィードバック</label>
          <textarea
            value={feedback}
            onChange={e => setFeedback(e.target.value)}
            placeholder="アンケート結果、直接の感想など"
            rows={3}
            className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A] resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors"
          >
            {saved ? <Check size={14} /> : <BarChart3 size={14} />}
            {saved ? '保存しました' : '成果を保存'}
          </button>
        </div>
      </div>
    </div>
  );
}
