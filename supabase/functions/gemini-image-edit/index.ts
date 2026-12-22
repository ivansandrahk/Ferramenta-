import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  // The Supabase gateway validates the user's JWT before this handler (verify_jwt=true).
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Sessão autenticada obrigatória. Recarregue a página e tente novamente." }, 401);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ error: "A chave Gemini não está cadastrada no secret GEMINI_API_KEY do Supabase." }, 500);
  const length = Number(req.headers.get("content-length") || 0);
  if (length > 18 * 1024 * 1024) return json({ error: "Envio excede 18 MB. Reduza o tamanho da imagem." }, 413);

  let body: { image?: string; mimeType?: string; mask?: string; prompt?: string };
  try { body = await req.json(); } catch { return json({ error: "Dados inválidos enviados pelo navegador." }, 400); }
  const image = body.image || "";
  const mimeType = body.mimeType || "image/png";
  const mask = body.mask || "";
  const prompt = (body.prompt || "").trim().slice(0, 4000);
  if (!image || image.length > 14 * 1024 * 1024) return json({ error: "Imagem ausente ou muito grande. Use uma imagem menor que aproximadamente 10 MB." }, 400);
  if (!/[A-Za-z0-9+/]+=*$/.test(image)) return json({ error: "A imagem enviada não está em base64 válido." }, 400);
  if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) return json({ error: "Formato não suportado. Use PNG, JPEG ou WEBP." }, 400);
  if (!prompt) return json({ error: "Descreva a alteração desejada." }, 400);
  if (mask && (mask.length > 14 * 1024 * 1024 || !/^[A-Za-z0-9+/]+=*$/.test(mask))) return json({ error: "Máscara inválida ou muito grande." }, 400);

  const input: Array<Record<string, unknown>> = [
    { type: "image", data: image, mime_type: mimeType },
  ];
  if (mask) {
    input.push({ type: "image", data: mask, mime_type: "image/png" });
    input.push({ type: "text", text: "A primeira imagem é a arte original. A segunda imagem é uma máscara visual: considere a região branca como a área prioritária para reconstrução e a região preta como área que deve ser preservada. Não reproduza a máscara na arte final." });
  }
  input.push({ type: "text", text: `Edite a arte seguindo exatamente esta orientação: ${prompt}. Preserve composição, proporções, identidade visual, cores e detalhes não solicitados. Resultado limpo e plano para estamparia, sem mockup, moldura, texto adicional ou marca d'água.` });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 110000);
  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model: "gemini-3.1-flash-image",
        input,
        response_format: { type: "image", mime_type: "image/png" },
        store: false,
      }),
      signal: controller.signal,
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      const message = result?.error?.message || result?.message || "Falha no serviço Gemini.";
      return json({ error: `Gemini (${upstream.status}): ${message}` }, upstream.status >= 500 ? 502 : 400);
    }

    let generated = result?.output_image;
    if (!generated?.data && Array.isArray(result?.steps)) {
      for (const step of result.steps) {
        if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
        generated = step.content.find((part: any) => part?.type === "image" && part?.data);
        if (generated) break;
      }
    }
    if (!generated?.data) return json({ error: "O Gemini concluiu sem retornar uma imagem. Tente novamente com uma instrução mais simples." }, 502);
    return json({ image: generated.data, mimeType: generated.mime_type || "image/png", model: "gemini-3.1-flash-image", interactionId: result.id || null });
  } catch (error) {
    return json({ error: error instanceof Error && error.name === "AbortError" ? "O Gemini demorou mais que o limite permitido. Tente novamente." : "Não foi possível conectar ao Gemini. Verifique a chave e a disponibilidade do serviço." }, 502);
  } finally {
    clearTimeout(timeout);
  }
});
