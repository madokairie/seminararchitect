// セミナータイプ
export type SeminarType = 'webinar_90' | 'seminar_60' | 'briefing_30' | 'workshop_120';

export const SEMINAR_TYPE_META: Record<SeminarType, { label: string; icon: string; duration: number; description: string }> = {
  webinar_90: { label: '90分ウェビナー', icon: '🎥', duration: 90, description: 'オンライン販売セミナーの王道。価値提供→オファーの黄金構成' },
  seminar_60: { label: '60分セミナー', icon: '🎤', duration: 60, description: 'コンパクトに要点を伝える。説明会やフロントセミナーに' },
  briefing_30: { label: '30分説明会', icon: '📋', duration: 30, description: '商品説明に特化。既に興味を持っている見込客向け' },
  workshop_120: { label: '120分ワークショップ', icon: '✍️', duration: 120, description: '体験型。ワーク→気づき→オファーの流れ' },
};

// CTAタイプ
export type CtaType = 'screening_consultation' | 'direct_sales';

export const CTA_TYPE_META: Record<CtaType, { label: string; description: string }> = {
  screening_consultation: { label: '審査制個別相談', description: 'エントリーフォーム→審査→合格者のみ連絡→申込み' },
  direct_sales: { label: '直接販売', description: '決済ページで購入→即受講スタート' },
};

// まどか式 BLOCK構成（14ブロック）
export type BlockType =
  | 'block_01_opening'
  | 'block_02_story'
  | 'block_03_education'
  | 'block_04_transition'
  | 'block_05_product_reveal'
  | 'block_06_product_detail'
  | 'block_07_bonuses'
  | 'block_08_social_proof'
  | 'block_09_pricing'
  | 'block_10_roi'
  | 'block_11_qa'
  | 'block_12_urgency'
  | 'block_13_cta'
  | 'block_14_closing';

export const BLOCK_META: Record<BlockType, { label: string; icon: string; description: string; part: 1 | 2; slideRange: string }> = {
  block_01_opening: { label: 'BLOCK 1：オープニング', icon: '🎬', description: '自分ごとモードへの切り替え（タイトル・ルール・チェックシート・問題提起）', part: 1, slideRange: '約15枚' },
  block_02_story: { label: 'BLOCK 2：ストーリーパート', icon: '📖', description: '講師の権威性確立＋受講生事例（Before→After・ロードマップ）', part: 1, slideRange: '約15枚' },
  block_03_education: { label: 'BLOCK 3：教育パート', icon: '🎓', description: '具体的ノウハウ提供・必要性の喚起（3〜5つの学び）', part: 1, slideRange: '約30〜45枚' },
  block_04_transition: { label: 'BLOCK 4：トランジション', icon: '🌉', description: '前半→後半への橋渡し（「でも一人では難しい」→商品への期待）', part: 1, slideRange: '約2枚' },
  block_05_product_reveal: { label: 'BLOCK 5：商品発表', icon: '✨', description: '想い・趣旨の共有（なぜ作ったか・参加者への評価・得られること）', part: 2, slideRange: '約10枚' },
  block_06_product_detail: { label: 'BLOCK 6：商品詳細', icon: '📦', description: 'カリキュラム・サポート体制・受講後の流れ', part: 2, slideRange: '約15枚' },
  block_07_bonuses: { label: 'BLOCK 7：特典の提示', icon: '🎁', description: '価値の積み上げ（各特典の金額換算・大型特典の展開）', part: 2, slideRange: '約15枚' },
  block_08_social_proof: { label: 'BLOCK 8：受講生実績', icon: '🏆', description: '社会的証明（8〜10名のBefore→After・再現性の証明）', part: 2, slideRange: '約10枚' },
  block_09_pricing: { label: 'BLOCK 9：価格発表', icon: '💰', description: '価値の再構築（想定価格→通常価格→特別価格のアンカリング）', part: 2, slideRange: '約10枚' },
  block_10_roi: { label: 'BLOCK 10：投資回収', icon: '📊', description: 'シミュレーション（コストカット・売上UP・時間価値の計算）', part: 2, slideRange: '約5枚' },
  block_11_qa: { label: 'BLOCK 11：不安の払拭', icon: '❓', description: 'Q&A（よくある質問8〜10個で全ての不安を解消）', part: 2, slideRange: '約10枚' },
  block_12_urgency: { label: 'BLOCK 12：緊急性の創出', icon: '⏰', description: '限定性・審査制・定員制限で「今決める」構造を作る', part: 2, slideRange: '約5枚' },
  block_13_cta: { label: 'BLOCK 13：最終CTA', icon: '🎯', description: '申込フロー説明・最終メッセージ・QRコード', part: 2, slideRange: '約5枚' },
  block_14_closing: { label: 'BLOCK 14：クロージング', icon: '🙏', description: '講座ルール・コミュニティ紹介・感謝メッセージ', part: 2, slideRange: '約5枚' },
};

