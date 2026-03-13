import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { slides } = await req.json() as {
      slides: { title: string; content: string; talkScript: string; blockType: string }[];
    };

    if (!slides || slides.length === 0) {
      return NextResponse.json({ error: 'スライドがありません' }, { status: 400 });
    }

    // Build slide list for analysis
    const slideList = slides.map((s, i) =>
      `スライド${i + 1} [${s.blockType}]: ${s.title}\n内容: ${s.content.slice(0, 150)}\nトーク: ${s.talkScript.slice(0, 150)}`
    ).join('\n\n');

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8192,
      system: `あなたはセミナーの心理設計を分析する専門家です。
各スライドの「参加者の感情スコア」を-5〜+5で評価してください。

スコアの基準：
-5: 強い不安・危機感（ネガティブな未来の提示、放置リスク）
-3: 中程度の不安（問題提起、課題の指摘）
-1: 軽い不安・疑問
 0: ニュートラル（情報提供、ルール説明、自己紹介）
+1: 軽い期待・関心
+3: 中程度の希望・興奮（解決策提示、成功事例）
+5: 強い希望・興奮（特別価格発表、理想の未来、CTA）

まどか式の理想的な感情曲線：
- BLOCK1前半(ルール): 0 → チェックシート: -2 → 問題提起: -3 → 希望提示: +2
- BLOCK2(ストーリー): +3 → +4（権威性・事例で上昇）
- BLOCK3(教育): +2前後で安定（価値提供）
- BLOCK4(トランジション): -1（一人では難しい）→ +3（解決策提示）
- BLOCK5-7(商品・特典): +3 → +4（価値積み上げ）
- BLOCK8(実績): +4（社会的証明）
- BLOCK9(価格): +2 → +5（アンカリング→特別価格）
- BLOCK10-11(ROI・QA): +1 → +3（不安解消）
- BLOCK12-13(緊急性・CTA): +4 → +5（行動促進）
- BLOCK14(クロージング): +3（感謝・余韻）

必ず以下のJSON形式で回答してください：
\`\`\`json
{
  "scores": [
    { "slideIndex": 0, "score": 0, "reason": "スコアの理由（1文）" }
  ],
  "overallAssessment": "全体評価（2〜3文）",
  "suggestions": [
    { "slideIndex": 0, "suggestion": "改善提案（1文）" }
  ]
}
\`\`\`

suggestionsは理想曲線から大きく外れているスライド（3つ以内）のみ。`,
      messages: [
        {
          role: 'user',
          content: `以下の${slides.length}枚のスライドの感情スコアを分析してください。\n\n${slideList}`,
        },
      ],
    });

    const fullText = response.content[0].type === 'text' ? response.content[0].text : '';
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/) || fullText.match(/\{[\s\S]*"scores"[\s\S]*\}/);

    if (!jsonMatch) {
      return NextResponse.json({ error: '分析に失敗しました' }, { status: 500 });
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    const parsed = JSON.parse(jsonStr);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Analyze emotion API error:', error);
    return NextResponse.json({ error: '感情分析に失敗しました' }, { status: 500 });
  }
}
