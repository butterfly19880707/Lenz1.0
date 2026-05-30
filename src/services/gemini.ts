import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface RecognitionResult {
  objectName: string;
  chinese: {
    word: string;
    pinyin: string;
    meaning: string;
  };
  japanese: {
    word: string;
    reading: string;
    meaning: string;
  };
  english: {
    word: string;
    pronunciation: string;
    meaning: string;
  };
  context: string;
}

export async function recognizeObject(base64Image: string): Promise<RecognitionResult | null> {
  try {
    const model = "gemini-3-flash-preview";
    
    const prompt = `
      Analyze this image and identify the primary physical object.
      Provide the following information in JSON format:
      {
        "objectName": "Common English name",
        "chinese": {
          "word": "Simplified Chinese word",
          "pinyin": "Pinyin with tone marks",
          "meaning": "Brief meaning in English"
        },
        "japanese": {
          "word": "Japanese word (Kanji/Kana)",
          "reading": "Furigana/Romaji",
          "meaning": "Brief meaning in English"
        },
        "english": {
          "word": "English word",
          "pronunciation": "Phonetic pronunciation",
          "meaning": "Brief definition"
        },
        "context": "A short educational sentence about this object in English, Chinese, and Japanese."
      }
    `;

    const result = await ai.models.generateContent({
      model,
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Image.split(",")[1],
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = result.text;
    if (!text) return null;
    
    return JSON.parse(text) as RecognitionResult;
  } catch (error) {
    console.error("Recognition failed:", error);
    return null;
  }
}

export async function generateSpeech(text: string, language: 'en' | 'jp' | 'zh'): Promise<string | null> {
  try {
    const model = "gemini-2.5-flash-preview-tts";
    let prompt = "";
    let voiceName = "";

    if (language === 'jp') {
      prompt = `日本語で発音してください: ${text}`;
      voiceName = 'Kore';
    } else if (language === 'zh') {
      prompt = `请用中文发音: ${text}`;
      voiceName = 'Puck'; // Using Puck for Chinese as a common choice or check available
    } else {
      prompt = `Pronounce this clearly in English: ${text}`;
      voiceName = 'Zephyr';
    }

    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (error) {
    console.error("Speech generation failed:", error);
    return null;
  }
}
