
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { SYSTEM_PROMPT } from "../constants";

/**
 * 分析动作并生成解读
 * 采用抽样策略减少上传体积，提高部署环境稳定性
 */
export const analyzeMovementAndRead = async (
  question: string,
  frames: string[], 
  spreadType: string
): Promise<string> => {
  // 直接使用注入的 API_KEY，不进行本地逻辑判断
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // 从录制的序列中均匀采样 3-4 帧关键帧，足以让 Gemini 理解动作趋势
  const samplingRate = Math.max(1, Math.floor(frames.length / 4));
  const selectedFrames = frames.filter((_, i) => i % samplingRate === 0).slice(0, 4);
  
  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { text: `占卜者的问题: "${question}"。以下是其凝聚心智时的动作轨迹残影。请通过手势力度、速度和流畅度感应其当下的能量状态，并以此为基准抽取塔罗牌。` },
        ...selectedFrames.map(frame => ({
          inlineData: {
            data: frame.split(',')[1],
            mimeType: 'image/jpeg'
          }
        })),
        { text: `仪式类型: ${spreadType}` }
      ]
    },
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.8,
    }
  });

  if (!response.text) throw new Error("Empty Oracle Response");
  return response.text;
};

/**
 * 生成灵识成像（动漫风格）
 */
export const generateAnimeVision = async (frameBase64: string): Promise<string | null> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: frameBase64.split(',')[1],
              mimeType: 'image/jpeg',
            },
          },
          {
            text: 'An ethereal, high-quality cinematic anime style illustration of a mystical tarot seeker. Glowing aura, golden magical particles, mysterious background, maintaining the original hand posture and soul of the input image.',
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
        },
      },
    });

    // 寻找返回的图像部分
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (error) {
    console.warn("Vision generation skipped due to env constraints:", error);
    return null;
  }
};
