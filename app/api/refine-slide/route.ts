import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { slide, instruction, sectionLabel, config } = await req.json() as {
      slide: { title: string; purpose: string; content: string; talkScript: string; visualDirection: string; customizationHints: string; designTone: string; notes: string };
      instruction: string;
      sectionLabel: string;
      config: Record<string, string>;
    };

    if (!instruction) {
      return NextResponse.json({ error: '修正内容を入力してください' }, { status: 400 });
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: `あなたは「まどか式プロダクトローンチセミナー」のスライド修正の専門家です。
指示に従って、スライドの内容を修正してください。

まどか式の品質基準：
- 1スライド1メッセージの原則
- トークスクリプトは「」付きのセリフ＋→話し方指示
- 数字・データを必ず含める
- 感情を動かす具体的な言葉を使う
- ビジュアル方向性は具体的に（色名、レイアウト種類）

修正後は同じJSON形式で返してください。`,
      messages: [
        {
          role: 'user',
          content: `以下は「${sectionLabel}」のスライドです。修正してください。

===現在のスライド===
タイトル: ${slide.title}
目的・狙い: ${slide.purpose || ''}
内容: ${slide.content}
トークスクリプト: ${slide.talkScript}
ビジュアル方向性: ${slide.visualDirection}
カスタマイズのヒント: ${slide.customizationHints || ''}
デザイントーン: ${slide.designTone || ''}
演出メモ: ${slide.notes}
===ここまで===

===セミナー情報（参考）===
セミナー: ${config.seminarTitle || ''}
ターゲット: ${config.target || ''}
商品: ${config.productName || ''}
===ここまで===

===修正指示===
${instruction}
===ここまで===

修正後を以下のJSON形式で返してください：
\`\`\`json
{
  "title": "修正後タイトル",
  "purpose": "修正後の目的・狙い",
  "content": "修正後内容",
  "talkScript": "修正後トークスクリプト",
  "visualDirection": "修正後ビジュアル方向性",
  "customizationHints": "修正後カスタマイズのヒント",
  "designTone": "修正後デザイントーン",
  "notes": "修正後演出メモ"
}
\`\`\``,
        },
      ],
    });

    const fullText = response.content[0].type === 'text' ? response.content[0].text : '';
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/) || fullText.match(/\{[\s\S]*"title"[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'スライド修正に失敗しました' }, { status: 500 });
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    const parsed = JSON.parse(jsonStr);

    return NextResponse.json({ slide: parsed });
  } catch (error) {
    console.error('Refine slide API error:', error);
    return NextResponse.json({ error: 'スライド修正に失敗しました' }, { status: 500 });
  }
}
