import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

const DEFAULT_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb'; // George — warm tour guide voice
const DEFAULT_MODEL_ID = 'eleven_v4_turbo';

export interface SynthesizeSpeechParams {
  text: string;
  apiKey: string;
  voiceId?: string;
}

export async function synthesizeMonumentSpeech({
  text,
  apiKey,
  voiceId = DEFAULT_VOICE_ID,
}: SynthesizeSpeechParams): Promise<string> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey || trimmedKey === 'your_eleven_labs_api_key_here') {
    throw new Error(
      'Missing ElevenLabs API key. Set EXPO_PUBLIC_ELEVEN_LABS_API_KEY in .env or enter it in API Key.'
    );
  }

  const resolvedVoiceId = voiceId?.trim() || DEFAULT_VOICE_ID;
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(resolvedVoiceId)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': trimmedKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: DEFAULT_MODEL_ID,
      voice_settings: {
        stability: 0.66,
        similarity_boost: 0.75,
      },
    }),
  });

  if (!response.ok) {
    let message = `ElevenLabs request failed (${response.status}).`;
    try {
      const errJson = (await response.json()) as { detail?: { message?: string } | string };
      if (typeof errJson.detail === 'string') {
        message = errJson.detail;
      } else if (errJson.detail?.message) {
        message = errJson.detail.message;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  const buffer = await response.arrayBuffer();
  if (!buffer || buffer.byteLength === 0) {
    throw new Error('ElevenLabs returned empty audio data.');
  }

  if (Platform.OS === 'web') {
    const blob = new Blob([buffer], { type: 'audio/mpeg' });
    return URL.createObjectURL(blob);
  }

  const file = new File(Paths.cache, `monument-guide-${Date.now()}.mp3`);
  file.create({ overwrite: true });
  file.write(new Uint8Array(buffer));
  return file.uri;
}
