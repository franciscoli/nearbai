const GEMINI_MODEL = 'gemini-3.5-flash-lite';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

export interface GenerateMonumentStoryParams {
  monumentName: string;
  address?: string;
  description?: string;
  personaPrompt?: string;
  apiKey: string;
}

export async function generateMonumentStory({
  monumentName,
  address,
  description,
  personaPrompt,
  apiKey,
}: GenerateMonumentStoryParams): Promise<string> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_gemini_api_key_here') {
    throw new Error(
      'Missing Gemini API key. Set EXPO_PUBLIC_GEMINI_API_KEY in .env or enter it in API Key.'
    );
  }

  const contextLines = [
    `Place: ${monumentName}`,
    address ? `Location: ${address}` : null,
    description ? `Summary: ${description}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const roleInstruction =
    personaPrompt?.trim() ||
    'You are a friendly walking tour guide. Share what makes this place special and one detail to look for right now.';

  const prompt = `${roleInstruction}\nA traveler has just arrived at this spot. Speak in character in a calm, narrative storytelling style (2-3 sentences, max 75 words), weaving in the history and origin of the place when known.\n\n${contextLines}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    trimmedKey
  )}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 180,
      },
    }),
  });

  const data = (await response.json()) as GeminiResponse;

  if (!response.ok) {
    throw new Error(data.error?.message || `Gemini request failed (${response.status}).`);
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}
