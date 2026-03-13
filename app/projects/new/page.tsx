'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Sparkles, Import, ChevronDown, ChevronUp, MessageCircle, FileText, Send, Loader2 } from 'lucide-react';
import {
  SeminarType, SEMINAR_TYPE_META, SeminarConfig, CtaType, CTA_TYPE_META,
  DEFAULT_BLOCKS, SeminarSection,
} from '@/app/lib/types';
import { saveProject, getLpBuilderProjects } from '@/app/lib/store';
import { INDUSTRY_TEMPLATES, IndustryTemplate } from '@/app/lib/industry-templates';

type InputMode = 'form' | 'hearing';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function NewProjectPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [seminarType, setSeminarType] = useState<SeminarType>('webinar_90');
  const [ctaType, setCtaType] = useState<CtaType>('screening_consultation');
  const [showLpImport, setShowLpImport] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [lpProjects, setLpProjects] = useState<{ id: string; name: string; concept: Record<string, string> }[]>([]);

  // Hearing wizard state
  const [inputMode, setInputMode] = useState<InputMode>('form');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [hearingProgress, setHearingProgress] = useState(0);
  const [isHearingComplete, setIsHearingComplete] = useState(false);
  const [hearingInitialized, setHearingInitialized] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);

  const [config, setConfig] = useState<Partial<SeminarConfig>>({
    seminarTitle: '',
    seminarType: 'webinar_90',
    ctaType: 'screening_consultation',
    target: '',
    targetPain: '',
    targetChecklist: '',
    goal: '講座への申込み',
    idealFuture: '',
    negativeFuture: '',
    productName: '',
    productPrice: '',
    productSpecialPrice: '',
    productEstimatedValue: '',
    productDescription: '',
    productBenefits: '',
    productCurriculum: '',
    productSupport: '',
    bonusDetails: '',
    speakerProfile: '',
    speakerStory: '',
    socialProof: '',
    studentCases: '',
    faqItems: '',
    urgencyDetails: '',
    brandPrimaryColor: '',
    brandSecondaryColor: '',
    brandAccentColor: '',
    brandFontStyle: '',
    brandDesignNotes: '',
    rawMaterial: '',
  });

  useEffect(() => {
    setLpProjects(getLpBuilderProjects());
  }, []);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Send message to hearing wizard API
  const sendHearingMessage = useCallback(async (messages: ChatMessage[]) => {
    setIsSending(true);
    try {
      const res = await fetch('/api/hearing-wizard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          currentConfig: config,
        }),
      });
      if (!res.ok) throw new Error('API error');
      const data = await res.json();

      setChatMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
      setHearingProgress(data.progress ?? 0);
      setIsHearingComplete(data.isComplete ?? false);

      if (data.updatedConfig) {
        setConfig(prev => ({ ...prev, ...data.updatedConfig }));
        // Auto-fill name from seminarTitle if available
        if (data.updatedConfig.seminarTitle && !name) {
          setName(data.updatedConfig.seminarTitle);
        }
        if (data.updatedConfig.seminarType) {
          setSeminarType(data.updatedConfig.seminarType);
        }
        if (data.updatedConfig.ctaType) {
          setCtaType(data.updatedConfig.ctaType);
        }
      }
    } catch {
      setChatMessages(prev => [
        ...prev,
        { role: 'assistant', content: '申し訳ありません、エラーが発生しました。もう一度お試しください。' },
      ]);
    } finally {
      setIsSending(false);
    }
  }, [config, name]);

  // Initialize hearing mode with first question
  useEffect(() => {
    if (inputMode === 'hearing' && !hearingInitialized) {
      setHearingInitialized(true);
      sendHearingMessage([]);
    }
  }, [inputMode, hearingInitialized, sendHearingMessage]);

  const handleSendChat = async () => {
    const text = chatInput.trim();
    if (!text || isSending) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const updatedMessages = [...chatMessages, userMessage];
    setChatMessages(updatedMessages);
    setChatInput('');
    await sendHearingMessage(updatedMessages);
    chatInputRef.current?.focus();
  };

  const handleChatKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
    }
  };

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

  const handleTemplateSelect = (template: IndustryTemplate | null) => {
    if (template === null) {
      setSelectedTemplate(null);
      return;
    }
    setSelectedTemplate(template.id);
    setConfig(prev => ({
      ...prev,
      ...template.preset,
    }));
  };

  const handleCreate = () => {
    if (!name.trim()) { alert('セミナー名を入力してください'); return; }

    const sections: SeminarSection[] = DEFAULT_BLOCKS[seminarType].map(s => ({
      id: crypto.randomUUID(),
      blockType: s.block,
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
        ctaType,
      } as SeminarConfig,
      sections,
    });

    router.push(`/projects/${project.id}`);
  };

  const basicFields: { key: keyof SeminarConfig; label: string; placeholder: string; rows?: number; required?: boolean }[] = [
    { key: 'target', label: 'ターゲット', placeholder: '例: 40代女性起業家、副業でオンラインビジネスを始めたい会社員', required: true },
    { key: 'targetPain', label: 'ターゲットの悩み・課題', placeholder: '例: 集客に苦戦している、売上が安定しない、何をすればいいかわからない', rows: 3 },
    { key: 'targetChecklist', label: 'チェックシート用の悩み（8〜10項目）', placeholder: '1行1項目で記入\n例:\n集客のやり方がわからない\nSNSの投稿が続かない\n月商30万円の壁を越えられない\nローンチのやり方がわからない\n自分の強みが見つからない', rows: 5 },
    { key: 'idealFuture', label: '理想の未来', placeholder: '例: 月商100万円を安定的に達成し、時間と場所に縛られない働き方を実現', rows: 2 },
    { key: 'negativeFuture', label: '放置した場合のネガティブな未来', placeholder: '例: このまま我流を続けて売上が伸び悩み、体力的にも限界が来る', rows: 2 },
    { key: 'goal', label: 'セミナーのゴール', placeholder: '例: 講座への申込み、個別相談の予約、LINE登録' },
    { key: 'productName', label: '商品・サービス名', placeholder: '例: プロモーター養成講座' },
    { key: 'productPrice', label: '通常価格', placeholder: '例: 498,000円（税込）' },
    { key: 'productSpecialPrice', label: 'セミナー限定 特別価格', placeholder: '例: 298,000円（税込）' },
    { key: 'productDescription', label: '商品・サービスの概要', placeholder: '例: 6ヶ月間のオンライン講座。ローンチの企画から実行まで一気通貫で学べる', rows: 3 },
    { key: 'speakerProfile', label: '登壇者プロフィール', placeholder: '例: 入江円香。起業コンサルタント。累計1000名以上を支援。業界歴15年', rows: 3 },
    { key: 'speakerStory', label: '講師のBefore→Afterストーリー', placeholder: '例:\nBefore: 月商30万円で頭打ち、毎日12時間労働\n転機: ○○メソッドに出会い仕組み化\nAfter: 月商300万円、稼働月3時間のみ', rows: 4 },
    { key: 'socialProof', label: '実績・お客様の声', placeholder: '例: 受講生累計1,234名、成約率平均23.5%、受講生の声「月商100万円達成」', rows: 4 },
  ];

  const advancedFields: { key: keyof SeminarConfig; label: string; placeholder: string; rows?: number }[] = [
    { key: 'brandPrimaryColor', label: 'メインカラー', placeholder: '例: #B8975A（ゴールド）、#E8748C（ピンク）、#2B5F8A（ネイビー）' },
    { key: 'brandSecondaryColor', label: 'サブカラー', placeholder: '例: #1A1A1A（ブラック）、#F5F3F0（クリーム）' },
    { key: 'brandAccentColor', label: 'アクセントカラー', placeholder: '例: #C8956C（コッパー）、#D4AF37（ゴールド）' },
    { key: 'brandFontStyle', label: 'フォントスタイル', placeholder: '例: 高級感・エレガント、カジュアル・ポップ、シンプル・モダン' },
    { key: 'brandDesignNotes', label: 'デザインの方向性', placeholder: '例: ピンク×ゴールド×クリームの配色で女性向けの華やかな雰囲気。ゴールドフレーム、洗練された背景', rows: 3 },
    { key: 'productEstimatedValue', label: '想定価値（合計額）', placeholder: '例: 1,980,000円相当' },
    { key: 'productCurriculum', label: 'カリキュラム詳細', placeholder: '各カリキュラムの名称と内容を記入\n例:\n第1章 コンセプト設計 — ターゲット×強み×商品の掛け算\n第2章 集客動線構築 — SNS→LINE→セミナーの流れ\n第3章 セミナー設計 — 成約率を最大化する構成', rows: 5 },
    { key: 'productSupport', label: 'サポート体制', placeholder: '例:\n・週1回のグループコンサル\n・個別チャットサポート（48時間以内返信）\n・会員サイトの動画コンテンツ見放題\n・月1回のオフ会/勉強会', rows: 4 },
    { key: 'bonusDetails', label: '特典詳細（名称と金額換算）', placeholder: '例:\n特典1: ローンチテンプレート集（通常50,000円相当）\n特典2: コピーライティング添削3回（通常90,000円相当）\n特典3: 成約率UP戦略マニュアル（通常30,000円相当）', rows: 5 },
    { key: 'studentCases', label: '受講生事例（Before→After）', placeholder: '1人ずつ記入\n例:\n田中さん(40代主婦): Before月商5万円→After月商80万円(3ヶ月)\n佐藤さん(30代会社員): Before副業ゼロ→After月商30万円(2ヶ月)\n山田さん(50代経営者): Before年商1200万→After年商3600万(6ヶ月)', rows: 6 },
    { key: 'faqItems', label: 'よくある質問と回答', placeholder: 'Q: パソコンが苦手でもできますか？\nA: はい、会員サイトに基本操作動画を完備。サポートチャットで即質問可能\n\nQ: 初心者でも大丈夫？\nA: 受講生の70%が初心者からスタートしています', rows: 6 },
    { key: 'urgencyDetails', label: '緊急性・限定性の詳細', placeholder: '例:\n・先着10名限定\n・本日23:59まで\n・次回募集は未定\n・この価格は今回限り', rows: 3 },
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
            <p className="text-xs text-[#888880] mt-0.5">まどか式14BLOCK構成で成約率最大化のセミナーを設計</p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="bg-white border border-[#E5E0D8] rounded-lg p-1.5 mb-6 flex">
          <button
            onClick={() => setInputMode('form')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-medium transition-all ${
              inputMode === 'form'
                ? 'bg-[#B8975A] text-white shadow-sm'
                : 'text-[#888880] hover:text-[#666660]'
            }`}
          >
            <FileText size={15} />
            フォーム入力
          </button>
          <button
            onClick={() => setInputMode('hearing')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-medium transition-all ${
              inputMode === 'hearing'
                ? 'bg-[#B8975A] text-white shadow-sm'
                : 'text-[#888880] hover:text-[#666660]'
            }`}
          >
            <MessageCircle size={15} />
            AIヒアリング
          </button>
        </div>

        {/* AI Hearing Mode */}
        {inputMode === 'hearing' && (
          <div className="space-y-4">
            {/* Progress Bar */}
            <div className="bg-white border border-[#E5E0D8] rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-[#888880]">ヒアリング進捗</span>
                <span className="text-xs font-medium text-[#B8975A]">{hearingProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#F0EDE8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#B8975A] rounded-full transition-all duration-500"
                  style={{ width: `${hearingProgress}%` }}
                />
              </div>
            </div>

            {/* Chat Messages */}
            <div className="bg-white border border-[#E5E0D8] rounded-lg overflow-hidden">
              <div className="h-[420px] overflow-y-auto p-5 space-y-4">
                {chatMessages.length === 0 && !isSending && (
                  <div className="flex items-center justify-center h-full text-sm text-[#888880]">
                    AIがセミナー設計に必要な情報をヒアリングします
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-[#B8975A] text-white rounded-br-md'
                          : 'bg-[#F5F4F0] text-[#1A1A1A] rounded-bl-md'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
                {isSending && (
                  <div className="flex justify-start">
                    <div className="bg-[#F5F4F0] rounded-2xl rounded-bl-md px-4 py-3">
                      <Loader2 size={16} className="animate-spin text-[#B8975A]" />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              <div className="border-t border-[#E5E0D8] p-3 flex items-end gap-2">
                <textarea
                  ref={chatInputRef}
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={handleChatKeyDown}
                  placeholder="回答を入力してください..."
                  rows={1}
                  className="flex-1 px-3 py-2 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A] resize-none"
                  style={{ maxHeight: '100px' }}
                  disabled={isSending}
                />
                <button
                  onClick={handleSendChat}
                  disabled={isSending || !chatInput.trim()}
                  className="px-3 py-2 bg-[#B8975A] text-white rounded-lg hover:bg-[#A6854D] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>

            {/* Switch to form / Start design buttons */}
            <div className="flex flex-col items-center gap-3 pt-2">
              {(isHearingComplete || hearingProgress >= 80) && (
                <button
                  onClick={handleCreate}
                  className="flex items-center gap-2 px-6 py-3 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors"
                >
                  <Sparkles size={16} />
                  セミナー設計を開始
                </button>
              )}
              <button
                onClick={() => setInputMode('form')}
                className="text-sm text-[#888880] hover:text-[#666660] underline underline-offset-2 transition-colors"
              >
                フォーム入力に切り替え
              </button>
              {hearingProgress > 0 && (
                <p className="text-xs text-[#AAAAAA]">
                  ヒアリング済みの内容はフォームに自動反映されます
                </p>
              )}
            </div>
          </div>
        )}

        {/* Form Mode */}
        {inputMode === 'form' && (<>

        {/* 業界テンプレート選択 */}
        <div className="bg-white border border-[#E5E0D8] rounded-lg p-5 mb-6">
          <label className="block text-sm font-medium mb-1">業界テンプレート</label>
          <p className="text-xs text-[#888880] mb-3">業界を選ぶと、ターゲット・悩み・FAQ等が自動で入力されます</p>
          {selectedTemplate && (
            <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#7B9E87]/10 text-[#7B9E87] rounded-full text-xs font-medium">
              <span>&#10003;</span> テンプレート適用済み
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <button
              onClick={() => handleTemplateSelect(null)}
              className={`text-left p-4 rounded-lg border transition-all ${
                selectedTemplate === null
                  ? 'border-[#B8975A] bg-[#B8975A]/5'
                  : 'border-[#E5E0D8] hover:border-[#D5D0C8]'
              }`}
            >
              <div className="text-lg mb-1">✏️</div>
              <div className="text-sm font-medium">テンプレートなし</div>
              <div className="text-xs text-[#888880] mt-1">自由入力</div>
            </button>
            {INDUSTRY_TEMPLATES.map(tpl => (
              <button
                key={tpl.id}
                onClick={() => handleTemplateSelect(tpl)}
                className={`text-left p-4 rounded-lg border transition-all ${
                  selectedTemplate === tpl.id
                    ? 'border-[#B8975A] bg-[#B8975A]/5'
                    : 'border-[#E5E0D8] hover:border-[#D5D0C8]'
                }`}
              >
                <div className="text-lg mb-1">{tpl.icon}</div>
                <div className="text-sm font-medium">{tpl.name}</div>
                <div className="text-xs text-[#888880] mt-1">{tpl.description}</div>
              </button>
            ))}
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

        {/* CTAタイプ選択 */}
        <div className="bg-white border border-[#E5E0D8] rounded-lg p-5 mb-6">
          <label className="block text-sm font-medium mb-3">CTAタイプ（申込方法）</label>
          <div className="grid grid-cols-2 gap-3">
            {(Object.entries(CTA_TYPE_META) as [CtaType, typeof CTA_TYPE_META[CtaType]][]).map(([type, meta]) => (
              <button
                key={type}
                onClick={() => { setCtaType(type as CtaType); setConfig(prev => ({ ...prev, ctaType: type })); }}
                className={`text-left p-4 rounded-lg border transition-all ${
                  ctaType === type
                    ? 'border-[#B8975A] bg-[#B8975A]/5'
                    : 'border-[#E5E0D8] hover:border-[#D5D0C8]'
                }`}
              >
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

        {/* 基本設定フィールド */}
        <div className="space-y-4">
          <div className="text-xs text-[#B8975A] tracking-[2px] uppercase font-medium">基本情報</div>
          {basicFields.map(f => (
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

        {/* 詳細設定 */}
        <div className="mt-6">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-sm font-medium text-[#888880] hover:text-[#666660] transition-colors mb-4"
          >
            {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {showAdvanced ? '詳細設定を閉じる' : '詳細設定を開く（カリキュラム・特典・受講生事例・FAQ等）'}
          </button>

          {showAdvanced && (
            <div className="space-y-4">
              <div className="text-xs text-[#B8975A] tracking-[2px] uppercase font-medium">詳細情報（入力するとAI生成の精度UP）</div>
              {advancedFields.map(f => (
                <div key={f.key} className="bg-white border border-[#E5E0D8] rounded-lg p-5">
                  <label className="block text-sm font-medium mb-2">{f.label}</label>
                  <textarea
                    value={(config[f.key] as string) || ''}
                    onChange={e => setConfig(prev => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    rows={f.rows}
                    className="w-full px-4 py-2.5 bg-[#FAFAF8] border border-[#E5E0D8] rounded-lg text-sm focus:outline-none focus:border-[#B8975A] resize-y"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 text-center">
          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-6 py-3 bg-[#B8975A] text-white rounded-lg text-sm font-medium hover:bg-[#A6854D] transition-colors mx-auto"
          >
            <Sparkles size={16} />
            まどか式セミナーを設計する
          </button>
          <p className="text-xs text-[#AAAAAA] mt-2">14BLOCK構成（80〜120枚）のスライド設計を開始します</p>
        </div>

        </>)}
      </div>
    </div>
  );
}