// セミナータイプごとのデフォルトBLOCK構成
export const DEFAULT_BLOCKS: Record<SeminarType, { block: BlockType; defaultMinutes: number }[]> = {
  webinar_90: [
    { block: 'block_01_opening', defaultMinutes: 12 },
    { block: 'block_02_story', defaultMinutes: 10 },
    { block: 'block_03_education', defaultMinutes: 20 },
    { block: 'block_04_transition', defaultMinutes: 2 },
    { block: 'block_05_product_reveal', defaultMinutes: 8 },
    { block: 'block_06_product_detail', defaultMinutes: 10 },
    { block: 'block_07_bonuses', defaultMinutes: 6 },
    { block: 'block_08_social_proof', defaultMinutes: 5 },
    { block: 'block_09_pricing', defaultMinutes: 5 },
    { block: 'block_10_roi', defaultMinutes: 3 },
    { block: 'block_11_qa', defaultMinutes: 3 },
    { block: 'block_12_urgency', defaultMinutes: 2 },
    { block: 'block_13_cta', defaultMinutes: 2 },
    { block: 'block_14_closing', defaultMinutes: 2 },
  ],
  seminar_60: [
    { block: 'block_01_opening', defaultMinutes: 8 },
    { block: 'block_02_story', defaultMinutes: 7 },
    { block: 'block_03_education', defaultMinutes: 15 },
    { block: 'block_04_transition', defaultMinutes: 1 },
    { block: 'block_05_product_reveal', defaultMinutes: 5 },
    { block: 'block_06_product_detail', defaultMinutes: 7 },
    { block: 'block_07_bonuses', defaultMinutes: 4 },
    { block: 'block_08_social_proof', defaultMinutes: 3 },
    { block: 'block_09_pricing', defaultMinutes: 3 },
    { block: 'block_10_roi', defaultMinutes: 2 },
    { block: 'block_11_qa', defaultMinutes: 2 },
    { block: 'block_12_urgency', defaultMinutes: 1 },
    { block: 'block_13_cta', defaultMinutes: 1 },
    { block: 'block_14_closing', defaultMinutes: 1 },
  ],
  briefing_30: [
    { block: 'block_01_opening', defaultMinutes: 3 },
    { block: 'block_02_story', defaultMinutes: 3 },
    { block: 'block_04_transition', defaultMinutes: 1 },
    { block: 'block_05_product_reveal', defaultMinutes: 5 },
    { block: 'block_06_product_detail', defaultMinutes: 5 },
    { block: 'block_07_bonuses', defaultMinutes: 3 },
    { block: 'block_09_pricing', defaultMinutes: 3 },
    { block: 'block_12_urgency', defaultMinutes: 2 },
    { block: 'block_13_cta', defaultMinutes: 3 },
    { block: 'block_14_closing', defaultMinutes: 2 },
  ],
  workshop_120: [
    { block: 'block_01_opening', defaultMinutes: 15 },
    { block: 'block_02_story', defaultMinutes: 12 },
    { block: 'block_03_education', defaultMinutes: 30 },
    { block: 'block_04_transition', defaultMinutes: 2 },
    { block: 'block_05_product_reveal', defaultMinutes: 10 },
    { block: 'block_06_product_detail', defaultMinutes: 12 },
    { block: 'block_07_bonuses', defaultMinutes: 8 },
    { block: 'block_08_social_proof', defaultMinutes: 7 },
    { block: 'block_09_pricing', defaultMinutes: 7 },
    { block: 'block_10_roi', defaultMinutes: 4 },
    { block: 'block_11_qa', defaultMinutes: 5 },
    { block: 'block_12_urgency', defaultMinutes: 3 },
    { block: 'block_13_cta', defaultMinutes: 3 },
    { block: 'block_14_closing', defaultMinutes: 2 },
  ],
};

