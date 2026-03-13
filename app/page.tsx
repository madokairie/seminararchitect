'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Presentation, ChevronRight, Download, Upload, Copy } from 'lucide-react';
import { SeminarProject, SEMINAR_TYPE_META } from './lib/types';
import { getProjects, deleteProject, exportProjects, importProjects, duplicateProject } from './lib/store';

export default function HomePage() {
  const router = useRouter();
  const [projects, setProjects] = useState<SeminarProject[]>([]);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setProjects(getProjects());
  }, []);

  const handleDelete = (id: string, name: string) => {
    if (!confirm(`「${name}」を削除しますか？\nこの操作は取り消せません。`)) return;
    deleteProject(id);
    setProjects(getProjects());
  };

  const handleDuplicate = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const copied = duplicateProject(id);
    if (copied) setProjects(getProjects());
  };

  const handleExport = () => {
    const json = exportProjects();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seminar-architect-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importProjects(reader.result as string);
        setProjects(getProjects());
        alert('インポートが完了しました');
      } catch {
        alert('ファイルの読み込みに失敗しました。');
      }
    };
    reader.readAsText(file);
    if (importRef.current) importRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#1A1A1A]" style={{ fontFamily: "'Georgia', 'Noto Serif JP', serif" }}>
      <div className="max-w-4xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="text-xs text-[#B8975A] tracking-[3px] uppercase mb-1">Seminar Architect</div>
            <h1 className="text-xl font-medium">セミナー構成設計ツール</h1>
          </div>
          <div className="flex items-center gap-2">
            <input ref={importRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
            {projects.length > 0 && (
              <>
                <button
                  onClick={handleExport}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#F5F3F0] border border-[#D5D0C8] rounded-lg text-xs text-[#666660] hover:border-[#B8975A] transition-colors"
                >
                  <Download size={14} />
                  バックアップ
                </button>
                <button
                  onClick={() => importRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-2 bg-[#F5F3F0] border border-[#D5D0C8] rounded-lg text-xs text-[#666660] hover:border-[#B8975A] transition-colors"
                >
                  <Upload size={14} />
                  復元
                </button>
              </>
            )}
            <button
              onClick={() => router.push('/projects/new')}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors"
            >
              <Plus size={16} />
              新規セミナー
            </button>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="text-center py-20">
            <Presentation size={40} className="mx-auto text-[#D5D0C8] mb-4" />
            <p className="text-[#888880] mb-4">まだセミナーがありません</p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => router.push('/projects/new')}
                className="px-4 py-2 bg-[#B8975A] text-white rounded-lg text-sm hover:bg-[#A6854D] transition-colors"
              >
                最初のセミナーを設計する
              </button>
              <button
                onClick={() => importRef.current?.click()}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#F5F3F0] border border-[#D5D0C8] rounded-lg text-sm text-[#666660] hover:border-[#B8975A] transition-colors"
              >
                <Upload size={14} />
                バックアップから復元
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {projects.map(project => {
              const meta = SEMINAR_TYPE_META[project.config.seminarType];
              const totalSlides = project.sections.reduce((sum, s) => sum + s.slides.length, 0);
              const generatedSections = project.sections.filter(s => s.generated).length;
              return (
                <div
                  key={project.id}
                  className="bg-white border border-[#E5E0D8] rounded-lg p-5 hover:border-[#B8975A] transition-colors cursor-pointer group"
                  onClick={() => router.push(`/projects/${project.id}`)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <h2 className="text-base font-medium truncate">{project.name}</h2>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-[#888880]">
                        <span>{meta.icon} {meta.label}</span>
                        <span>·</span>
                        <span>{project.sections.length}BLOCK</span>
                        {totalSlides > 0 && (
                          <>
                            <span>·</span>
                            <span>{totalSlides}スライド</span>
                          </>
                        )}
                        {generatedSections > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[#7B9E87]">{generatedSections}/{project.sections.length} 生成済み</span>
                          </>
                        )}
                        {project.result && project.result.conversionRate > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[#7B9E87]">成約率 {project.result.conversionRate}%</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => handleDuplicate(e, project.id)}
                        className="p-2 text-[#AAAAAA] hover:text-[#B8975A] transition-colors opacity-0 group-hover:opacity-100"
                        title="複製"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(project.id, project.name); }}
                        className="p-2 text-[#AAAAAA] hover:text-[#C47A5A] transition-colors opacity-0 group-hover:opacity-100"
                        title="削除"
                      >
                        <Trash2 size={14} />
                      </button>
                      <ChevronRight size={16} className="text-[#D5D0C8] group-hover:text-[#B8975A] transition-colors ml-1" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
