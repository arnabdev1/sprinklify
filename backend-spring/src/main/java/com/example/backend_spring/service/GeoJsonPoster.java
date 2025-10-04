package com.example.backend_spring.service;

import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

@Service
public class GeoJsonPoster {
    private final RestTemplate restTemplate = new RestTemplate();
    private static final String FLASK_URL = "http://localhost:5050/api/geojson/save";

    public void postGeoJson(String sessionId, Object geojson) {
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("sessionId", sessionId);
            payload.put("geojson", geojson);

            System.out.println("📤 [Spring] Posting GeoJSON to Flask: " + payload);

            var response = restTemplate.postForEntity(FLASK_URL, payload, String.class);

            System.out.println("✅ [Spring] Flask responded with: " + response.getStatusCode() + " " + response.getBody());
        } catch (Exception e) {
            System.err.println("❌ [Spring] Failed to post GeoJSON to Flask: " + e.getMessage());
            e.printStackTrace();
        }
    }
}
