'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Sparkles, Import } from 'lucide-react';
import {
  SeminarType, SEMINAR_TYPE_META, SeminarConfig,
  DEFAULT_SECTIONS, SeminarSection,
} from '@/app/lib/types';
import { saveProject, getLpBuilderProjects } from '@/app/lib/store';

export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [seminarType, setSeminarType] = useState<SeminarType>('webinar_90');
  const [showLpImport, setShowLpImport] = useState(false);
  const [lpProjects, setLpProjects] = useState<{ id: string; name: string; concept: Record<string, string> }[]>([]);
  const [config, setConfig] = useState<Partial<SeminarConfig>>({
    seminarTitle: '',
    seminarType: 'webinar_90',
    target: '',
    targetPain: '',
    goal: '講座への申込み',
    productName: '',
    productPrice: '',
    productDescription: '',
    productBenefits: '',
    speakerProfile: '',
    socialProof: '',
    rawMaterial: '',
  });

  useEffect(() => {
    setLpProjects(getLpBuilderProjects());
  }, []);

  const handleImportLp = (lp: { id: string; name: string; concept: Record<string, string> }) => {
    const c = lp.concept;
    setConfig(prev => ({
      ...prev,
      seminarTitle: c.offerName || prev.seminarTitle || '',
      target: c.targetAudience || prev.target || '',
      targetPain: c.targetPain || prev.targetPain || '',
      productName: c.offerName || prev.productName || '',
      productPrice: c.price || prev.productPrice || '',
      productDescription: c.offerDescription || prev.productDescription || '',
      productBenefits: c.bonuses || prev.productBenefits || '',
      speakerProfile: c.speakerProfile || prev.speakerProfile || '',
      socialProof: c.socialProof || prev.socialProof || '',
      importedFromLpBuilder: true,
      lpProjectName: lp.name,
    }));
    if (!name) setName(`${c.offerName || lp.name} セミナー`);
    setShowLpImport(false);
  };

  const handleCreate = () => {
    if (!name.trim()) { alert('セミナー名を入力してください'); return; }

    const sections: SeminarSection[] = DEFAULT_SECTIONS[seminarType].map(s => ({
      id: crypto.randomUUID(),
      sectionType: s.section,
      duration: s.defaultMinutes,
      slides: [],
      generated: false,
    }));

    const project = saveProject({
      name: name.trim(),
      config: {
        ...config,
        seminarTitle: config.seminarTitle || name.trim(),
        seminarType,
      } as SeminarConfig,
      sections,
    });

    router.push(`/projects/${project.id}`);
  };

  const fields: { key: keyof SeminarConfig; label: string; placeholder: string; rows?: number; required?: boolean }[] = [
    { key: 'target', label: 'ターゲット', placeholder: '例: 40代女性起業家、副業でオンラインビジネスを始めたい会社員', required: true },
    { key: 'targetPain', label: 'ターゲットの悩み・課題', placeholder: '例: 集客に苦戦している、売上が安定しない、何をすればいいかわからない', rows: 3 },
    { key: 'goal', label: 'セミナーのゴール', placeholder: '例: 講座への申込み、個別相談の予約、LINE登録' },
    { key: 'productName', label: '商品・サービス名', placeholder: '例: プロモーター養成講座' },
    { key: 'productPrice', label: '価格', placeholder: '例: 298,000円（税込）' },
    { key: 'productDescription', label: '商品・サービスの概要', placeholder: '例: 6ヶ月間のオンライン講座。ローンチの企画から実行まで一気通貫で学べる', rows: 3 },
    { key: 'productBenefits', label: '特典・ベネフィット', placeholder: '例: 個別コンサル3回付き、テンプレート集、コミュニティ参加権', rows: 3 },
    { key: 'speakerProfile', label: '登壇者プロフィール', placeholder: '例: 入江円香。起業コンサルタント。累計1000名以上を支援', rows: 3 },
    { key: 'socialProof', label: '実績・お客様の声', placeholder: '例: 受講生の声、売上実績、メディア掲載歴など', rows: 4 },
    { key: 'rawMaterial', label: '素材テキスト（任意）', placeholder: 'セミナーで使いたい内容、原稿、メモなど何でも貼ってください', rows: 6 },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#1A1A1A]" style={{ fontFamily: "'Georgia', 'Noto Serif JP', serif" }}>
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => router.push('/')} className="text-[#888880] hover:text-[#666660] transition-colors">
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="text-xs text-[#B8975A] tracking-[3px] uppercase mb-1">Seminar Architect</div>
            <h1 className="text-xl font-medium">新規セミナー設計</h1>
          </div>
        </div>

        {/* セミナー名 */}
        <div className="bg-white border border-[#E5E0D8] rounded-lg p-5 mb-6">
          <label className="block text-sm font-medium mb-2">セミナー名 <span className="text-[#C47A5A]">*</span></label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="例: プロモーター養成講座 体験セミナー"
            className="w-full px-4 py-2.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
          />
        </div>

        {/* セミナータイプ選択 */}
        <div className="bg-white border border-[#E5E0D8] rounded-lg p-5 mb-6">
          <label className="block text-sm font-medium mb-3">セミナータイプ</label>
          <div className="grid grid-cols-2 gap-3">
            {(Object.entries(SEMINAR_TYPE_META) as [SeminarType, typeof SEMINAR_TYPE_META[SeminarType]][]).map(([type, meta]) => (
              <button
                key={type}
                onClick={() => { setSeminarType(type); setConfig(prev => ({ ...prev, seminarType: type })); }}
                className={`text-left p-4 rounded-lg border transition-all ${
                  seminarType === type
                    ? 'border-[#B8975A] bg-[#B8975A]/5'
                    : 'border-[#E5E0D8] hover:border-[#D5D0C8]'
                }`}
              >
                <div className="text-lg mb-1">{meta.icon}</div>
                <div className="text-sm font-medium">{meta.label}</div>
                <div className="text-xs text-[#888880] mt-1">{meta.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* LP Builderインポート */}
        {lpProjects.length > 0 && (
          <div className="bg-[#B8975A]/5 border border-[#B8975A]/20 rounded-lg p-4 mb-6">
            <button
              onClick={() => setShowLpImport(!showLpImport)}
              className="flex items-center gap-2 text-sm font-medium text-[#B8975A]"
            >
              <Import size={14} />
              LP Builderから情報をインポート
            </button>
            {showLpImport && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-[#888880]">LP Builderのコンセプト情報をインポートして素早く設定できます</p>
                {lpProjects.map(lp => (
                  <button
                    key={lp.id}
                    onClick={() => handleImportLp(lp)}
                    className="block w-full text-left px-3 py-2 bg-white border border-[#E5E0D8] rounded-lg text-sm hover:border-[#B8975A] transition-colors"
                  >
                    {lp.name}
                    <span className="text-xs text-[#888880] ml-2">{lp.concept.offerName || ''}</span>
                  </button>
                ))}
              </div>
            )}
            {config.importedFromLpBuilder && (
              <div className="mt-2 text-xs text-[#7B9E87]">
                ✓ 「{config.lpProjectName}」からインポート済み
              </div>
            )}
          </div>
        )}

        {/* 設定フィールド */}
        <div className="space-y-4">
          {fields.map(f => (
            <div key={f.key} className="bg-white border border-[#E5E0D8] rounded-lg p-5">
              <label className="block text-sm font-medium mb-2">
                {f.label}
                {f.required && <span className="text-[#C47A5A] ml-1">*</span>}
              </label>
              {(f.rows || 0) > 1 ? (
                <textarea
                  value={(config[f.key] as string) || ''}
                  onChange={e => setConfig(prev => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  rows={f.rows}
                  className="w-full px-4 py-2.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A] resize-y"
                />
              ) : (
                <input
                  type="text"
                  value={(config[f.key] as string) || ''}
                  onChange={e => setConfig(prev => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder={f.placeholder}
                  className="w-full px-4 py-2.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A]"
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 text-center">
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-6 py-3 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors mx-auto"
          >
            <Sparkles size={16} />
            セミナーを設計する
          </button>
        </div>
      </div>
    </div>
  );
}
