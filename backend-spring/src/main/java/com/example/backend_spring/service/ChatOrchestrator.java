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
    private final GeoJsonPoster poster; // ✅ post to Flask backend

    private final Map<String, ConversationState> sessions = new ConcurrentHashMap<>();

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

        // Parse latest user input with LLM
        LawnSpec parsed = parser.parseToSpec(userText);
        merge(acc, parsed);

        // Check if required fields are missing
        List<String> missing = findMissingRequired(acc);
        if (!missing.isEmpty()) {
            String ask = "I still need: " + String.join(", ", missing) + ".\n" +
                    "Please provide them (in cm). If you want, say \"proceed\" and I'll optimize.";
            return ChatResponse.of(ask, false, null);
        }

        // Handle explicit "proceed" from user
        if (userText.trim().equalsIgnoreCase("proceed")) {
            state.userApprovedProceedWithoutOptional = true;
        }

        // Decide sprinkler positions
        List<Sprinkler> sprinklers;
        if (acc.sprinklers != null && !acc.sprinklers.isEmpty()) {
            for (Sprinkler s : acc.sprinklers) {
                if (s.range_cm == null) s.range_cm = acc.range_cm;
            }
            sprinklers = acc.sprinklers;
        } else {
            sprinklers = optimizer.computeSprinklers(acc);
        }

        // ✅ If top-level range is null but sprinklers have valid ranges, auto-fill
        if ((acc.range_cm == null || acc.range_cm <= 0) && !sprinklers.isEmpty()) {
            Double candidateRange = sprinklers.get(0).range_cm;
            if (candidateRange != null && candidateRange > 0) {
                acc.range_cm = candidateRange;
            }
        }

        // Build GeoJSON
        Map<String, Object> fc = geojson.toGeoJson(acc, sprinklers);

        // ✅ Save GeoJSON to Flask backend
        poster.postGeoJson(sessionId, fc);

        // ✅ Simplified chatbot message
        String msg = "GeoJSON is ready! Proceeding to the machine learning sprinkler optimizer model";

        return ChatResponse.of(msg, true, fc);
    }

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