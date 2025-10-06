package com.example.backend_spring.dto;

import java.util.Map;

public class SummarizeDtos {
    public static class SummarizeRequest {
        public String sessionId;
        public Map<String,Object> payload; // expected to contain plan and geojson and optional __summaryInstruction
    }

    public static class SummarizeResponse {
        public String reportText;

        public static SummarizeResponse of(String txt) {
            SummarizeResponse r = new SummarizeResponse();
            r.reportText = txt;
            return r;
        }
    }
}
