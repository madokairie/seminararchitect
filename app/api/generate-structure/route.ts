import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { config, sectionType, sectionLabel, duration } = await req.json() as {
      config: Record<string, string>;
      sectionType: string;
      sectionLabel: string;
      duration: number;
    };

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8192,
      system: `あなたは販売セミナー・ウェビナーの構成設計の専門家です。
ローンチや高額商品の販売に繋げるセミナーのスライド構成を設計します。

以下のルールに従ってください：
- 各スライドは「1スライド1メッセージ」の原則
- トークスクリプトは実際に話す内容をそのまま書く（読み上げ原稿レベル）
- ビジュアル方向性は、スライド作成AIに渡せる具体的な指示にする
- 演出メモには、間の取り方、声のトーン、参加者への問いかけなどを書く
- JSONで返してください`,
      messages: [
        {
          role: 'user',
          content: `以下のセミナーの「${sectionLabel}」セクション（${duration}分間）のスライド構成を設計してください。

===セミナー情報===
セミナータイトル: ${config.seminarTitle || '未設定'}
ターゲット: ${config.target || '未設定'}
ターゲットの悩み: ${config.targetPain || '未設定'}
セミナーのゴール: ${config.goal || '未設定'}
商品名: ${config.productName || '未設定'}
価格: ${config.productPrice || '未設定'}
商品概要: ${config.productDescription || '未設定'}
特典: ${config.productBenefits || '未設定'}
登壇者: ${config.speakerProfile || '未設定'}
実績・お客様の声: ${config.socialProof || '未設定'}
${config.rawMaterial ? `\n素材テキスト:\n${config.rawMaterial}` : ''}
===ここまで===

このセクションのスライドを設計してください。以下のJSON形式で返してください：

\`\`\`json
{
  "slides": [
    {
      "title": "スライドタイトル",
      "content": "スライドに載せるテキスト内容（箇条書きやキーフレーズ）",
      "talkScript": "このスライドで話す内容（読み上げ原稿レベルで具体的に）",
      "visualDirection": "スライドのビジュアル方向性（背景色、レイアウト、画像の種類など）",
      "notes": "演出メモ（間の取り方、声のトーン、参加者への問いかけなど）"
    }
  ]
}
\`\`\`

${duration}分間に適切なスライド枚数（目安: ${Math.max(2, Math.ceil(duration / 3))}〜${Math.ceil(duration / 2)}枚）で設計してください。`,
        },
      ],
    });

    const fullText = response.content[0].type === 'text' ? response.content[0].text : '';

    // Extract JSON from response
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/) || fullText.match(/\{[\s\S]*"slides"[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'スライド構成の生成に失敗しました' }, { status: 500 });
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    const parsed = JSON.parse(jsonStr);

    return NextResponse.json({ slides: parsed.slides });
  } catch (error) {
    console.error('Generate structure API error:', error);
    return NextResponse.json({ error: 'スライド構成の生成に失敗しました' }, { status: 500 });
  }
}
