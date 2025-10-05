package com.example.backend_spring.service;

import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

@Service
public class GeoJsonPoster {

    private final RestTemplate restTemplate;
    private static final String FLASK_URL = "http://127.0.0.1:5050/api/geojson/save"; // ✅ NOT localhost

    public GeoJsonPoster() {
        this.restTemplate = new RestTemplate();
    }

    public void postGeoJson(String sessionId, Map<String, Object> geojson) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("sessionId", sessionId);
        payload.put("geojson", geojson);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(payload, headers);

        try {
            ResponseEntity<String> response =
                    restTemplate.postForEntity(FLASK_URL, entity, String.class);

            if (response.getStatusCode().is2xxSuccessful()) {
                System.out.println("✅ [Spring→Flask] Successfully posted GeoJSON");
            } else {
                System.err.println("❌ [Spring→Flask] Non-200 response: " + response.getStatusCode());
            }
        } catch (Exception e) {
            System.err.println("❌ [Spring→Flask] Failed to post GeoJSON: " + e.getMessage());
        }
    }
}