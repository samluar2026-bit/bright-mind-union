export const imageSettings = {
  baseURL: "https://ai.gateway.lovable.dev",
  model: "openai/gpt-image-2",
  editModel: "openai/gpt-image-2.5-sunburst",
};

function lovableImageHeaders(): HeadersInit {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    throw new Error("Falta LOVABLE_API_KEY. Configura la clave administrada de Lovable AI en el entorno del servidor.");
  }
  return {
    Authorization: `Bearer ${apiKey}`,
    "Lovable-API-Key": apiKey,
    "X-Lovable-AIG-SDK": "tanstack-ai",
    "Content-Type": "application/json",
  };
}

export function generateImage(prompt: string, stream = true, signal?: AbortSignal) {
  return fetch(`${imageSettings.baseURL}/v1/images/generations`, {
    method: "POST",
    headers: lovableImageHeaders(),
    body: JSON.stringify({ model: imageSettings.model, prompt, ...(stream ? { stream: true, partial_images: 1 } : {}) }),
    signal: signal ?? null,
  });
}

export async function editImage(prompt: string, imageDataUrl: string, signal?: AbortSignal) {
  return fetch(`${imageSettings.baseURL}/v1/images/edits`, {
    method: "POST",
    headers: lovableImageHeaders(),
    body: JSON.stringify({
      model: imageSettings.editModel,
      images: [{ image_url: imageDataUrl }],
      prompt,
      output_format: "png",
    }),
    signal: signal ?? null,
  });
}
