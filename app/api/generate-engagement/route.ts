import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { slides, totalMinutes } = await req.json() as {
      slides: { id: string; title: string; content: string; talkScript: string; blockType: string; sectionLabel: string }[];
      totalMinutes: number;
    };

    if (!slides || slides.length === 0) {
      return NextResponse.json({ error: 'スライドがありません' }, { status: 400 });
    }

    const slideList = slides.map((s, i) =>
      `スライド${i + 1} [${s.sectionLabel}] (id:${s.id}): ${s.title}\nトーク: ${s.talkScript.slice(0, 120)}`
    ).join('\n\n');

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: `あなたはセミナーのエンゲージメント設計の専門家です。
セミナーのスライド一覧を分析し、参加者の集中力を維持し成約率を最大化するためのエンゲージメントアクションを設計してください。

アクションタイプ：
- chat: チャット・コメントを促す（「○○の方はチャットに"はい"と送ってください」）
- raise_hand: 挙手・リアクションを求める
- question: 参加者に問いかける（考えさせる）
- break: 小休憩・ストレッチ（15分以上続くBLOCKの途中）
- poll: アンケート・投票
- reflection: 振り返り・メモタイム

設計ルール：
- 全体で${totalMinutes}分のセミナーに対して8〜15個程度
- 5〜10分に1回はアクションを入れる
- 教育パート（BLOCK 3）は長いので複数回入れる
- CTA前（BLOCK 12-13）にはchatやquestionでテンションを上げる
- 第1部と第2部の境目にはbreakを入れる
- 各アクションの「話す内容」は具体的なセリフで書く

必ず以下のJSON形式で回答してください：
\`\`\`json
{
  "markers": [
    {
      "afterSlideId": "スライドのid",
      "actionType": "chat",
      "label": "アクション名（短く）",
      "script": "具体的なセリフ（「」付き）",
      "reason": "なぜここに入れるか（1文）"
    }
  ]
}
\`\`\``,
      messages: [
        {
          role: 'user',
          content: `以下の${slides.length}枚・${totalMinutes}分のセミナーにエンゲージメントアクションを設計してください。\n\n${slideList}`,
        },
      ],
    });

    const fullText = response.content[0].type === 'text' ? response.content[0].text : '';
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/) || fullText.match(/\{[\s\S]*"markers"[\s\S]*\}/);

    if (!jsonMatch) {
      return NextResponse.json({ error: '生成に失敗しました' }, { status: 500 });
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    const parsed = JSON.parse(jsonStr);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Generate engagement API error:', error);
    return NextResponse.json({ error: 'エンゲージメント設計の生成に失敗しました' }, { status: 500 });
  }
}
