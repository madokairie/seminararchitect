import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300; // 5 minutes - Claude API can take 60-120 seconds

const client = new Anthropic();

// まどか式BLOCK別のテンプレートガイド
const BLOCK_GUIDES: Record<string, string> = {
  block_01_opening: `【BLOCK 1：オープニング ～自分ごとモードへの切り替え～】約15枚

このBLOCKの心理設計：
① タイトルスライド（第一印象で「今日は特別」と認識させる）
② 感謝と時間価値の認識（参加者の時間が貴重であることを認識させる）
③ 参加ルール前置き（成果のためのルール説明）
④ ルール1：当事者意識で聞く（最重要：「自分ごと」で聞く姿勢）
⑤ ルール2：メモは最小限（集中して聞くことが最重要）
⑥ ルール3：録音・録画禁止（特別感の演出）
⑦ ルール4：集中できる環境（ながら視聴排除）
⑧ ルールまとめ（4つのルールを再確認し約束させる）
⑨ チェックシート導入（「今の状態を確認しましょう」）
⑩⑪ チェックシート1・2（悩み5項目×2枚＝計8〜10項目）
⑫ 問題提起：このままでは…（変化の必要性）
⑬ 問題の本質：才能でも努力でもなく「知っているかどうか」
⑭ 放置した未来（ネガティブシナリオ5〜7項目）
⑮ 解決への導入（「このセミナーで全て変わります」）

重要ポイント：
- チェックシートの項目はヒアリング内容から具体的に作成
- 必ず「あなたのせいではない」メッセージで希望を持たせる
- ネガティブ→ポジティブの感情の振れ幅を意識`,

  block_02_story: `【BLOCK 2：ストーリーパート ～講師の権威性確立＋受講生事例～】約15枚

このBLOCKの心理設計：
⑯ トランジション：「本題の前に…」（ストーリーへの導入）
⑰ 意外性の提示：「実はこんな人」（ギャップで親近感）
⑱ Beforeの苦悩：当時の悩み（参加者と同じ悩み、必ず数字と感情）
⑲ 転機：ロードマップ形式（4〜6ステップでBefore→Afterを一気に語る）
⑳ Afterの圧倒的成果：実績（必ず数字で明示、5〜8項目）
㉑ 意外な事実：「実は○○のみ」（実績と少ない労力のギャップ）
㉒ 秘密の公開：仕組みの威力（「月3時間のみ」など具体的労力）
㉓ 結論：「あなたにも可能」（再現性を強調）
㉔〜㉚ 受講生事例×7名程度（各1枚、Before→After、数字と感情）
  - 内訳：初心者成功×2、経験者飛躍×2、多様な属性×3
㉛ 成果の共通点（「偶然ではない、再現性がある」）

重要ポイント：
- 講師ストーリーは3枚以内でテンポよく
- 受講生事例は属性のバリエーションを意識
- 1人30秒程度、テンポよく。Before→Afterは必ず数字付き`,

  block_03_education: `【BLOCK 3：教育パート ～具体的ノウハウ・必要性の喚起～】約30〜45枚

このBLOCKの心理設計：
まず「今日のセミナーの全体像」（3〜5つの柱を提示）
その後、各学びごとに以下の構成を繰り返す（通常3〜5個の学び、各10〜15枚）：

各学びの構成：
① 学びの導入（なぜ重要か）
② 問題提起（多くの人が間違えていること）
③ 原因分析（図解で構造的に説明）
④ 解決策の提示（本当はこうすべき）
⑤〜⑧ 解決策の詳細（3〜4枚、1ステップ1枚）
⑨ 具体例・事例（Before→After、数字と感情）
⑩ よくある間違い・注意点（3〜5項目）
⑪ ワーク/質問（参加者に考えさせる）
⑫ 学びのまとめ（3ポイントに整理）

最後に「教育パートの総まとめ」（前半の学びを総復習し価値を再確認）

重要ポイント：
- 学びのタイトルは動詞で始めると魅力的（「〇〇する」「△△を選ぶ」）
- 図解は必須（言葉だけでは伝わらない）
- 実践可能なレベルまで具体的にする
- 前半で十分な価値提供をすることが後半のセールスの成功を決める`,

  block_04_transition: `【BLOCK 4：トランジション ～前半→後半への橋渡し～】約2枚

このBLOCKの心理設計：
① 「でも…これを一人で実践/構築するのは大変です」
  - 挫折理由を3つ提示（時間がない、知識が足りない、サポートがない）
  - 共感しながら次への期待を作る
② 「だから、その『全て』を解決する環境を用意しました」
  - 「ここからが本当の本題です」
  - トーンを明確に変える（前半：教育 → 後半：セールス）

重要ポイント：
- ここが第1部（価値提供）と第2部（セールス）の分岐点
- 短くインパクトのあるスライドで切り替え`,

  block_05_product_reveal: `【BLOCK 5：商品発表 ～想い・趣旨の共有～】約10枚

このBLOCKの心理設計：
① 第2部の開始（「セミナー参加者限定の特別なご案内」ダークネイビー×ゴールド）
② 問題の再確認（前半のチェックシートの悩みを再提示＋理想の未来）
③ 実績の提示（商品の信頼性を数字で証明）
④ なぜこの商品を作ったのか（ストーリーテリング）
⑤ 商品の趣旨・想い（「皆さんは優秀、正しい方法を知らないだけ」）
⑥ 講師の覚悟（「全力でコミットする」覚悟）
⑦ 参加者への評価（「あなたは相当優秀です」自信を持たせる）
⑧ 商品で得られること（10〜15項目のベネフィットリスト）
⑨ 成果にコミットした環境（「ただの講座ではない」差別化）

重要ポイント：
- 感情を込めた語りが重要
- 「あなたのために作った」を強調
- ベネフィットは「〇〇ができる」「△△がわかる」形式で`,

  block_06_product_detail: `【BLOCK 6：商品詳細 ～カリキュラム・サポート体制～】約15枚

このBLOCKの心理設計：
① "Everything is done for you"（「99%は準備済み。行動するだけ」）
② 講座の特徴（3つの柱：実践可能・個別最適化・自走可能）
③ 講座のゴール（具体的な達成目標と期間）
④ 担当講師の紹介（権威性の再確認）
⑤ 講師の経歴・実績詳細（5〜8項目、数字で明示）
⑥ 講座の特徴まとめ（4つの柱で再整理）
⑦ 受講後の流れ（タイムライン図：1週間→30日→60日）
⑧ サポート体制の全体像（3〜5つのサポート）
⑨〜⑮ カリキュラム詳細（各カリキュラム1枚、7〜10枚）
⑯ 会員サイト利用権の詳細
⑰〜⑲ 会員サイトの具体的コンテンツ紹介（3〜5枚）
⑳ 会員サイトの永続利用
㉑〜㉓ コミュニティ・チャットの詳細（3〜5枚）
㉔ 人気コンテンツの紹介

重要ポイント：
- カリキュラムは「なぜ必要か」「何を学ぶか」「どうなるか」の3要素
- 「行動するだけ」の簡単さを繰り返し強調
- サポートの充実度で「一人じゃない」安心感`,

  block_07_bonuses: `【BLOCK 7：特典の提示 ～価値の積み上げ～】約15枚

このBLOCKの心理設計：
① 特典の導入（「さらに…！○大特典をご用意！」華やかに）
②〜⑬ 特典の詳細（各特典1枚、10〜12枚）
  - 各特典に必ず「通常○○円相当」の金額換算
  - テンプレート系、ツール系、ノウハウ系、添削系、限定価格系
⑭ 大型特典の展開（特典の中にさらに多数コンテンツがある場合）
⑮ 大型特典の各コンテンツ詳細

重要ポイント：
- 各特典は必ず金額換算（価値の積み上げ）
- 1つずつ丁寧に、テンポよく
- 「これだけでも○○円の価値」を繰り返す`,

  block_08_social_proof: `【BLOCK 8：受講生実績 ～社会的証明～】約10枚

このBLOCKの心理設計：
① 受講生実績の導入
②〜⑨ 受講生実績×8〜10名（各1枚、Before→After）
  - 受講生名・具体的悩み/数字→具体的成果/数字→期間→感想
  - 多様な属性（初心者/経験者、年齢、業種、性別）
  - 1人15〜30秒でテンポよく
⑩ 成果のパターン分析（「初心者でも経験者でも再現性がある」）

重要ポイント：
- 顔写真・実名があれば最高（信頼性UP）
- 数字と感情の両方を含める
- ターゲットが「自分に近い」と思える人を含める`,

  block_09_pricing: `【BLOCK 9：価格発表 ～価値の再構築～】約10枚

このBLOCKの心理設計：
① 講座内容のおさらい（価格発表前に全内容を総復習→価値再確認）
② 想定価格の提示（内訳を詳細に見せ、合計○○円相当のアンカリング）
③ 商品の希少性・権威性（「業界No.1」「唯一無二」）
④ 通常価格の発表（「通常価格は…○○円です」落ち着いて）
⑤ 価格の再検討（「にしようと思ってました。でも…」）
⑥ 講座への想い（値下げ理由を感情的に）
⑦ 特別価格の発表（「セミナー参加者限定○○円！」ゴールド×赤）
⑧ さらに追加特典の予告（該当する場合）
⑨〜⑩ 追加特典の詳細（該当する場合）

重要ポイント：
- 想定価格→通常価格→特別価格の3段アンカリングが鍵
- 値下げ理由は「想い」で語る（感情的な理由）
- 割引額・割引率を明確に表示`,

  block_10_roi: `【BLOCK 10：投資回収シミュレーション】約5枚

このBLOCKの心理設計：
① 投資回収の前置き（「最大の心配は回収できるかどうか」共感）
②〜④ シミュレーション（以下3パターンから商品に適したものを選択）：
  - コストカット型：現状のコスト合計 vs 導入後のコスト
  - 売上UP型：現状 vs 導入後の売上増加額
  - 時間価値型：削減時間×時給＝月額換算
⑤ 機会損失の提示（「1ヶ月遅れると○○円の損失」）

重要ポイント：
- 具体的な数字で説得力を持たせる
- 「○ヶ月で回収可能」を明確に
- 時間損失を金額換算する`,

  block_11_qa: `【BLOCK 11：不安の払拭 ～Q&A～】約10枚

このBLOCKの心理設計：
① Q&Aの導入
②〜⑩ よくある質問×8〜10個（各1枚、Q&A形式）
  典型的な質問：
  Q1：自分には使えないのでは？
  Q2：今はタイミングが…
  Q3：本当に成果が出ますか？
  Q4：時間がなくて…
  Q5：パソコンが苦手でも？
  Q6：分割払いは可能ですか？
  Q7：初心者でも大丈夫？
  Q8：サポートはどのくらい？
  Q9：返金保証は？（該当する場合）
  Q10：本当に信頼していいの？

重要ポイント：
- 1つずつ丁寧に不安を完全に消す
- 証拠があれば含める
- 回答は具体的に`,

  block_12_urgency: `【BLOCK 12：緊急性の創出】約5枚

このBLOCKの心理設計：
① 限定性の提示（3つの限定：人数・期間・価格）
② 審査制の説明（CTAが審査制の場合：「誰でも参加できるわけではない」）
③ NG例の提示（CTAが審査制の場合：「参加できない方」で希少性UP）
④ 定員の制限（「定員に達したら即募集停止」）

重要ポイント：
- 嘘はつかない（本当に限定であることが重要）
- 毅然とした態度で伝える
- 審査制の場合は特に「本気の人だけ」を強調`,

  block_13_cta: `【BLOCK 13：最終CTA】約5枚

このBLOCKの心理設計：
① CTAの導入（「参加をご希望される方は○○にてお申し込みください」）
② 申込フローの説明
  - パターンA（審査制個別相談）：フォーム回答→審査→合格連絡→申込→会員サイト
  - パターンB（直接販売）：決済→完了メール→会員サイト→受講開始
③ 審査基準の提示（審査制の場合：「厳正な審査、合格者のみ連絡」）
④ 最終メッセージ（「決断する人から、人生は動き出す」感情を込めて）
⑤ 申込リンク・QRコード（大きく表示）

重要ポイント：
- CTAタイプに応じてフローを変更
- 申込方法を明確にし迷わせない
- 最終メッセージは感情を込めて力強く`,

  block_14_closing: `【BLOCK 14：クロージング ～講座ルール・感謝～】約5枚

このBLOCKの心理設計：
① 講座のルール説明（5項目程度、厳しめで真剣度UP）
② コミュニティ紹介（該当する場合：オフ会の写真、温かさ）
③ 最後の一押し（「あなたの"これから"を見直す時間になりましたか？」）
④ 感謝のメッセージ（「ここまで聞いてくださりありがとうございました」）
⑤ 再度CTA（QRコード再表示）

重要ポイント：
- ルールで真剣度を高める
- コミュニティの温かさで安心感
- 感謝と最後の行動促進`,
};

