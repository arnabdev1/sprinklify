package com.example.backend_spring.service;

import com.example.backend_spring.dto.ForecastDtos.ForecastRequest;
import com.example.backend_spring.dto.ForecastDtos.ForecastResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.stereotype.Service;

@Service
public class ForecastService {

    private final ChatClient chatClient;
    private final ChatOrchestrator orchestrator;
    private final ObjectMapper mapper = new ObjectMapper();

    public ForecastService(ChatClient.Builder builder, ChatOrchestrator orchestrator) {
        this.chatClient = builder.build();
        this.orchestrator = orchestrator;
    }

    public ForecastResponse generateForecast(ForecastRequest req) {
        if (req == null) throw new IllegalArgumentException("request required");

        // include any collected spec if available for the session
        String collectedJson = "{}";
        try {
            if (req.sessionId != null && !req.sessionId.isBlank()) {
                Object collected = orchestrator.getCollectedSpec(req.sessionId);
                collectedJson = mapper.writeValueAsString(collected);
            }
        } catch (Exception e) {
            System.err.println("[ForecastService] failed to serialize collected spec: " + e.getMessage());
        }

        String system = "You are a concise forecasting assistant specialized in translating percent savings and liters saved into long-term water and cost projections. "
                + "Produce a clear table or bullet list with: daily, monthly, yearly, 10-year projections in liters and in monetary savings (USD). "
                + "Assume $15.21 per 1,000 gallons when converting liters->gallons->money. Use helpful context and label units. Keep the report structured for display.\n\n"
                + "Previously collected lawn spec: " + collectedJson + "\n\n";

        String payload = "Forecast request:\n" +
                "waterSavingsPct: " + (req.waterSavingsPct == null ? "N/A" : req.waterSavingsPct.toString()) + "\n" +
                "litersSaved: " + (req.litersSaved == null ? "N/A" : req.litersSaved.toString()) + "\n" +
                "extras: " + (req.extras == null ? "{}" : req.extras.toString()) + "\n";

        try {
            String content = chatClient.prompt()
                    .system(system)
                    .user(payload)
                    .call()
                    .content();

            // sanitize
            content = content == null ? "" : content.trim();
            if (content.startsWith("```")) {
                int firstBrace = content.indexOf("{");
                int lastBrace = content.lastIndexOf("}");
                if (firstBrace != -1 && lastBrace != -1 && lastBrace > firstBrace) {
                    content = content.substring(firstBrace, lastBrace + 1);
                } else {
                    int idx = content.indexOf('\n');
                    if (idx != -1) content = content.substring(idx).trim();
                    if (content.endsWith("```")) content = content.substring(0, content.length()-3).trim();
                }
            }
            return ForecastResponse.of(content);
        } catch (Exception e) {
            System.err.println("[ForecastService] forecast call failed: " + e.getMessage());
            e.printStackTrace();
            return ForecastResponse.of("❌ Forecast generation failed: " + e.getMessage());
        }
    }
}