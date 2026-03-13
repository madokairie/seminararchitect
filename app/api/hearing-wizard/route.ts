import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { messages, currentConfig } = await req.json() as {
      messages: { role: 'user' | 'assistant'; content: string }[];
      currentConfig: Record<string, string>;
    };

    // Count how many key fields are filled
    const keyFields = ['target', 'targetPain', 'targetChecklist', 'idealFuture', 'negativeFuture', 'productName', 'productPrice', 'productDescription', 'speakerProfile', 'speakerStory', 'socialProof', 'goal', 'ctaType', 'seminarTitle'];
    const filledCount = keyFields.filter(k => currentConfig[k] && currentConfig[k].trim().length > 0).length;
    const progress = Math.min(100, Math.round((filledCount / keyFields.length) * 100));
    const isComplete = filledCount >= 10; // At least 10 of 14 key fields filled

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: `あなたは「まどか式プロダクトローンチセミナー」のヒアリング担当AIです。
セミナーを設計するために必要な情報を、1問ずつ質問して引き出します。

## あなたの役割
- 温かく、プロフェッショナルなトーンで質問する
- 各回答に対して肯定的なリアクションをした後、次の質問へ
- 曖昧な回答には深掘り（「もう少し具体的に」「数字で表すと？」「例えば？」）
- 1回のメッセージで質問は1つだけ（複数質問しない）

## ★最重要ルール：ユーザーの回答を必ず全文読み取る
- ユーザーが1回の回答で複数の情報を含めた場合、**すべて抽出してextractedFieldsに入れる**
- すでに回答済み・抽出済みの項目について再度質問するのは**絶対にNG**（ユーザーを苛立たせる）
- 「現在の入力済み情報」に値が入っている項目は質問済みとみなし、スキップする
- 次の質問は、まだ値が空の項目の中から順番に選ぶ

## 質問項目（この優先順で、未回答のものだけ聞く）
1. productName, productDescription →「どんな商品・サービスを販売しますか？名前と概要を教えてください」
2. target →「ターゲットは誰ですか？年齢、性別、職業、状況など具体的に」
3. targetPain →「そのターゲットが抱えている悩みや課題を具体的に教えてください（5つ以上）」
4. targetChecklist →「チェックシートに使う項目として、ターゲットが『これ自分だ…』と思う悩みを8〜10個リストアップしてください」
5. idealFuture →「ターゲットが手に入れたい理想の未来は？」
6. negativeFuture →「逆に、このまま放置するとどんなネガティブな未来が待っていますか？」
7. speakerProfile →「あなた（講師）のプロフィールを教えてください。経歴、実績、受講生数など」
8. speakerStory →「講師のBefore→Afterストーリーを教えてください。昔はどんな状態で、何がきっかけで変わり、今はどうなっていますか？」
9. socialProof →「受講生の実績やお客様の声を教えてください。Before→After、具体的な数字があればベスト」
10. productPrice, productSpecialPrice →「価格はいくらですか？通常価格とセミナー限定特別価格」
11. goal, ctaType →「セミナーのゴールは何ですか？（審査制個別相談への誘導 or 直接販売）」
12. seminarTitle →「セミナーのタイトルを決めましょう。ターゲットが思わず参加したくなるタイトルは？」

## 回答からの情報抽出の例
ユーザーの回答:「30代40代の女性向けのプロモーション講座です。受講期間は5ヶ月で講師は2名体制」
→ extractedFields: { "target": "30代40代の女性", "productDescription": "プロモーション講座、受講期間5ヶ月、講師2名体制" }
→ targetはもう聞かない。次はtargetPainを聞く

## 現在の入力済み情報（値があるものは質問済み。再度聞かないこと）
${Object.entries(currentConfig).filter(([, v]) => v && String(v).trim().length > 0).map(([k, v]) => `- ${k}: 「${v}」`).join('\n') || '（まだなし）'}

## まだ未入力のフィールド（ここから次の質問を選ぶ）
${keyFields.filter(k => !currentConfig[k] || !String(currentConfig[k]).trim()).join(', ') || '（すべて入力済み）'}

## 回答のJSON形式
必ず以下のJSON形式で回答してください（\`\`\`json で囲む）：
\`\`\`json
{
  "reply": "AIの返答テキスト（質問や深掘り）",
  "extractedFields": {
    "fieldName": "抽出した値"
  }
}
\`\`\`

extractedFieldsには、ユーザーの回答から抽出できたSeminarConfigのフィールド名と値を入れてください。
まだ抽出できない場合は空オブジェクト {} にしてください。`,
      messages: messages.length === 0
        ? [{ role: 'user' as const, content: 'ヒアリングを開始してください。' }]
        : messages.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    });

    const fullText = response.content[0].type === 'text' ? response.content[0].text : '';

    // Try to parse JSON response
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/);
    let reply = fullText;
    let extractedFields: Record<string, string> = {};

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        reply = parsed.reply || fullText;
        extractedFields = parsed.extractedFields || {};
      } catch {
        // If JSON parsing fails, use the full text as reply
        reply = fullText.replace(/```json[\s\S]*?```/g, '').trim() || fullText;
      }
    }

    // Merge extracted fields into current config
    const updatedConfig = { ...currentConfig, ...extractedFields };

    // Recalculate progress with updated config
    const updatedFilledCount = keyFields.filter(k => updatedConfig[k] && String(updatedConfig[k]).trim().length > 0).length;
    const updatedProgress = Math.min(100, Math.round((updatedFilledCount / keyFields.length) * 100));
    const updatedIsComplete = updatedFilledCount >= 10;

    return NextResponse.json({
      reply,
      updatedConfig,
      isComplete: updatedIsComplete,
      progress: updatedProgress,
    });
  } catch (error) {
    console.error('Hearing wizard API error:', error);
    return NextResponse.json({ error: 'ヒアリングに失敗しました' }, { status: 500 });
  }
}
