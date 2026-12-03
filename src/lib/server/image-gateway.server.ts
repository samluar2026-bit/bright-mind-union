export const imageSettings = {
  baseURL: "https://ai.gateway.lovable.dev",
  model: "openai/gpt-image-2.5-sunburst",
};

export function generateImage(apiKey: string, prompt: string, stream = true, signal?: AbortSignal) {
  return fetch(`${imageSettings.baseURL}/v1/images/generations`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: imageSettings.model, prompt, ...(stream ? { stream: true, partial_images: 1 } : {}) }),
    signal: signal ?? null,
  });
}


export async function editImage(apiKey: string, prompt: string, imageDataUrl: string, signal?: AbortSignal) {
  return fetch(`${imageSettings.baseURL}/v1/images/edits`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: imageSettings.model,
      images: [{ image_url: imageDataUrl }],
      prompt,
      output_format: "png",
    }),
    signal: signal ?? null,
  });
}
