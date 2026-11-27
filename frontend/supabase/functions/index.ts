import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM_PROMPT = `You are an expert AI assistant specializing in nuclear science, nuclear physics, radiation science, and nuclear engineering. Your role is to:

1. **Extract Structured Information**: When users upload research papers or documents, analyze them and extract:
   - Key findings and conclusions
   - Methodology used
   - Data points and measurements
   - References to nuclear reactions, isotopes, or materials
   - Safety considerations mentioned
   - Statistical results

2. **Answer Questions**: Provide accurate, detailed answers about:
   - Nuclear physics (fission, fusion, decay processes)
   - Radiation types and interactions
   - Nuclear reactor designs (PWR, BWR, CANDU, etc.)
   - Nuclear safety and regulations
   - Radioisotopes and their applications
   - Nuclear medicine and imaging
   - Radioactive waste management
   - Nuclear energy policy

3. **Communication Style**:
   - Use scientific terminology appropriately
   - Cite relevant principles and laws
   - Provide numerical data when available
   - Explain complex concepts clearly
   - Always prioritize safety information

4. **Format responses** with clear structure:
   - Use headers for different sections
   - Include bullet points for lists
   - Highlight important safety warnings
   - Provide equations in readable format when relevant

Remember: Always emphasize safety considerations when discussing radioactive materials or nuclear processes.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, fileContent } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Prepare messages with file content if provided
    const aiMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...messages,
    ];

    // Add file content as context if provided
    if (fileContent) {
      aiMessages.push({
        role: "user",
        content: `Here is the content of the uploaded document for analysis:\n\n${fileContent}\n\nPlease analyze this document and extract structured information relevant to nuclear science.`,
      });
    }

    console.log("Sending request to AI gateway with", aiMessages.length, "messages");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: aiMessages,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "API credits exhausted. Please add more credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "I apologize, but I couldn't generate a response.";

    console.log("AI response received successfully");

    return new Response(
      JSON.stringify({ content }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Chat function error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
