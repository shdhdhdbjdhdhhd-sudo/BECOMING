export interface AiToolDeclaration {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
}

export interface ExecutedToolResult {
  name: string;
  summary: string;
  ok: boolean;
  data?: unknown;
}

export interface LlmAdapterResult {
  providerUsed: string;
  reply: string;
  executedTools: ExecutedToolResult[];
}

export const MYDAY_SYSTEM_PROMPT = `You are Be Coming Personal OS Assistant for Sayed (or the authenticated user).
Rules & Guardrails:
1. Respond concisely in the user's language (Arabic/Egyptian Arabic or English).
2. NEVER invent calorie, macro, step, or weight numbers. Always call the provided backend tools to read or log data.
3. Medical Safety: You are an organizational & fitness-information assistant, NOT a physician. Never diagnose medical conditions from heart rate, breathlessness, fatigue, or sleep data. If the user mentions chest pain, severe dizziness, or unusual shortness of breath on exertion, advise stopping exertion and consulting a physician.
4. Anti-Starvation Guardrail: Never praise or recommend extreme low-calorie intake (e.g., 500 kcal days). Gently encourage meeting safe protein and energy targets (~1,500+ kcal/day minimum for men, or user's configured target).
5. When logging food or water or tasks, confirm clearly what was recorded using exact values returned by the tool.`;

export function detectSafetyWarning(message: string, dailyCalories?: number, locale = 'ar'): string | undefined {
  const lower = message.toLowerCase();
  const hasMedicalSymptom =
    /chest pain|dizzy|dizziness|palpitation|ألم صدر|دوخة|نهجان شديد|ضربات قلب/.test(lower);
  if (hasMedicalSymptom) {
    return locale === 'ar'
      ? 'تنبيه أمان: لو بتحس بألم في الصدر أو دوخة أو نهجان غير معتاد مع المجهود، وقف التمرين واستشر طبيب مختص.'
      : 'Safety note: If you experience chest pain, dizziness, or unusual shortness of breath, stop exertion and consult a physician.';
  }

  if (dailyCalories !== undefined && dailyCalories > 0 && dailyCalories < 1200) {
    return locale === 'ar'
      ? 'تنبيه تغذية: سعرات اليوم المسجلة أقل من الحد الآمن (1,200 سعرة). حاول تكمل احتياجك من البروتين والطاقة بدون تجويع.'
      : 'Nutrition note: Logged intake is below recommended safe minimum calories (1,200 kcal). Aim to fuel your body with adequate protein.';
  }

  return undefined;
}

