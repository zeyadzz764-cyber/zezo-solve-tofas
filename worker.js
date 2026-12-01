export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const reply = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      });

    if (request.method !== "POST") {
      return reply({ error: "استخدم POST" }, 405);
    }

    try {
      if (!env.OPENAI_API_KEY) {
        return reply({ error: "مفتاح الذكاء الاصطناعي غير مضاف" }, 500);
      }

      const body = await request.json();
      const question = body.question || "";
      const imageBase64 = body.image_base64;
      const imageType = body.image_type || "image/jpeg";

      if (!question.trim() && !imageBase64) {
        return reply({ error: "اكتب السؤال أو ارفع صورة" }, 400);
      }

      const content = [];

      if (question.trim()) {
        content.push({
          type: "input_text",
          text: question
        });
      }

      if (imageBase64) {
        content.push({
          type: "input_image",
          image_url: `data:${imageType};base64,${imageBase64}`
        });
      }

      const response = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "gpt-4.1-mini",
            instructions: "أجب عن السؤال بدقة باللغة العربية. اشرح خطوات الحل بوضوح وبأسلوب بسيط. إذا كان السؤال اختيار من متعدد، حدد الإجابة الصحيحة واشرح السبب.",
            input: [{
              role: "user",
              content
            }]
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        return reply({
          error: result.error?.message || "حدث خطأ في الاتصال بالذكاء الاصطناعي"
        }, response.status);
      }

      const answer = (result.output || [])
        .flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");

      return reply({ answer });

    } catch (error) {
      return reply({ error: error.message || "حدث خطأ غير متوقع" }, 500);
    }
  }
};
