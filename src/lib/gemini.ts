import { GoogleGenAI, Type } from "@google/genai";
import { ThumbnailSuggestion } from "../types";

const getAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("API key is required. Please select a paid API key in the settings.");
  }
  return new GoogleGenAI({ apiKey });
};

export async function analyzeAndGenerateThumbnail(
  competitorImage: string,
  referenceImages: string[],
  title: string,
  description: string
): Promise<string> {
  const ai = getAI();
  
  // Step 1: Analyze references
  const analysisPrompt = `
    Analyze these YouTube thumbnails. 
    One is a primary competitor, others are additional references.
    User's Video Title: "${title}"
    User's Description: "${description}"

    Identify:
    1. Color schemes that pop.
    2. Composition patterns (e.g., face on left, text on right).
    3. Typography styles.
    4. Successful visual hooks.

    Then, synthesize a highly detailed prompt for an image generator (like Imagen) to create a NEW, unique thumbnail 
    that incorporates these successful elements but remains original. 
    Focus on high CPM aesthetics: vibrance, clear focal point, emotional facial expressions (if any), and legible text context.
    The response should be ONLY the prompt for the image generator.
  `;

  const competitorPart = {
    inlineData: {
      data: competitorImage.split(',')[1],
      mimeType: "image/png"
    }
  };

  const referenceParts = referenceImages.map(img => ({
    inlineData: {
      data: img.split(',')[1],
      mimeType: "image/png"
    }
  }));

  const analysisResponse = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { text: analysisPrompt },
        competitorPart,
        ...referenceParts
      ]
    }
  });

  const refinedPrompt = analysisResponse.text || `YouTube thumbnail for "${title}", high contrast, vibrant colors, professional composition, 4k`;

  // Step 2: Generate the image
  const generationResponse = await ai.models.generateContent({
    model: 'gemini-3.1-flash-image-preview',
    contents: {
      parts: [
        { text: refinedPrompt },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
        imageSize: "1K"
      }
    }
  });

  for (const part of generationResponse.candidates[0].content.parts) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("No image was generated.");
}

export async function getThumbnailSuggestions(topic: string): Promise<ThumbnailSuggestion[]> {
  const ai = getAI();
  const prompt = `Research the current most clickable YouTube thumbnail trends for the topic: "${topic}". 
  Provide 3 distinct thumbnail concepts that are proven to have high CTR (Click-Through Rate).
  For each concept, identify the visual hook and why it works.
  Topic: ${topic}`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            concept: { type: Type.STRING },
            description: { type: Type.STRING },
            visualHook: { type: Type.STRING },
          },
          required: ["concept", "description", "visualHook"]
        }
      }
    }
  });

  const text = response.text || "[]";
  const cleanJson = text.replace(/```json\n?|```/g, "").trim();
  const suggestions: Array<{concept: string, description: string, visualHook: string}> = JSON.parse(cleanJson);
  
  const suggestionsWithImages = await Promise.all(suggestions.map(async (s) => {
    try {
      const imgPrompt = `YouTube thumbnail concept: ${s.concept}. Visual hook: ${s.visualHook}. Style: high vibrancy, professional YouTube aesthetic, clickable, 4k. Topic: ${topic}`;
      const imgRes = await ai.models.generateContent({
        model: 'gemini-3.1-flash-image-preview',
        contents: imgPrompt,
        config: {
          imageConfig: { aspectRatio: "16:9", imageSize: "1K" }
        }
      });
      
      let imageUrl = null;
      for (const part of imgRes.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          break;
        }
      }
      
      return {
        id: Math.random().toString(36).substring(7),
        concept: s.concept,
        description: s.description,
        visualHook: s.visualHook,
        exampleImageUrl: imageUrl
      };
    } catch (e) {
      console.error("Image generation for suggestion failed:", e);
      return {
        id: Math.random().toString(36).substring(7),
        concept: s.concept,
        description: s.description,
        visualHook: s.visualHook,
        exampleImageUrl: null
      };
    }
  }));

  return suggestionsWithImages;
}
