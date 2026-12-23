const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_PRO_MODEL = 'gemini-2.5-pro';
const postcardCache = new Map<string, string[]>();

export async function curatePostcardMustSees({
  city,
  country,
  apiKey,
}: {
  city: string;
  country?: string;
  apiKey: string;
}): Promise<string[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_gemini_api_key_here') {
    throw new Error(
      'Missing Gemini API key. Set EXPO_PUBLIC_GEMINI_API_KEY in .env or enter it in API Key.'
    );
  }

  const locationLabel = [city.trim(), country?.trim()].filter(Boolean).join(', ');
  const cacheKey = locationLabel.toLowerCase();
  const cached = postcardCache.get(cacheKey);
  if (cached) return cached;

  const prompt = `List the top 8 absolute MUST-SEE "postcard" places in ${locationLabel}—the iconic landmarks or legendary local institutions someone cannot miss (e.g., Colosseum in Rome, Eiffel Tower in Paris, L'Antica Pizzeria da Michele in Naples). Return ONLY a JSON array of exact place name strings.`;

  const callModel = async (model: string): Promise<string[]> => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      trimmedKey
    )}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 320,
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = (await response.json()) as GeminiResponse;
    if (!response.ok) {
      throw new Error(data.error?.message || `Gemini (${model}) request failed (${response.status}).`);
    }

    const rawText = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!rawText) return [];
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as unknown;
    return Array.isArray(parsed)
      ? parsed
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 8)
      : [];
  };

  let names: string[] = [];
  try {
    names = await callModel(GEMINI_PRO_MODEL);
  } catch {
    names = await callModel(GEMINI_MODEL);
  }

  if (names.length > 0) {
    postcardCache.set(cacheKey, names);
  }
  return names;
}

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

  const prompt = `${roleInstruction}\nA traveler has just arrived at this spot. Speak in character in a calm, narrative storytelling style (2-3 sentences, max 75 words), weaving in the history and origin of the place when known. Output ONLY natural spoken dialogue—never include stage directions, actions in asterisks (like *tips cap*), or sound effects.\n\n${contextLines}`;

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
    .replace(/\*[^*]+\*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}

export interface MonumentFollowUpParams {
  monumentName: string;
  address?: string;
  description?: string;
  personaPrompt?: string;
  previousStory: string;
  question: string;
  apiKey: string;
}

export async function answerMonumentFollowUp({
  monumentName,
  address,
  description,
  personaPrompt,
  previousStory,
  question,
  apiKey,
}: MonumentFollowUpParams): Promise<string> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_gemini_api_key_here') {
    throw new Error(
      'Missing Gemini API key. Set EXPO_PUBLIC_GEMINI_API_KEY in .env or enter it in API Key.'
    );
  }

  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) {
    throw new Error('Please enter a follow-up question.');
  }

  const contextLines = [
    `Place: ${monumentName}`,
    address ? `Location: ${address}` : null,
    description ? `Summary: ${description}` : null,
    `What you just told the traveler: ${previousStory}`,
  ]
    .filter(Boolean)
    .join('\n');

  const roleInstruction =
    personaPrompt?.trim() ||
    'You are a friendly, down-to-earth local walking guide.';

  const prompt = `${roleInstruction}\nThe traveler has a follow-up question: "${trimmedQuestion}"\nAnswer in character in a calm, narrative storytelling style (2-3 sentences, max 80 words). Output ONLY natural spoken dialogue—never include stage directions or actions in asterisks.\n\n${contextLines}`;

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
        maxOutputTokens: 200,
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
    .replace(/\*[^*]+\*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}