// スライド（まどか式：目的・内容・トーク・ビジュアル・カスタマイズヒント・デザイントーン）
export interface SeminarSlide {
  id: string;
  blockType: BlockType;
  slideNumber: number;
  title: string;
  purpose: string;         // スライドの目的・狙い
  content: string;         // スライドに載せる内容（メインメッセージ・サブテキスト・箇条書き）
  talkScript: string;      // トークスクリプト（話し方レベルで具体的に）
  visualDirection: string;  // ビジュアルの方向性
  customizationHints: string; // カスタマイズのヒント
  designTone: string;       // デザイントーン
  notes: string;            // 演出メモ（間の取り方、声のトーン）
}

// セクション（BLOCK単位）
export interface SeminarSection {
  id: string;
  blockType: BlockType;
  duration: number;  // 分
  slides: SeminarSlide[];
  generated: boolean;
}

// セミナー設定
export interface SeminarConfig {
  seminarTitle: string;
  seminarType: SeminarType;
  ctaType: CtaType;
  target: string;
  targetPain: string;
  targetChecklist: string;   // チェックシート用の悩みリスト
  goal: string;
  idealFuture: string;       // 理想の未来
  negativeFuture: string;    // 放置した場合のネガティブな未来
  productName: string;
  productPrice: string;
  productSpecialPrice: string; // セミナー限定特別価格
  productEstimatedValue: string; // 想定価値
  productDescription: string;
  productBenefits: string;
  productCurriculum: string;  // カリキュラム詳細
  productSupport: string;     // サポート体制
  bonusDetails: string;       // 特典詳細（各特典の名称と金額換算）
  speakerProfile: string;
  speakerStory: string;       // 講師のBefore→Afterストーリー
  socialProof: string;
  studentCases: string;       // 受講生事例（Before→After）
  faqItems: string;           // よくある質問と回答
  urgencyDetails: string;     // 緊急性・限定性の詳細
  // ブランドデザイン設定
  brandPrimaryColor: string;    // メインカラー（例: #B8975A）
  brandSecondaryColor: string;  // サブカラー（例: #1A1A1A）
  brandAccentColor: string;     // アクセントカラー（例: #C8956C）
  brandFontStyle: string;       // フォントスタイル（例: 高級感・エレガント、カジュアル・ポップ）
  brandDesignNotes: string;     // デザイン補足（例: ピンク×ゴールドの配色、洗練された雰囲気）
  rawMaterial: string;
  // LP Builderインポート
  importedFromLpBuilder?: boolean;
  lpProjectName?: string;
}

// セミナー成果
export interface SeminarResult {
  eventDate: string;
  attendees: number;
  conversions: number;
  conversionRate: number;
  revenue: number;
  goodPoints: string;
  improvements: string;
  feedback: string;
}

// プロジェクト
export interface SeminarProject {
  id: string;
  name: string;
  config: SeminarConfig;
  sections: SeminarSection[];
  exportPrompt?: string;
  result?: SeminarResult;
  createdAt: string;
  updatedAt: string;
}

// 後方互換性のためのエイリアス（既存コードで SectionType / SECTION_META を参照している場合用）
export type SectionType = BlockType;
export const SECTION_META = BLOCK_META;
