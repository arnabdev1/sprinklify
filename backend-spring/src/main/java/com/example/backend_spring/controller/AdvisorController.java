package com.example.backend_spring.controller;

import com.example.backend_spring.dto.ChatDtos.ChatRequest;
import com.example.backend_spring.dto.ChatDtos.ChatResponse;
import com.example.backend_spring.service.AdvisorService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/advisor")
@CrossOrigin(origins = "*")
public class AdvisorController {

    private final AdvisorService advisorService;

    public AdvisorController(AdvisorService advisorService) {
        this.advisorService = advisorService;
    }

    @PostMapping(value = "/chat", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ChatResponse chat(@RequestBody ChatRequest req) {
        return advisorService.chatAdvisor(req);
    }

    // Debug: return collected LawnSpec for a session (useful to verify memory)
    @GetMapping(value = "/session/{sessionId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public Object getSessionSpec(@PathVariable String sessionId) {
        return advisorService.getCollectedSpec(sessionId);
    }

    // Allow frontend to store advisor-specific context for a session (e.g., parsed LawnSpec)
    @PostMapping(value = "/context", consumes = MediaType.APPLICATION_JSON_VALUE)
    public void postContext(@RequestBody java.util.Map<String,Object> payload) {
        String sessionId = (String) payload.get("sessionId");
        Object context = payload.get("context");
        if (sessionId == null || sessionId.isBlank()) throw new IllegalArgumentException("sessionId required");
        advisorService.storeContext(sessionId, context);
    }
}
