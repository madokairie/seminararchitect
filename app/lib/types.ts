// セミナータイプ
export type SeminarType = 'webinar_90' | 'seminar_60' | 'briefing_30' | 'workshop_120';

export const SEMINAR_TYPE_META: Record<SeminarType, { label: string; icon: string; duration: number; description: string }> = {
  webinar_90: { label: '90分ウェビナー', icon: '🎥', duration: 90, description: 'オンライン販売セミナーの王道。価値提供→オファーの黄金構成' },
  seminar_60: { label: '60分セミナー', icon: '🎤', duration: 60, description: 'コンパクトに要点を伝える。説明会やフロントセミナーに' },
  briefing_30: { label: '30分説明会', icon: '📋', duration: 30, description: '商品説明に特化。既に興味を持っている見込客向け' },
  workshop_120: { label: '120分ワークショップ', icon: '✍️', duration: 120, description: '体験型。ワーク→気づき→オファーの流れ' },
};

// セミナーセクション
export type SectionType =
  | 'opening'
  | 'icebreak'
  | 'problem'
  | 'cause'
  | 'solution'
  | 'method'
  | 'proof'
  | 'product'
  | 'offer'
  | 'qa'
  | 'closing'
  | 'workshop';

export const SECTION_META: Record<SectionType, { label: string; icon: string; description: string }> = {
  opening: { label: 'オープニング', icon: '👋', description: '自己紹介・今日のゴール設定' },
  icebreak: { label: 'アイスブレイク・共感', icon: '🤝', description: '参加者の現状に寄り添い、信頼関係を築く' },
  problem: { label: '問題提起', icon: '⚡', description: 'なぜうまくいかないのか？課題を明確にする' },
  cause: { label: '原因の深掘り', icon: '🔍', description: '真の原因を示し「だから今までうまくいかなかった」と腑に落とす' },
  solution: { label: '解決の方向性', icon: '💡', description: '成功パターン・新しいアプローチを提示' },
  method: { label: 'メソッド紹介', icon: '📐', description: '具体的なノウハウ・フレームワーク・ステップを公開' },
  proof: { label: '実績・証拠', icon: '🏆', description: 'お客様の声、ビフォーアフター、実績データ' },
  product: { label: '商品紹介', icon: '📦', description: 'サービス内容、カリキュラム、サポート体制' },
  offer: { label: 'オファー', icon: '🎁', description: '価格、特典、保証、限定条件' },
  qa: { label: 'Q&A', icon: '❓', description: 'よくある質問への回答・不安解消' },
  closing: { label: 'クロージング', icon: '🎯', description: '行動喚起、申込み手順、最後のメッセージ' },
  workshop: { label: 'ワークタイム', icon: '✏️', description: '参加型ワーク・実践演習' },
};

// セミナータイプごとのデフォルトセクション構成
export const DEFAULT_SECTIONS: Record<SeminarType, { section: SectionType; defaultMinutes: number }[]> = {
  webinar_90: [
    { section: 'opening', defaultMinutes: 5 },
    { section: 'icebreak', defaultMinutes: 5 },
    { section: 'problem', defaultMinutes: 10 },
    { section: 'cause', defaultMinutes: 8 },
    { section: 'solution', defaultMinutes: 8 },
    { section: 'method', defaultMinutes: 20 },
    { section: 'proof', defaultMinutes: 8 },
    { section: 'product', defaultMinutes: 12 },
    { section: 'offer', defaultMinutes: 8 },
    { section: 'qa', defaultMinutes: 3 },
    { section: 'closing', defaultMinutes: 3 },
  ],
  seminar_60: [
    { section: 'opening', defaultMinutes: 3 },
    { section: 'icebreak', defaultMinutes: 5 },
    { section: 'problem', defaultMinutes: 8 },
    { section: 'solution', defaultMinutes: 8 },
    { section: 'method', defaultMinutes: 15 },
    { section: 'proof', defaultMinutes: 5 },
    { section: 'product', defaultMinutes: 8 },
    { section: 'offer', defaultMinutes: 5 },
    { section: 'closing', defaultMinutes: 3 },
  ],
  briefing_30: [
    { section: 'opening', defaultMinutes: 2 },
    { section: 'problem', defaultMinutes: 5 },
    { section: 'solution', defaultMinutes: 5 },
    { section: 'product', defaultMinutes: 10 },
    { section: 'offer', defaultMinutes: 5 },
    { section: 'closing', defaultMinutes: 3 },
  ],
  workshop_120: [
    { section: 'opening', defaultMinutes: 5 },
    { section: 'icebreak', defaultMinutes: 5 },
    { section: 'problem', defaultMinutes: 8 },
    { section: 'solution', defaultMinutes: 10 },
    { section: 'method', defaultMinutes: 15 },
    { section: 'workshop', defaultMinutes: 30 },
    { section: 'proof', defaultMinutes: 8 },
    { section: 'product', defaultMinutes: 15 },
    { section: 'offer', defaultMinutes: 10 },
    { section: 'qa', defaultMinutes: 7 },
    { section: 'closing', defaultMinutes: 7 },
  ],
};

// スライド
export interface SeminarSlide {
  id: string;
  sectionType: SectionType;
  slideNumber: number;
  title: string;
  content: string;        // スライドに載せる内容
  talkScript: string;     // トークスクリプト（話すこと）
  visualDirection: string; // ビジュアルの方向性
  notes: string;          // 演出メモ
}

// セクション
export interface SeminarSection {
  id: string;
  sectionType: SectionType;
  duration: number;  // 分
  slides: SeminarSlide[];
  generated: boolean;
}

// セミナー設定
export interface SeminarConfig {
  seminarTitle: string;
  seminarType: SeminarType;
  target: string;
  targetPain: string;
  goal: string;  // セミナーのゴール（申込み、LINE登録、etc）
  productName: string;
  productPrice: string;
  productDescription: string;
  productBenefits: string;
  speakerProfile: string;
  socialProof: string;
  rawMaterial: string;
  // LP Builderインポート
  importedFromLpBuilder?: boolean;
  lpProjectName?: string;
}

// プロジェクト
export interface SeminarProject {
  id: string;
  name: string;
  config: SeminarConfig;
  sections: SeminarSection[];
  exportPrompt?: string;
  createdAt: string;
  updatedAt: string;
}
