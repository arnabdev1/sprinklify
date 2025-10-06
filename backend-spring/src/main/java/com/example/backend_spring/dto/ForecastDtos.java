package com.example.backend_spring.dto;

import java.util.Map;

public class ForecastDtos {
    public static class ForecastRequest {
        public String sessionId;
        public Double waterSavingsPct; // e.g., 15.0
        public Double litersSaved; // liters saved per household (or per-lawn baseline)
        public Map<String,Object> extras; // optional extra metrics (baseline, optimized)
    }

    public static class ForecastResponse {
        public String reportText;

        public static ForecastResponse of(String txt) {
            ForecastResponse r = new ForecastResponse();
            r.reportText = txt;
            return r;
        }
    }
}