export async function POST(req: NextRequest) {
  try {
    const { config, blockType, blockLabel, duration, previousBlocks, pastResults, variationType, slideRangeStart, slideRangeEnd, totalExpectedSlides } = await req.json() as {
      config: Record<string, string>;
      blockType: string;
      blockLabel: string;
      duration: number;
      previousBlocks?: Array<{
        blockType: string;
        blockLabel: string;
        slideSummaries: Array<{ title: string; mainMessage: string }>;
      }>;
      pastResults?: Array<{
        projectName: string;
        result: {
          conversionRate: number;
          attendees: number;
          goodPoints: string;
          improvements: string;
        };
      }>;
      variationType?: 'standard' | 'emotional' | 'data_driven';
      slideRangeStart?: number; // e.g. 1
      slideRangeEnd?: number;   // e.g. 8
      totalExpectedSlides?: number; // e.g. 15
    };

    const blockGuide = BLOCK_GUIDES[blockType] || '';
    const ctaType = config.ctaType || 'screening_consultation';

    // Variation type instruction
    const variationInstructions: Record<string, string> = {
      standard: '王道の構成で作成してください。',
      emotional: '感情・ストーリー・共感を重視した構成にしてください。参加者の心に響く言葉選びと感情の起伏を意識してください。',
      data_driven: 'データ・数字・ロジック・実績を重視した構成にしてください。具体的な数字、統計、根拠を多用してください。',
    };
    const variationInstruction = variationType ? variationInstructions[variationType] || '' : '';

    // Build previous blocks context string
    let previousBlocksContext = '';
    if (previousBlocks && previousBlocks.length > 0) {
      const lines = previousBlocks.map(pb => {
        const slidesText = pb.slideSummaries
          .map(sl => `- スライド: ${sl.title} — ${sl.mainMessage}`)
          .join('\n');
        return `[${pb.blockLabel}]:\n${slidesText}`;
      }).join('\n\n');
      previousBlocksContext = `\n\n===生成済みBLOCKの内容（一貫性を保つために参照してください）===\n${lines}\n===ここまで===`;
    }

    // Build past results context string
    let pastResultsContext = '';
    if (pastResults && pastResults.length > 0) {
      const lines = pastResults.map(pr =>
        `・${pr.projectName}: 成約率${pr.result.conversionRate}%、参加者${pr.result.attendees}名\n  良かった点: ${pr.result.goodPoints}\n  改善点: ${pr.result.improvements}`
      ).join('\n');
      pastResultsContext = `\n\n===過去のセミナー成果（参考にしてください）===\n${lines}\n===ここまで===`;
    }

    // Calculate appropriate max_tokens based on slide range
    const slidesToGenerate = (slideRangeStart && slideRangeEnd)
      ? (slideRangeEnd - slideRangeStart + 1)
      : 15; // default assumption
    const maxTokens = Math.min(24000, Math.max(4000, slidesToGenerate * 1200));

    // Use streaming to avoid browser/proxy timeout on long responses
    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: maxTokens,
      system: `あなたは「まどか式プロダクトローンチセミナー」のスライド構成設計の専門家です。

## まどか式セミナーの基本思想

まどか式は、心理学ベースの8ステップ設計によるセミナースライド構成メソッドです。
全体は2部構成（第1部：価値提供・信頼構築 / 第2部：セールス）、14BLOCKで80〜120枚のスライドを設計します。

### 心理設計の8ステップ
1. **自分ごと化** — チェックシートで「これは自分のことだ」と認識させる
2. **問題の深掘り** — 放置した未来を見せ、変化の必要性を感じさせる
3. **希望の提示** — 「あなたのせいではない。知っているかどうか」で希望を持たせる
4. **権威性の確立** — 講師のBefore→After、受講生事例で「この人の話を聞く価値がある」
5. **価値の積み上げ** — ノウハウ提供→商品詳細→特典で価値を積み上げる
6. **社会的証明** — 多数の受講生実績で「自分にもできる」と確信させる
7. **価格アンカリング** — 想定価格→通常価格→特別価格の3段階で「お得」を最大化
8. **緊急性と行動促進** — 限定性・審査制で「今決める」構造を作る

### スライド設計ルール
- 各スライドは「1スライド1メッセージ」の原則
- 必ず「メインメッセージ」を1つ設定（参加者が覚えるべき1文）
- サブテキストは補足説明（2行以内）
- 箇条書きは1枚あたり3〜7項目（多すぎると読めない）
- 数字・データは必ず含める（「たくさん」ではなく「1,234名」）
- 感情を動かす言葉を使う（「辛い」「嬉しい」「驚いた」など具体的に）

### 出力形式（各スライドに必須）
1. **title**: スライドタイトル
2. **purpose**: このスライドの目的・狙い（1〜2文）
3. **content**: スライドに載せるテキスト内容（メインメッセージ、サブテキスト、箇条書きなど）
4. **talkScript**: このスライドで話す内容（読み上げ原稿レベルで、「」付きの実際のセリフ＋話し方の指示）
5. **visualDirection**: ビジュアル方向性（背景色、レイアウト、画像の種類、配置）
6. **customizationHints**: カスタマイズのヒント（どの変数をどう調整すべきか）
7. **designTone**: デザイントーン（配色・雰囲気を1文で）
8. **notes**: 演出メモ（間の取り方、声のトーン、参加者への問いかけ）

### CTAタイプ: ${ctaType === 'screening_consultation' ? '審査制個別相談（エントリー→審査→合格連絡）' : '直接販売（決済ページで即購入）'}

JSONで返してください。余計な説明は不要です。`,
      messages: [
        {
          role: 'user',
          content: `以下のセミナーの「${blockLabel}」（${duration}分間）のスライド構成を設計してください。

===まどか式テンプレートガイド===
${blockGuide}
===ガイドここまで===

===セミナー情報===
セミナータイトル: ${config.seminarTitle || '未設定'}
CTAタイプ: ${ctaType === 'screening_consultation' ? '審査制個別相談' : '直接販売'}
ターゲット: ${config.target || '未設定'}
ターゲットの悩み: ${config.targetPain || '未設定'}
チェックシート用の悩み: ${config.targetChecklist || config.targetPain || '未設定'}
理想の未来: ${config.idealFuture || '未設定'}
ネガティブな未来: ${config.negativeFuture || '未設定'}
セミナーのゴール: ${config.goal || '未設定'}
商品名: ${config.productName || '未設定'}
通常価格: ${config.productPrice || '未設定'}
特別価格: ${config.productSpecialPrice || '未設定'}
想定価値: ${config.productEstimatedValue || '未設定'}
商品概要: ${config.productDescription || '未設定'}
カリキュラム: ${config.productCurriculum || '未設定'}
サポート体制: ${config.productSupport || '未設定'}
特典詳細: ${config.bonusDetails || config.productBenefits || '未設定'}
登壇者: ${config.speakerProfile || '未設定'}
講師ストーリー: ${config.speakerStory || '未設定'}
実績・お客様の声: ${config.socialProof || '未設定'}
受講生事例: ${config.studentCases || '未設定'}
よくある質問: ${config.faqItems || '未設定'}
緊急性・限定性: ${config.urgencyDetails || '未設定'}
${config.rawMaterial ? `\n素材テキスト:\n${config.rawMaterial}` : ''}
===ここまで===${previousBlocksContext}${pastResultsContext}

テンプレートガイドに従い、このBLOCKのスライドを設計してください。
以下のJSON形式で返してください：

\`\`\`json
{
  "slides": [
    {
      "title": "スライドタイトル",
      "purpose": "このスライドの目的・狙い",
      "content": "スライドに載せるテキスト内容（メインメッセージ、サブテキスト、箇条書きなど）",
      "talkScript": "このスライドで話す内容（「」付きセリフ＋→話し方指示）",
      "visualDirection": "ビジュアル方向性（背景色、レイアウト、画像の種類）",
      "customizationHints": "カスタマイズのヒント",
      "designTone": "デザイントーン（1文）",
      "notes": "演出メモ（間の取り方、声のトーン）"
    }
  ]
}
\`\`\`

${duration}分間のBLOCKとして設計してください。
${slideRangeStart && slideRangeEnd ? `\n【重要：分割生成】このBLOCKは全${totalExpectedSlides}枚を分割生成しています。今回はスライド${slideRangeStart}番目〜${slideRangeEnd}番目（${slideRangeEnd - slideRangeStart + 1}枚）のみを生成してください。テンプレートガイドの項目を順番に割り当て、この範囲に該当する項目の内容のみをJSON配列に含めてください。正確に${slideRangeEnd - slideRangeStart + 1}枚のスライドを出力してください。それより多くても少なくてもいけません。\n` : ''}${variationInstruction ? `\n【構成スタイル指示】${variationInstruction}\n` : ''}情報が未設定の場合は{変数名}のプレースホルダーで出力し、カスタマイズのヒントに具体的な記入例を記載してください。`,
        },
      ],
    });

    // Stream response to browser to prevent timeout
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          let fullText = '';
          for await (const event of stream) {
            if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
              fullText += event.delta.text;
              // Send keepalive chunks so connection stays alive
              controller.enqueue(encoder.encode(' '));
            }
          }

          // Extract JSON from response
          const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/) || fullText.match(/\{[\s\S]*"slides"[\s\S]*\}/);
          if (!jsonMatch) {
            console.error('No JSON found in response:', fullText.slice(0, 500));
            controller.enqueue(encoder.encode(JSON.stringify({ error: 'スライド構成の生成に失敗しました' })));
          } else {
            const jsonStr = jsonMatch[1] || jsonMatch[0];
            const parsed = JSON.parse(jsonStr);
            controller.enqueue(encoder.encode(JSON.stringify({ slides: parsed.slides })));
          }
          controller.close();
        } catch (err) {
          console.error('Stream error:', err);
          controller.enqueue(encoder.encode(JSON.stringify({ error: 'スライド構成の生成に失敗しました' })));
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  } catch (error) {
    console.error('Generate structure API error:', error);
    const message = error instanceof Error ? error.message : 'スライド構成の生成に失敗しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
