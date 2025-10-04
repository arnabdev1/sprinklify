package com.example.backend_spring.dto;

import java.util.Map;

public class ChatDtos {
    public static class ChatRequest {
        public String sessionId; // required for stateful dialog
        public String message;   // user's text
    }

    public static class ChatResponse {
        public String assistantMessage; // what to show in chatbot UI
        public boolean done;            // when true, we include geojson below
        public Map<String,Object> geojson; // FeatureCollection (present when done)

        public static ChatResponse of(String msg, boolean done, Map<String,Object> geojson) {
            ChatResponse r = new ChatResponse();
            r.assistantMessage = msg;
            r.done = done;
            r.geojson = geojson;
            return r;
        }
    }
}
