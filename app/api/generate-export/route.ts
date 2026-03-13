import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

const client = new Anthropic();

export async function POST(req: NextRequest) {
  try {
    const { config, sections } = await req.json() as {
      config: Record<string, string>;
      sections: {
        sectionType: string;
        label: string;
        duration: number;
        slides: {
          title: string;
          content: string;
          talkScript: string;
          visualDirection: string;
          notes: string;
        }[];
      }[];
    };

    // Build slide spec for export
    let slideSpec = '';
    let slideNum = 1;
    for (const section of sections) {
      slideSpec += `\n\n## ${section.label}（${section.duration}分）\n`;
      for (const slide of section.slides) {
        slideSpec += `\n### スライド${slideNum}: ${slide.title}\n`;
        slideSpec += `**内容**: ${slide.content}\n`;
        slideSpec += `**ビジュアル**: ${slide.visualDirection}\n`;
        slideNum++;
      }
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 12000,
      system: `あなたはスライド作成AIへの指示書を作る専門家です。
セミナーの構成データを受け取り、Canva AI・Claude・ChatGPT等で実際にスライドを作成するための
完全な指示書（プロンプト）を生成します。

指示書には以下を含めてください：
1. 全体のデザイントーン・ブランドカラー指定
2. スライドごとのタイトル、載せるテキスト、レイアウト指示
3. 画像やアイコンの配置指示
4. フォントサイズの目安
5. 注意事項（文字量、余白、視認性など）`,
      messages: [
        {
          role: 'user',
          content: `以下のセミナーのスライド作成指示書を生成してください。

===セミナー情報===
タイトル: ${config.seminarTitle || '未設定'}
ターゲット: ${config.target || '未設定'}
登壇者: ${config.speakerProfile || '未設定'}
===ここまで===

===スライド構成===
${slideSpec}
===ここまで===

この情報をもとに、AIスライド作成ツール（Canva AI、Claude、ChatGPT等）にそのまま貼り付けて使える
スライド作成指示書を生成してください。

指示書は以下の形式で出力してください：
- 全体デザイン方針（冒頭に1回）
- スライドごとの詳細指示（スライド1枚ずつ）
- 各スライドは「スライド番号」「タイトル」「テキスト内容」「レイアウト」「ビジュアル要素」を明記`,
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
