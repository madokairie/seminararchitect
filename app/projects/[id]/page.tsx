'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Sparkles, Loader2, ChevronDown, ChevronUp, Clock, Copy, Check,
  Download, Pencil, X, Send, FileText, Play, RotateCcw, Layers,
} from 'lucide-react';
import {
  SeminarProject, SeminarSection, SeminarSlide,
  SEMINAR_TYPE_META, SECTION_META, SectionType,
} from '@/app/lib/types';
import { getProject, updateProject } from '@/app/lib/store';

type ViewMode = 'structure' | 'script' | 'export';

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [project, setProject] = useState<SeminarProject | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('structure');
  const [generatingSection, setGeneratingSection] = useState<string | null>(null);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingExport, setGeneratingExport] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [editingSlide, setEditingSlide] = useState<{ sectionId: string; slideIndex: number } | null>(null);
  const [editInstruction, setEditInstruction] = useState('');
  const [refiningSlide, setRefiningSlide] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const p = getProject(id);
    if (!p) { router.push('/'); return; }
    setProject(p);
    // Expand first section by default
    if (p.sections.length > 0) setExpandedSection(p.sections[0].id);
  }, [id, router]);

  if (!project) return null;

  const meta = SEMINAR_TYPE_META[project.config.seminarType];
  const totalMinutes = project.sections.reduce((sum, s) => sum + s.duration, 0);
  const totalSlides = project.sections.reduce((sum, s) => sum + s.slides.length, 0);
  const generatedCount = project.sections.filter(s => s.generated).length;

  const handleGenerateSection = async (sectionId: string) => {
    const section = project.sections.find(s => s.id === sectionId);
    if (!section || generatingSection) return;

    setGeneratingSection(sectionId);
    setExpandedSection(sectionId);

    try {
      const sectionMeta = SECTION_META[section.sectionType];
      const res = await fetch('/api/generate-structure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: project.config,
          sectionType: section.sectionType,
          sectionLabel: sectionMeta.label,
          duration: section.duration,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '生成に失敗しました' }));
        throw new Error(err.error);
      }

      const { slides } = await res.json();
      const newSlides: SeminarSlide[] = slides.map((s: Record<string, string>, i: number) => ({
        id: crypto.randomUUID(),
        sectionType: section.sectionType,
        slideNumber: i + 1,
        title: s.title || '',
        content: s.content || '',
        talkScript: s.talkScript || '',
        visualDirection: s.visualDirection || '',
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
        const sectionMeta = SECTION_META[section.sectionType];
        const res = await fetch('/api/generate-structure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            config: project.config,
            sectionType: section.sectionType,
            sectionLabel: sectionMeta.label,
            duration: section.duration,
          }),
        });

        if (!res.ok) continue;

        const { slides } = await res.json();
        const newSlides: SeminarSlide[] = slides.map((s: Record<string, string>, i: number) => ({
          id: crypto.randomUUID(),
          sectionType: section.sectionType,
          slideNumber: i + 1,
          title: s.title || '',
          content: s.content || '',
          talkScript: s.talkScript || '',
          visualDirection: s.visualDirection || '',
          notes: s.notes || '',
        }));

        // Re-load project to get latest state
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

  const handleRefineSlide = async () => {
    if (!editingSlide || !editInstruction.trim() || refiningSlide) return;

    const section = project.sections.find(s => s.id === editingSlide.sectionId);
    if (!section) return;
    const slide = section.slides[editingSlide.slideIndex];
    if (!slide) return;

    setRefiningSlide(true);
    try {
      const sectionMeta = SECTION_META[section.sectionType];
      const res = await fetch('/api/refine-slide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slide: {
            title: slide.title,
            content: slide.content,
            talkScript: slide.talkScript,
            visualDirection: slide.visualDirection,
            notes: slide.notes,
          },
          instruction: editInstruction.trim(),
          sectionLabel: sectionMeta.label,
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
          content: updatedSlide.content,
          talkScript: updatedSlide.talkScript,
          visualDirection: updatedSlide.visualDirection,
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

  const handleGenerateExport = async () => {
    if (generatingExport) return;
    setGeneratingExport(true);

    try {
      const sectionsData = project.sections
        .filter(s => s.generated && s.slides.length > 0)
        .map(s => ({
          sectionType: s.sectionType,
          label: SECTION_META[s.sectionType].label,
          duration: s.duration,
          slides: s.slides.map(sl => ({
            title: sl.title,
            content: sl.content,
            talkScript: sl.talkScript,
            visualDirection: sl.visualDirection,
            notes: sl.notes,
          })),
        }));

      const res = await fetch('/api/generate-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: project.config,
          sections: sectionsData,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '生成に失敗しました' }));
        throw new Error(err.error);
      }

      const { exportText } = await res.json();
      const updated = updateProject(id, { exportPrompt: exportText });
      if (updated) setProject(updated);
      setViewMode('export');
    } catch (err) {
      alert(err instanceof Error ? err.message : '生成に失敗しました');
    } finally {
      setGeneratingExport(false);
    }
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
    let text = `# ${project.config.seminarTitle || project.name}\n`;
    text += `${meta.label}（${totalMinutes}分）\n\n`;

    let slideNum = 1;
    for (const section of project.sections) {
      const sMeta = SECTION_META[section.sectionType];
      text += `\n${'='.repeat(50)}\n`;
      text += `## ${sMeta.icon} ${sMeta.label}（${section.duration}分）\n`;
      text += `${'='.repeat(50)}\n\n`;

      for (const slide of section.slides) {
        text += `### 📄 スライド${slideNum}: ${slide.title}\n\n`;
        text += `【スライド内容】\n${slide.content}\n\n`;
        text += `【トークスクリプト】\n${slide.talkScript}\n\n`;
        text += `【ビジュアル】${slide.visualDirection}\n`;
        if (slide.notes) text += `【演出メモ】${slide.notes}\n`;
        text += '\n---\n\n';
        slideNum++;
      }
    }
    return text;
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
              <span>{totalMinutes}分</span>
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
                {generatingAll ? '生成中...' : '全セクション生成'}
              </button>
            )}

            {generatedCount > 0 && (
              <button
                onClick={handleGenerateExport}
                disabled={generatingExport}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-sm text-[#666660] hover:border-[#B8975A] transition-colors disabled:opacity-50"
              >
                {generatingExport ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                {generatingExport ? '生成中...' : 'AI用指示書'}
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
              const sMeta = SECTION_META[section.sectionType];
              const isExpanded = expandedSection === section.id;
              const isGenerating = generatingSection === section.id;

              return (
                <div key={section.id} className="bg-white border border-[#E5E0D8] rounded-lg overflow-hidden">
                  {/* Section header */}
                  <div
                    className="flex items-center justify-between px-5 py-3 cursor-pointer hover:bg-[#FAFAF8] transition-colors"
                    onClick={() => setExpandedSection(isExpanded ? null : section.id)}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">{sMeta.icon}</span>
                      <div>
                        <div className="text-sm font-medium">{sMeta.label}</div>
                        <div className="text-xs text-[#888880]">{sMeta.description}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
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
                      </div>

                      {/* Reorder */}
                      <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
                        <button onClick={() => moveSection(section.id, -1)} disabled={sIdx === 0} className="p-1 text-[#AAAAAA] hover:text-[#B8975A] disabled:opacity-30"><ChevronUp size={14} /></button>
                        <button onClick={() => moveSection(section.id, 1)} disabled={sIdx === project.sections.length - 1} className="p-1 text-[#AAAAAA] hover:text-[#B8975A] disabled:opacity-30"><ChevronDown size={14} /></button>
                      </div>

                      {/* Status & actions */}
                      <div onClick={e => e.stopPropagation()}>
                        {section.generated ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-[#7B9E87]">{section.slides.length}枚</span>
                            <button
                              onClick={() => handleGenerateSection(section.id)}
                              disabled={!!generatingSection}
                              className="p-1 text-[#AAAAAA] hover:text-[#B8975A] transition-colors"
                              title="再生成"
                            >
                              <RotateCcw size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleGenerateSection(section.id)}
                            disabled={!!generatingSection}
                            className="flex items-center gap-1 px-2.5 py-1 bg-[#B8975A] text-white rounded text-xs hover:bg-[#A6854D] transition-colors disabled:opacity-50"
                          >
                            {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                            生成
                          </button>
                        )}
                      </div>

                      <ChevronDown size={16} className={`text-[#AAAAAA] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </div>
                  </div>

                  {/* Expanded slides */}
                  {isExpanded && (
                    <div className="border-t border-[#E5E0D8]">
                      {isGenerating && !section.generated && (
                        <div className="flex items-center justify-center gap-2 py-8 text-sm text-[#888880]">
                          <Loader2 size={16} className="animate-spin" />
                          スライド構成を生成中...
                        </div>
                      )}

                      {section.slides.length === 0 && !isGenerating && (
                        <div className="text-center py-8 text-sm text-[#AAAAAA]">
                          まだスライドがありません。「生成」ボタンでAIが構成を作成します
                        </div>
                      )}

                      {section.slides.map((slide, slideIdx) => {
                        const isEditing = editingSlide?.sectionId === section.id && editingSlide?.slideIndex === slideIdx;
                        const globalSlideNum = project.sections
                          .slice(0, sIdx)
                          .reduce((sum, s) => sum + s.slides.length, 0) + slideIdx + 1;

                        return (
                          <div key={slide.id} className={`border-t border-[#E5E0D8] ${isEditing ? 'bg-[#B8975A]/5' : ''}`}>
                            <div className="px-5 py-4">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="flex items-center justify-center w-6 h-6 bg-[#C8956C] text-white rounded text-xs font-bold">
                                    {globalSlideNum}
                                  </span>
                                  <h4 className="text-sm font-medium">{slide.title}</h4>
                                </div>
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
                              </div>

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

                              <div className="grid grid-cols-2 gap-4 mt-3 text-xs">
                                <div>
                                  <div className="font-medium text-[#888880] mb-1">🎨 ビジュアル方向性</div>
                                  <div className="text-[#666660]">{slide.visualDirection}</div>
                                </div>
                                {slide.notes && (
                                  <div>
                                    <div className="font-medium text-[#888880] mb-1">💡 演出メモ</div>
                                    <div className="text-[#666660]">{slide.notes}</div>
                                  </div>
                                )}
                              </div>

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
                                    {['もっと感情的に', 'もっと具体的に', 'トークを短く', 'インパクトを強く', '問いかけを入れて', 'データを追加'].map(s => (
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
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Script view - full talk script */}
        {viewMode === 'script' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-[#888880]">セミナー台本（全スライド）</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCopy(buildFullScript())}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-sm text-[#666660] hover:border-[#B8975A] transition-colors"
                >
                  {copied ? <Check size={13} className="text-[#7B9E87]" /> : <Copy size={13} />}
                  {copied ? 'コピー済み' : 'コピー'}
                </button>
                <button
                  onClick={() => handleDownload(buildFullScript(), `${project.name}_台本.txt`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#B8975A] text-white rounded text-sm font-medium hover:bg-[#A6854D] transition-colors"
                >
                  <Download size={13} />
                  ダウンロード
                </button>
              </div>
            </div>

            {totalSlides === 0 ? (
              <div className="text-center py-12 text-sm text-[#AAAAAA]">
                まだスライドが生成されていません。「構成」タブでセクションを生成してください。
              </div>
            ) : (
              <div className="bg-white border border-[#E5E0D8] rounded-lg p-8">
                <pre className="text-sm leading-[1.9] text-[#333330] whitespace-pre-wrap font-[Georgia,'Noto_Serif_JP',serif]">
                  {buildFullScript()}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Export view - AI prompt for slide creation */}
        {viewMode === 'export' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-medium text-[#888880]">AI用スライド作成指示書</h2>
                <p className="text-xs text-[#AAAAAA] mt-0.5">Claude・ChatGPT・Canva AIにそのまま貼り付けてスライドを作成できます</p>
              </div>
              {project.exportPrompt && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(project.exportPrompt || '')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F3F0] border border-[#D5D0C8] rounded text-sm text-[#666660] hover:border-[#B8975A] transition-colors"
                  >
                    {copied ? <Check size={13} className="text-[#7B9E87]" /> : <Copy size={13} />}
                    {copied ? 'コピー済み' : 'コピー'}
                  </button>
                  <button
                    onClick={() => handleDownload(project.exportPrompt || '', `${project.name}_スライド指示書.txt`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#B8975A] text-white rounded text-sm font-medium hover:bg-[#A6854D] transition-colors"
                  >
                    <Download size={13} />
                    ダウンロード
                  </button>
                </div>
              )}
            </div>

            {!project.exportPrompt ? (
              <div className="text-center py-12">
                <Send size={32} className="mx-auto text-[#D5D0C8] mb-4" />
                <p className="text-sm text-[#888880] mb-4">
                  {generatedCount === 0
                    ? 'まずセクションのスライドを生成してください'
                    : 'セミナー構成からAI用のスライド作成指示書を生成します'}
                </p>
                {generatedCount > 0 && (
                  <button
                    onClick={handleGenerateExport}
                    disabled={generatingExport}
                    className="flex items-center gap-2 px-6 py-3 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors mx-auto disabled:opacity-50"
                  >
                    {generatingExport ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {generatingExport ? '生成中...' : 'AI用指示書を生成'}
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#E5E0D8] rounded-lg p-8">
                <pre className="text-sm leading-[1.9] text-[#333330] whitespace-pre-wrap font-[Georgia,'Noto_Serif_JP',serif]">
                  {project.exportPrompt}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
