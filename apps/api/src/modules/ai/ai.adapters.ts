import { Injectable } from '@nestjs/common';
import { AiToolsExecutor, AI_TOOL_DECLARATIONS } from './ai.tools';
import { ExecutedToolResult, LlmAdapterResult, MYDAY_SYSTEM_PROMPT } from './ai.types';

interface JsonFetchResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

@Injectable()
export class AiAdaptersService {
  constructor(private readonly toolsExecutor: AiToolsExecutor) {}

  async runConversationTurn(params: {
    userId: string;
    message: string;
    locale: 'ar' | 'en';
    history: Array<{ role: 'USER' | 'ASSISTANT'; content: string }>;
  }): Promise<LlmAdapterResult> {
    const preferred = (process.env.AI_PROVIDER || 'auto').toLowerCase();
    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());

    if ((preferred === 'gemini' || preferred === 'auto') && hasGemini) {
      try {
        return await this.runGemini(params);
      } catch (err) {
        console.warn('Gemini adapter failed, falling back:', err);
      }
    }

    if ((preferred === 'openai' || preferred === 'auto') && hasOpenAi) {
      try {
        return await this.runOpenAi(params);
      } catch (err) {
        console.warn('OpenAI adapter failed, falling back:', err);
      }
    }

    return this.runLocalFallback(params);
  }

  private async runGemini(params: {
    userId: string;
    message: string;
    locale: 'ar' | 'en';
    history: Array<{ role: 'USER' | 'ASSISTANT'; content: string }>;
  }): Promise<LlmAdapterResult> {
    const apiKey = process.env.GEMINI_API_KEY!.trim();
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const contents: Array<{ role: string; parts: unknown[] }> = [
      ...params.history.slice(-8).map((m) => ({
        role: m.role === 'USER' ? 'user' : 'model',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: params.message }] },
    ];

    const executedTools: ExecutedToolResult[] = [];

    for (let step = 0; step < 3; step++) {
      const response = (await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: MYDAY_SYSTEM_PROMPT }] },
          contents,
          tools: [{ functionDeclarations: AI_TOOL_DECLARATIONS }],
        }),
      })) as unknown as JsonFetchResponse;

      if (!response.ok) {
        throw new Error(`Gemini HTTP ${response.status}`);
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; functionCall?: { name: string; args?: Record<string, unknown> } }> };
        }>;
      };

      const parts = json.candidates?.[0]?.content?.parts ?? [];
      const calls = parts.filter((p) => p.functionCall);

      if (calls.length === 0) {
        const text = parts.map((p) => p.text || '').join('\n').trim();
        return {
          providerUsed: `gemini:${model}`,
          reply: text || 'Done.',
          executedTools,
        };
      }

      contents.push({ role: 'model', parts });
      const functionResponses: unknown[] = [];

      for (const part of calls) {
        const fc = part.functionCall!;
        const result = await this.toolsExecutor.execute(params.userId, fc.name, fc.args ?? {});
        executedTools.push(result);
        functionResponses.push({
          functionResponse: {
            name: fc.name,
            response: { ok: result.ok, summary: result.summary, data: result.data },
          },
        });
      }

      contents.push({ role: 'user', parts: functionResponses });
    }

    return {
      providerUsed: `gemini:${model}`,
      reply: executedTools.map((t) => `• ${t.summary}`).join('\n'),
      executedTools,
    };
  }

  private async runOpenAi(params: {
    userId: string;
    message: string;
    locale: 'ar' | 'en';
    history: Array<{ role: 'USER' | 'ASSISTANT'; content: string }>;
  }): Promise<LlmAdapterResult> {
    const apiKey = process.env.OPENAI_API_KEY!.trim();
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const messages: Array<Record<string, unknown>> = [
      { role: 'system', content: MYDAY_SYSTEM_PROMPT },
      ...params.history.slice(-8).map((m) => ({
        role: m.role === 'USER' ? 'user' : 'assistant',
        content: m.content,
      })),
      { role: 'user', content: params.message },
    ];

    const tools = AI_TOOL_DECLARATIONS.map((t) => ({
      type: 'function',
      function: t,
    }));

    const executedTools: ExecutedToolResult[] = [];

    for (let step = 0; step < 3; step++) {
      const response = (await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages, tools }),
      })) as unknown as JsonFetchResponse;

      if (!response.ok) {
        throw new Error(`OpenAI HTTP ${response.status}`);
      }

      const json = (await response.json()) as {
        choices?: Array<{
          message?: {
            content?: string | null;
            tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
          };
        }>;
      };

      const msg = json.choices?.[0]?.message;
      const toolCalls = msg?.tool_calls ?? [];

      if (toolCalls.length === 0) {
        return {
          providerUsed: `openai:${model}`,
          reply: msg?.content?.trim() || 'Done.',
          executedTools,
        };
      }

      messages.push({
        role: 'assistant',
        content: msg?.content ?? null,
        tool_calls: toolCalls,
      });

      for (const tc of toolCalls) {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(tc.function.arguments || '{}');
        } catch {
          parsedArgs = {};
        }
        const result = await this.toolsExecutor.execute(
          params.userId,
          tc.function.name,
          parsedArgs,
        );
        executedTools.push(result);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify({ ok: result.ok, summary: result.summary, data: result.data }),
        });
      }
    }

    return {
      providerUsed: `openai:${model}`,
      reply: executedTools.map((t) => `• ${t.summary}`).join('\n'),
      executedTools,
    };
  }

  /**
   * Local deterministic orchestrator when no external LLM key is provided.
   * Executes real database tools for water, meals, tasks, and progress reports.
   */
  private async runLocalFallback(params: {
    userId: string;
    message: string;
    locale: 'ar' | 'en';
  }): Promise<LlmAdapterResult> {
    const text = params.message.trim();
    const lower = text.toLowerCase();
    const isAr = params.locale === 'ar' || /[\u0600-\u06FF]/.test(text);
    const executedTools: ExecutedToolResult[] = [];

    // 1. Water logging intent
    const waterMatch = text.match(/(\d+(?:\.\d+)?)\s*(ml|مل|مللي|l|لتر|liter)/i);
    if (waterMatch && /(water|drink|مياه|ميه|شربت|اشرب)/i.test(text)) {
      const rawVal = parseFloat(waterMatch[1]);
      const unit = waterMatch[2].toLowerCase();
      const amountMl = unit === 'l' || unit === 'لتر' || unit === 'liter' ? Math.round(rawVal * 1000) : Math.round(rawVal);
      const res = await this.toolsExecutor.execute(params.userId, 'log_water', { amountMl });
      executedTools.push(res);
      return {
        providerUsed: 'local-orchestrator',
        reply: isAr
          ? `تم تسجيل **${amountMl} مل** مياه بنجاح في يومك.\n${res.summary}`
          : `Logged **${amountMl} ml** of water to your daily log.\n${res.summary}`,
        executedTools,
      };
    }

    // 2. Task creation intent
    if (/(add task|create task|todo|أضف مهمة|اضف مهمة|مهمة جديدة)/i.test(lower)) {
      const title = text
        .replace(/(add task|create task|todo|أضف مهمة|اضف مهمة|مهمة جديدة)[:\-]?\s*/i, '')
        .trim();
      const res = await this.toolsExecutor.execute(params.userId, 'create_task', {
        title: title || text,
      });
      executedTools.push(res);
      return {
        providerUsed: 'local-orchestrator',
        reply: isAr
          ? `تمت إضافة المهمة لجدولك: **${title || text}**`
          : `Added task to your planner: **${title || text}**`,
        executedTools,
      };
    }

    // 3. Food logging intent (e.g. "200g chicken", "أكلت 200 جرام فراخ و150 رز")
    const foodMentions = Array.from(
      text.matchAll(/(\d+)\s*(?:g|gm|grams|جرام|جم)\s+([^\d,،+و\n]+)/gi),
    );
    if (foodMentions.length > 0 || /(أكلت|اكلت|فطار|غداء|عشاء|ate|log meal|log food)/i.test(lower)) {
      for (const m of foodMentions) {
        const qty = Number(m[1]);
        const query = m[2].trim().split(/\s+/).slice(0, 3).join(' ');
        const res = await this.toolsExecutor.execute(params.userId, 'log_food', {
          mealName: 'AI Logged Meal',
          foodQuery: query,
          quantityGrams: qty,
        });
        executedTools.push(res);
      }

      if (executedTools.length > 0) {
        const lines = executedTools.map((t) => `• ${t.summary}`).join('\n');
        return {
          providerUsed: 'local-orchestrator',
          reply: isAr
            ? `سجلت بيانات الأكل من قاعدة البيانات:\n${lines}`
            : `Processed your meal against the verified food database:\n${lines}`,
          executedTools,
        };
      }
    }

    // 4. Weekly report intent
    if (/(week|weekly|أسبوع|اسبوع|تقرير|قارن)/i.test(lower)) {
      const report = await this.toolsExecutor.execute(params.userId, 'generate_weekly_report', {});
      executedTools.push(report);
      return {
        providerUsed: 'local-orchestrator',
        reply: isAr
          ? `ملخص تقريرك الأسبوعي الفعلي من بياناتك:\n• ${report.summary}\n\nلتحليل محادثة أعمق بالذكاء الاصطناعي التفاعلي، أضف \`GEMINI_API_KEY\` أو \`OPENAI_API_KEY\` في ملف \`.env\`.`
          : `Here is your live weekly report from your database:\n• ${report.summary}\n\nAdd \`GEMINI_API_KEY\` or \`OPENAI_API_KEY\` in \`.env\` for conversational LLM analysis.`,
        executedTools,
      };
    }

    // 5. Default: fetch real daily summary and give grounded overview
    const daily = await this.toolsExecutor.execute(params.userId, 'get_daily_summary', {});
    executedTools.push(daily);
    const data = daily.data as {
      nutrition: { calories: number; proteinGrams: number };
      targets: { calories: number; proteinGrams: number; waterMl: number; stepsTarget: number };
      hydration: { totalMl: number };
      activity: { steps: number };
      weight: { latestKg: number };
      completionScore: number;
    };

    const remainingCal = Math.max(0, data.targets.calories - data.nutrition.calories);
    const remainingProtein = Math.max(0, data.targets.proteinGrams - data.nutrition.proteinGrams);

    return {
      providerUsed: 'local-orchestrator',
      reply: isAr
        ? `ملخص يومك الآن من قاعدة البيانات (الإنجاز ${data.completionScore}%):\n• السعرات: ${data.nutrition.calories} / ${data.targets.calories} سعرة (متبقي ${remainingCal} سعرة)\n• البروتين: ${data.nutrition.proteinGrams}g / ${data.targets.proteinGrams}g (متبقي ${Math.round(remainingProtein)}g)\n• المياه: ${data.hydration.totalMl} / ${data.targets.waterMl} مل\n• الخطوات: ${data.activity.steps} / ${data.targets.stepsTarget}\n• الوزن الحالي: ${data.weight.latestKg} كجم\n\nتقدر تقولي مثلاً: "شربت 500 مل مياه" أو "أكلت 200 جرام فراخ و150 جرام رز" أو "أضف مهمة المشي 20 دقيقة".`
        : `Your live daily snapshot (${data.completionScore}% complete):\n• Calories: ${data.nutrition.calories} / ${data.targets.calories} kcal (${remainingCal} remaining)\n• Protein: ${data.nutrition.proteinGrams}g / ${data.targets.proteinGrams}g\n• Hydration: ${data.hydration.totalMl} / ${data.targets.waterMl} ml\n• Steps: ${data.activity.steps} / ${data.targets.stepsTarget}\n• Weight: ${data.weight.latestKg} kg\n\nTry: "log 500 ml water", "ate 200g chicken", or "weekly report".`,
      executedTools,
    };
  }
}

