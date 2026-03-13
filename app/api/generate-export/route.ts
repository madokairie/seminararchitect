import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { config, sections, part, brandDesign } = await req.json() as {
      config: Record<string, string>;
      sections: {
        blockType: string;
        label: string;
        duration: number;
        slides: {
          title: string;
          purpose?: string;
          content: string;
          talkScript: string;
          visualDirection: string;
          designTone?: string;
          notes: string;
        }[];
      }[];
      part: 1 | 2;
      brandDesign?: {
        brandPrimaryColor: string;
        brandSecondaryColor: string;
        brandAccentColor: string;
        brandFontStyle: string;
        brandDesignNotes: string;
      };
    };

    // Build slide spec for export
    let slideSpec = '';
    let slideNum = 1;
    for (const section of sections) {
      slideSpec += `\n\n## ${section.label}（${section.duration}分）\n`;
      for (const slide of section.slides) {
        slideSpec += `\n### スライド${slideNum}: ${slide.title}\n`;
        if (slide.purpose) slideSpec += `**目的**: ${slide.purpose}\n`;
        slideSpec += `**内容**: ${slide.content}\n`;
        slideSpec += `**ビジュアル**: ${slide.visualDirection}\n`;
        if (slide.designTone) slideSpec += `**デザイントーン**: ${slide.designTone}\n`;
        slideNum++;
      }
    }

    // Build font mapping from brandFontStyle
    const FONT_STYLE_MAP: Record<string, { primary: string; secondary: string; prohibited: string }> = {
      '高級感・エレガント': {
        primary: '游明朝 / Shippori Mincho / ヒラギノ明朝 ProN',
        secondary: '游ゴシック / ヒラギノ角ゴ ProN（補助テキスト用）',
        prohibited: '丸ゴシック、ポップ体、手書き風フォント',
      },
      'モダン・スタイリッシュ': {
        primary: '游ゴシック / Zen Kaku Gothic New / ヒラギノ角ゴ ProN',
        secondary: 'Noto Sans JP / メイリオ（補助テキスト用）',
        prohibited: '明朝体、手書き風フォント、ポップ体',
      },
      'カジュアル・親しみやすい': {
        primary: 'M PLUS Rounded 1c / Zen Maru Gothic',
        secondary: 'Noto Sans JP / メイリオ（補助テキスト用）',
        prohibited: '明朝体、硬い印象のゴシック体',
      },
      '信頼感・堅実': {
        primary: 'Noto Sans JP / メイリオ / ヒラギノ角ゴ ProN',
        secondary: '游ゴシック（補助テキスト用）',
        prohibited: '手書き風フォント、丸ゴシック、ポップ体',
      },
      '和モダン・伝統': {
        primary: 'Zen Old Mincho / 筑紫明朝 / 游明朝',
        secondary: '游ゴシック / ヒラギノ角ゴ ProN（補助テキスト用）',
        prohibited: '丸ゴシック、ポップ体、カジュアルなフォント',
      },
      'やさしい・ナチュラル': {
        primary: 'Kiwi Maru / Zen Maru Gothic',
        secondary: 'M PLUS Rounded 1c / Noto Sans JP（補助テキスト用）',
        prohibited: '硬い明朝体、角ばったゴシック体',
      },
    };

    // Build design direction from brandDesign
    let designDirection = '';
    let fontInstruction = '';
    if (brandDesign && (brandDesign.brandPrimaryColor || brandDesign.brandDesignNotes)) {
      // Detect font style key from the value string
      const fontStyleKey = Object.keys(FONT_STYLE_MAP).find(key =>
        brandDesign.brandFontStyle?.includes(key)
      );
      const fontMap = fontStyleKey ? FONT_STYLE_MAP[fontStyleKey] : null;

      designDirection = `\n\n═══════════════════════════════════════
【絶対厳守】ブランドデザイン指定
═══════════════════════════════════════`;
      designDirection += `\n\n■ ベースカラーパレット（通常スライドはこの配色で統一）：`;
      if (brandDesign.brandPrimaryColor) designDirection += `\n  ● メインカラー: ${brandDesign.brandPrimaryColor}（背景・大見出し・セクションヘッダーに使用）`;
      if (brandDesign.brandSecondaryColor) designDirection += `\n  ● サブカラー: ${brandDesign.brandSecondaryColor}（サブ見出し・区切り線・アイコン背景に使用）`;
      if (brandDesign.brandAccentColor) designDirection += `\n  ● アクセントカラー: ${brandDesign.brandAccentColor}（CTA・強調・ボタン・重要数字に使用）`;
      designDirection += `\n  ● 白（#FFFFFF）: 背景・テキスト反転用`;
      designDirection += `\n  ● 黒/ダークグレー（#333333）: 本文テキスト`;

      designDirection += `\n\n■ 感情カラールール（セミナーの感情設計に基づく例外）：`;
      designDirection += `\n  以下の場面では、ブランドカラーに加えて感情を動かす配色を使ってよい。`;
      designDirection += `\n  ただしフォントやレイアウトのトーンはブランドに統一すること。`;
      designDirection += `\n`;
      designDirection += `\n  🔥 盛り上げ・高揚感（成功事例、理想の未来、ビフォーアフター）：`;
      designDirection += `\n     → 暖色系の差し色OK（オレンジ、ゴールド、コーラル等）`;
      designDirection += `\n     → 明るく前向きな配色。白背景＋暖色アクセント`;
      designDirection += `\n`;
      designDirection += `\n  ⚠️ 危機感・問題提起（失敗パターン、放置リスク、損失）：`;
      designDirection += `\n     → 黒ベース＋白フォント。重厚で緊迫感のある配色`;
      designDirection += `\n     → 赤系のアクセント（警告色）を少量使用OK`;
      designDirection += `\n`;
      designDirection += `\n  💡 気づき・転換点（パラダイムシフト、新しい視点）：`;
      designDirection += `\n     → コントラストの高い配色（暗→明の切り替え）`;
      designDirection += `\n     → アクセントカラーを大胆に使用OK`;
      designDirection += `\n`;
      designDirection += `\n  🎯 CTA・行動喚起（価格提示、申込、限定オファー）：`;
      designDirection += `\n     → アクセントカラーをメインに。ボタン風デザイン`;
      designDirection += `\n     → 価格の打ち消し線には赤系を使用OK`;
      designDirection += `\n`;
      designDirection += `\n  上記以外の通常スライド（教育、説明、自己紹介等）：`;
      designDirection += `\n     → ベースカラーパレット厳守。例外色は使わない。`;
      designDirection += `\n\n  【禁止】蛍光色、ランダムな色、ブランドと無関係なグラデーションの多用は禁止。`;

      if (fontMap) {
        fontInstruction = `\n\n■ フォント指定（必ず以下の日本語フォントを使用）：`;
        fontInstruction += `\n  ● 見出し・タイトル用: ${fontMap.primary}`;
        fontInstruction += `\n  ● 本文・補助テキスト用: ${fontMap.secondary}`;
        fontInstruction += `\n  ● 選んだテーマ: ${fontStyleKey}`;
        fontInstruction += `\n\n  【禁止フォント — 絶対に使用しないこと】`;
        fontInstruction += `\n  ✕ 中国語フォント: SimSun（宋体）、SimHei（黑体）、Microsoft YaHei（微软雅黑）、FangSong（仿宋）、KaiTi（楷体）、STSong、STHeiti、STKaiti、STFangsong、PingFang SC`;
        fontInstruction += `\n  ✕ 中国語に見えるフォント: 中国語圏のフォントファミリーは一切使用禁止`;
        fontInstruction += `\n  ✕ テーマに合わないフォント: ${fontMap.prohibited}`;
        fontInstruction += `\n  ✕ 英語専用フォント（日本語が文字化けする）: Impact, Comic Sans, Papyrus, Brush Script`;
        fontInstruction += `\n\n  ※ PowerPoint/Canvaで使用する場合は、日本語表示が正しくできるフォントを必ず指定すること`;
      } else if (brandDesign.brandFontStyle) {
        fontInstruction = `\n\n■ フォントスタイル: ${brandDesign.brandFontStyle}`;
        fontInstruction += `\n\n  【禁止フォント — 絶対に使用しないこと】`;
        fontInstruction += `\n  ✕ 中国語フォント: SimSun（宋体）、SimHei（黑体）、Microsoft YaHei（微软雅黑）、FangSong（仿宋）、KaiTi（楷体）、STSong、STHeiti`;
        fontInstruction += `\n  ✕ 英語専用フォント（日本語が文字化けする）: Impact, Comic Sans, Papyrus`;
        fontInstruction += `\n  ※ 必ず日本語対応フォントのみ使用すること`;
      }
      designDirection += fontInstruction;

      if (brandDesign.brandDesignNotes) {
        designDirection += `\n\n■ デザインの方向性メモ: ${brandDesign.brandDesignNotes}`;
      }

      designDirection += `\n\n═══════════════════════════════════════`;
    } else {
      designDirection = `\nデザインの配色・フォントは指定されていません。セミナーの内容・ターゲットに最適な配色・フォントスタイルを提案してください。\nただし、日本語フォントを必ず使用し、中国語フォント（SimSun, SimHei, Microsoft YaHei等）は絶対に使用しないでください。`;
    }

    const partLabel = part === 1 ? '価値提供・信頼構築パート' : 'セールスパート';
    let partContext = `\nこれは第${part}部（${partLabel}）のスライド指示書です。`;
    if (part === 2) {
      partContext += `\n第1部で使用したデザインテーマ・配色を引き継いでください。`;
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 16000,
      system: `あなたはスライド作成AIへの指示書を作る専門家です。
まどか式プロダクトローンチセミナーの構成データを受け取り、
Canva AI・Claude・ChatGPT等で実際にスライドを作成するための完全な指示書（プロンプト）を生成します。
${partContext}
${designDirection}

【指示書に含める要素】
1. 冒頭に「全体デザインルール」セクション — ブランドカラー3色+白+黒、指定フォント、デザイントーンを明記
2. スライドごとのタイトル、載せるテキスト、レイアウト指示
3. 画像やアイコンの配置指示（具体的なモチーフ・スタイルを指定）
4. フォントサイズの目安（タイトル: 36-44pt、本文: 18-24pt、補助: 14-16pt）
5. 各スライドで使用する色の具体的な指定（「メインカラーで背景」「アクセントカラーで強調」等）
6. 注意事項（文字量、余白、視認性など）

【最重要ルール — 全スライド共通】
- フォント指定がある場合、すべてのスライドで同じフォントファミリーを使用すること
- カラー指定がある場合、指定色以外は使わないこと（各スライドの指示に具体的な色コードを記載）
- 1スライド1メッセージの原則
- 各スライドの冒頭に「使用色」「使用フォント」を明記すること

まどか式デザインの基本原則：
- 1スライド1メッセージの原則
- チェックシートはチェックボックス付き
- Before→Afterは左右対比レイアウト
- 価格発表は大きな数字＋打ち消し線
- CTAはボタン風デザイン
- 全スライドで統一されたデザインテーマを維持する（色・フォント・余白の一貫性）

【成約率を上げるデザイン心理学】BLOCK別の演出指示：

■ 第1部（価値提供・信頼構築）
- BLOCK 1（オープニング）: 「この人の話を聞く価値がある」と思わせる権威性のあるデザイン。登壇者の実績は数字を大きく、写真は高品質に。
- BLOCK 2（問題提起）: 参加者の「痛み」に共感するスライド。問題点は箇条書きで視覚化。チェックリスト形式で「あてはまる項目」を数えさせる。
- BLOCK 3（教育・ノウハウ提供）: ステップ図、フロー図、マトリクス表を活用し「体系的に教えてくれる人」という信頼を構築。図解は必ず入れる。
- BLOCK 4-5（実績・証拠）: 数字は超大きく表示（72pt以上）。お客様の声はカード形式で写真＋名前＋成果を並べる。グラフやビフォーアフターは視覚的インパクト重視。

■ 第2部（セールス）
- BLOCK 8（理想の未来）: 明るく希望に満ちたビジュアル。広がりを感じる写真・イラスト。暖色系で高揚感を演出。
- BLOCK 9（商品紹介）: 商品の全体像がひと目でわかる構成。特典は1つずつカード形式で「もらえるもの」を可視化。
- BLOCK 10（社会的証明）: 受講者の成果を数字＋写真で。「あなたと同じ境遇の人が成功した」というストーリー。
- BLOCK 11（価格提示）: 価格アンカリングは必ず使う。通常価格を大きく→打ち消し線→特別価格を強調色で。差額を明示。1日あたりの金額換算も効果的。
- BLOCK 12（限定性・緊急性）: 残り枠数、期限カウントダウンなど具体的な数字を赤＋大フォントで。「今日だけ」「先着○名」は目立つバッジ風デザイン。
- BLOCK 13（CTA）: 申込ボタンは画面中央に大きく。ステップは3つ以内で簡潔に。QRコードは十分な大きさで。迷いを消す（「よくある質問」「保証」をCTA直前に配置）。

重要：各BLOCKの区切りを明確にし、BLOCKごとにセクションヘッダーを入れてください。
各BLOCKの先頭には「## BLOCK X：〇〇」の形式でヘッダーを入れてください。`,
      messages: [
        {
          role: 'user',
          content: `以下のまどか式セミナーの第${part}部スライド作成指示書を生成してください。

===セミナー情報===
タイトル: ${config.seminarTitle || '未設定'}
ターゲット: ${config.target || '未設定'}
登壇者: ${config.speakerProfile || '未設定'}
CTAタイプ: ${config.ctaType === 'screening_consultation' ? '審査制個別相談' : '直接販売'}
===ここまで===

===スライド構成（第${part}部・全${slideNum - 1}枚）===
${slideSpec}
===ここまで===

この情報をもとに、AIスライド作成ツール（Canva AI、Claude、ChatGPT等）にそのまま貼り付けて使える
スライド作成指示書を生成してください。

指示書は以下の形式で出力してください：

# 全体デザインルール（冒頭に必ず記載）
- 使用カラー: メインカラー/サブカラー/アクセントカラー/白/黒の5色のみ（色コード付き）
- 使用フォント: 指定された日本語フォント名を具体的に記載
- デザイントーン: 全体の世界観・雰囲気

# BLOCKごとのセクション
- ## BLOCK X：〇〇 の形式でヘッダー

# 各スライドの詳細指示
- スライド番号・タイトル
- 【色指定】このスライドで使う色（例：背景=メインカラー#XXXXXX、テキスト=白#FFFFFF）
- 【フォント】このスライドで使うフォント名
- テキスト内容
- レイアウト・配置
- ビジュアル要素（画像・アイコンのモチーフと配置）`,
        },
      ],
    });

    const exportText = response.content[0].type === 'text' ? response.content[0].text : '';

    if (!exportText) {
      return NextResponse.json({ error: '指示書の生成に失敗しました' }, { status: 500 });
    }

    return NextResponse.json({ exportText });
  } catch (error) {
    console.error('Generate export API error:', error);
    return NextResponse.json({ error: '指示書の生成に失敗しました' }, { status: 500 });
  }
}
