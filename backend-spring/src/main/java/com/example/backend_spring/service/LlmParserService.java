package com.example.backend_spring.service;

import com.example.backend_spring.dto.LawnDtos.LawnSpec;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

@Service
public class LlmParserService {

    private final ChatClient chatClient;
    private final ObjectMapper mapper = new ObjectMapper();

    public LlmParserService(ChatClient.Builder builder) {
        this.chatClient = builder.build(); // ✅ auto-configured with Gemini (OpenAI compat mode)
    }

    public LawnSpec parseToSpec(String userText) {
        String system = """
            You are a strict JSON parser for lawn descriptions.
            Extract ONLY the fields in this JSON schema and return VALID JSON (no markdown, no extra text):

            {
              "shape": "rectangle | rounded_rectangle | circle | l_shape",
              "width_cm": number | null,
              "height_cm": number | null,
              "range_cm": number | null,
              "sprinkler_count": number | null,
              "radius_cm": number | null,
              "sprinklers": [
                { "x_cm": number, "y_cm": number, "range_cm": number | null }
              ] | null
            }

            Rules:
            - Dimensions and coordinates are centimeters.
            - If user gives feet/meters, convert to centimeters.
            - If a field is missing, set it to null.
            - If user specified sprinklers, include them in 'sprinklers' with coordinates in cm.
            - If user refers to rounded corners, set shape to "rounded_rectangle".
            - If shape is L-shaped, set shape to "l_shape". (We'll handle later.)
            - Always set range_cm at the top level, even if you also specify it per-sprinkler.
            Return ONLY raw JSON. Do not include ```json, explanations, or any extra text.
            Your output must begin with "{" and end with "}".
        """;

        try {
            // 👉 Call Gemini
            String content = chatClient.prompt()
                    .system(system)
                    .user("Extract spec from:\n" + userText)
                    .call()
                    .content();

            // 🔎 Log raw Gemini output
            System.out.println("🔎 Raw LLM output:\n" + content);

            // 🚿 Sanitize: strip markdown fences if present
            content = content.trim();
            if (content.startsWith("```")) {
                int firstBrace = content.indexOf("{");
                int lastBrace = content.lastIndexOf("}");
                if (firstBrace != -1 && lastBrace != -1) {
                    content = content.substring(firstBrace, lastBrace + 1);
                }
            }

            // ✅ Parse JSON into LawnSpec
            return mapper.readValue(content, LawnSpec.class);

        } catch (Exception e) {
            System.err.println("⚠️ Failed to parse LLM output as LawnSpec");
            e.printStackTrace();
            return new LawnSpec(); // fallback
        }
    }
}