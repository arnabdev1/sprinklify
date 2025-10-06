package com.example.backend_spring.service;

import com.example.backend_spring.dto.SummarizeDtos.SummarizeRequest;
import com.example.backend_spring.dto.SummarizeDtos.SummarizeResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

@Service
public class SummarizerService {

    private final ChatClient chatClient;
    private final ChatOrchestrator orchestrator;
    private final ObjectMapper mapper = new ObjectMapper();

    public SummarizerService(ChatClient.Builder builder, ChatOrchestrator orchestrator) {
        this.chatClient = builder.build();
        this.orchestrator = orchestrator;
    }

    public SummarizeResponse summarizePlan(SummarizeRequest req) {
        if (req == null) throw new IllegalArgumentException("request required");

        // include any collected spec if available for the session
        String collectedJson = "{}";
        try {
            if (req.sessionId != null && !req.sessionId.isBlank()) {
                Object collected = orchestrator.getCollectedSpec(req.sessionId);
                collectedJson = mapper.writeValueAsString(collected);
            }
        } catch (Exception e) {
            System.err.println("[SummarizerService] failed to serialize collected spec: " + e.getMessage());
        }

    String system = "You are a technical summarizer focused on sprinkler plan interpretation.\n"
        + "INSTRUCTIONS: Start the response with the exact heading:\n"
        + "Summary of Optimized Sprinkler plan:\\n\\n" 
        + "Do NOT begin with conversational preambles like 'Okay', 'I will', or 'Here is'. Avoid repeating raw JSON values without interpretation.\n"
        + "Given a full plan.json and geojson describing sprinkler rotations and flow levels, your task is to:\n"
        + "- Explain one full rotation of every sprinkler and how flow levels change over time.\n"
        + "- Identify where overlaps occur and explain how flows should decrease to avoid overwatering.\n"
        + "- Identify where sprinkler radar falls outside the lawn and explain flow reductions to avoid waste.\n"
        + "- Assume waterflow levels are integers from 1..10 and describe the desired level at each time entry.\n"
        + "- If the plan.json may not properly reduce flow where needed, describe the intended behavior (what should happen), not just the mistaken value.\n"
        + "Formatting rules: For each time entry, list sprinkler id, intended rotation angle/sector, and target flow level as a compact bullet or table row.\n"
        + "Interpretation rule: Provide at least one explanatory sentence describing movement/intent for every five data lines (i.e., after every up-to-five entries include one clear explanation sentence).\n"
        + "Keep the output focused, structured, and concise.\n\n"
        + "Previously collected lawn spec: " + collectedJson + "\n\n";

        String userPayload = "Summarizer request:\n";
        try {
            if (req.payload != null) {
                Object instr = req.payload.get("__summaryInstruction");
                if (instr != null) userPayload += "Instruction:\n" + instr.toString() + "\n\n";

                Object plan = req.payload.get("plan");
                if (plan != null) userPayload += "Plan JSON:\n" + mapper.writerWithDefaultPrettyPrinter().writeValueAsString(plan) + "\n\n";

                Object geo = req.payload.get("geojson");
                if (geo != null) userPayload += "GeoJSON:\n" + mapper.writerWithDefaultPrettyPrinter().writeValueAsString(geo) + "\n\n";
            }
        } catch (Exception e) {
            System.err.println("[SummarizerService] failed to serialize payload: " + e.getMessage());
        }

        try {
            String content = chatClient.prompt()
                    .system(system)
                    .user(userPayload)
                    .call()
                    .content();

            content = content == null ? "" : content.trim();
            return SummarizeResponse.of(content);
        } catch (Exception e) {
            System.err.println("[SummarizerService] summarize call failed: " + e.getMessage());
            e.printStackTrace();
            return SummarizeResponse.of("❌ Summarizer error: " + e.getMessage());
        }
    }
}
