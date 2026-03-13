import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;

const client = new Anthropic();

type TemplateType = 'thank_you' | 'reapproach' | 'deadline_reminder' | 'consultation_invite';
type Channel = 'email' | 'line';

const TEMPLATE_PROMPTS: Record<TemplateType, string> = {
  thank_you: `【申込者向けお礼メッセージ】
セミナーに参加し、商品に申し込んでくれた方へのお礼メッセージを作成してください。
- 申込への感謝
- 「正しい決断をした」と安心させる
- 次のステップ（受講開始の流れ）を明確に
- これから得られる未来を描く
- 温かく、一緒に頑張ろうというトーン`,

  reapproach: `【未申込者向け再アプローチメッセージ】
セミナーに参加したが申し込まなかった方へのフォローメッセージを作成してください。
- セミナー参加への感謝
- 「まだ間に合います」
- セミナーで話した核心ポイントを1つ再提示
- よくある躊躇理由を先回りして解消
- 期限があればリマインド
- 押し売り感を出さず、相手の決断を尊重しつつ背中を押す`,

  deadline_reminder: `【期限リマインドメッセージ】
特別価格や申込期限が迫っている方へのリマインドメッセージを作成してください。
- 期限が迫っていることを明確に
- 得られるものを3つ簡潔に
- 「あと○名」「あと○時間」等の具体的な数字
- 行動しない場合の機会損失
- 短くインパクトのある文面`,

  consultation_invite: `【個別相談誘導メッセージ】
セミナー参加者を個別相談（審査制）に誘導するメッセージを作成してください。
- 個別相談で何が得られるか具体的に
- 「あなた専用のプラン」をアピール
- 審査制であることの特別感
- 申込方法を明確に
- 不安を取り除く（無理な勧誘はしない等）`,
};

export async function POST(req: NextRequest) {
  try {
    const { config, templateType, channel } = await req.json() as {
      config: Record<string, string>;
      templateType: TemplateType;
      channel: Channel;
    };

    if (!templateType || !TEMPLATE_PROMPTS[templateType]) {
      return NextResponse.json({ error: 'テンプレートタイプが不正です' }, { status: 400 });
    }

    const channelInstruction = channel === 'email'
      ? '【形式】メール形式（件名 + 本文）で作成。件名は30文字以内で開封率を意識。本文は適度に改行を入れて読みやすく。'
      : '【形式】LINE形式で作成。件名は不要。短めの段落で改行多め。絵文字を適度に使用。スマホで読みやすい長さ（500〜800文字）。';

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: `あなたはセミナーマーケティングの専門家です。
セミナー後のフォローアップメッセージを作成してください。
成約率を最大化するため、心理学に基づいた効果的な文面を書いてください。

${channelInstruction}

必ず以下のJSON形式で回答してください：
\`\`\`json
{
  "subject": "件名（emailの場合のみ、LINEの場合は空文字）",
  "body": "本文"
}
\`\`\``,
      messages: [
        {
          role: 'user',
          content: `以下のセミナー情報をもとに、フォローアップメッセージを作成してください。

${TEMPLATE_PROMPTS[templateType]}

===セミナー情報===
セミナータイトル: ${config.seminarTitle || '未設定'}
ターゲット: ${config.target || '未設定'}
商品名: ${config.productName || '未設定'}
通常価格: ${config.productPrice || '未設定'}
特別価格: ${config.productSpecialPrice || '未設定'}
商品概要: ${config.productDescription || '未設定'}
商品のベネフィット: ${config.productBenefits || '未設定'}
サポート体制: ${config.productSupport || '未設定'}
緊急性・限定性: ${config.urgencyDetails || '未設定'}
CTAタイプ: ${config.ctaType === 'screening_consultation' ? '審査制個別相談' : '直接販売'}
理想の未来: ${config.idealFuture || '未設定'}
登壇者: ${config.speakerProfile || '未設定'}
===ここまで===

情報が未設定の場合は{変数名}のプレースホルダーで出力してください。`,
        },
      ],
    });

    const fullText = response.content[0].type === 'text' ? response.content[0].text : '';
    const jsonMatch = fullText.match(/```json\s*([\s\S]*?)```/) || fullText.match(/\{[\s\S]*"body"[\s\S]*\}/);

    if (!jsonMatch) {
      return NextResponse.json({ error: '生成に失敗しました' }, { status: 500 });
    }

    const jsonStr = jsonMatch[1] || jsonMatch[0];
    const parsed = JSON.parse(jsonStr);

    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Generate followup API error:', error);
    return NextResponse.json({ error: 'フォローアップ文面の生成に失敗しました' }, { status: 500 });
  }
}
