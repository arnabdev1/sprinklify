package com.example.backend_spring.service;

import com.example.backend_spring.dto.ChatDtos.ChatResponse;
import com.example.backend_spring.dto.LawnDtos;
import com.example.backend_spring.dto.LawnDtos.ConversationState;
import com.example.backend_spring.dto.LawnDtos.LawnSpec;
import com.example.backend_spring.dto.LawnDtos.LawnSpec.Sprinkler;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ChatOrchestrator {

    private final LlmParserService parser;
    private final OptimizerService optimizer;
    private final GeoJsonService geojson;
    private final GeoJsonPoster poster;

    private final Map<String, ConversationState> sessions = new ConcurrentHashMap<>();

    // Expose collected conversation state for other services (e.g., Advisor)
    public LawnDtos.LawnSpec getCollectedSpec(String sessionId) {
        ConversationState state = sessions.get(sessionId);
        if (state == null) return new LawnDtos.LawnSpec();
        return state.collected;
    }

    public ChatOrchestrator(LlmParserService parser,
                            OptimizerService optimizer,
                            GeoJsonService geojson,
                            GeoJsonPoster poster) {
        this.parser = parser;
        this.optimizer = optimizer;
        this.geojson = geojson;
        this.poster = poster;
    }

    public ChatResponse handleUserMessage(String sessionId, String userText) {
        ConversationState state = sessions.computeIfAbsent(sessionId, k -> new ConversationState());
        LawnSpec acc = state.collected;

        // 🧠 1️⃣ Parse latest user message → structured fields
        LawnSpec parsed = parser.parseToSpec(userText);
        merge(acc, parsed);

        // 📝 2️⃣ Check required fields
        List<String> missing = findMissingRequired(acc);

        // Special case: "proceed" command from user
        boolean userSaidProceed = userText.trim().equalsIgnoreCase("proceed");
        if (userSaidProceed) {
            state.userApprovedProceedWithoutOptional = true;
        }

        // If still missing and user has not said "proceed" → ask for missing info
        if (!missing.isEmpty() && !state.userApprovedProceedWithoutOptional) {
            String ask = "I still need: " + String.join(", ", missing) + ".\n" +
                    "Please provide them (in cm), or type 'proceed' to continue anyway.";
            return ChatResponse.of(ask, false, null);
        }

        // 🚰 3️⃣ Compute sprinklers if not provided manually
        List<Sprinkler> sprinklers;
        if (acc.sprinklers != null && !acc.sprinklers.isEmpty()) {
            // Fill missing ranges
            for (Sprinkler s : acc.sprinklers) {
                if (s.range_cm == null) s.range_cm = acc.range_cm;
            }
            sprinklers = acc.sprinklers;
        } else {
            sprinklers = optimizer.computeSprinklers(acc);
        }

        // If top-level range was missing, infer from first sprinkler
        if ((acc.range_cm == null || acc.range_cm <= 0) && !sprinklers.isEmpty()) {
            Double candidateRange = sprinklers.get(0).range_cm;
            if (candidateRange != null && candidateRange > 0) {
                acc.range_cm = candidateRange;
            }
        }

        // 🌐 4️⃣ Build final GeoJSON
        Map<String, Object> fc = geojson.toGeoJson(acc, sprinklers);

        // 📤 5️⃣ Post GeoJSON to Flask backend for saving
        try {
            poster.postGeoJson(sessionId, fc);
            System.out.println("✅ [ChatOrchestrator] Posted GeoJSON to Flask for session " + sessionId);
        } catch (Exception e) {
            System.err.println("❌ [ChatOrchestrator] Failed to post GeoJSON to Flask: " + e.getMessage());
        }

        // 💬 6️⃣ Return chatbot response with GeoJSON
        String msg = "✅ GeoJSON is ready and has been sent to the backend! You can now run the optimizer.";
        return ChatResponse.of(msg, true, fc);
    }

    // ---------------------------------------------------------
    // 🔧 Helper methods
    // ---------------------------------------------------------
    private List<String> findMissingRequired(LawnSpec s) {
        List<String> out = new ArrayList<>();
        if (s.shape == null || s.shape.isBlank()) out.add("lawn shape");
        if (s.width_cm == null || s.width_cm <= 0) out.add("lawn width (cm)");
        if (s.height_cm == null || s.height_cm <= 0) out.add("lawn height (cm)");
        if (s.range_cm == null || s.range_cm <= 0) out.add("sprinkler range (cm)");
        return out;
    }

    private void merge(LawnSpec acc, LawnSpec add) {
        if (add == null) return;
        if (isNonEmpty(add.shape)) acc.shape = add.shape;
        if (pos(add.width_cm)) acc.width_cm = add.width_cm;
        if (pos(add.height_cm)) acc.height_cm = add.height_cm;
        if (pos(add.range_cm)) acc.range_cm = add.range_cm;
        if (pos(add.radius_cm)) acc.radius_cm = add.radius_cm;
        if (add.sprinkler_count != null && add.sprinkler_count > 0) acc.sprinkler_count = add.sprinkler_count;

        if (add.sprinklers != null && !add.sprinklers.isEmpty()) {
            acc.sprinklers = add.sprinklers;
        }
        if (!isNonEmpty(acc.shape)) acc.shape = "rectangle";
    }

    private boolean isNonEmpty(String s) {
        return s != null && !s.isBlank();
    }

    private boolean pos(Double d) {
        return d != null && d > 0;
    }
}