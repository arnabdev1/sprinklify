package com.example.backend_spring.controller;

import com.example.backend_spring.dto.ChatDtos.ChatRequest;
import com.example.backend_spring.dto.ChatDtos.ChatResponse;
import com.example.backend_spring.service.ChatOrchestrator;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/chat")
@CrossOrigin(origins = "*")
public class ChatController {

    private final ChatOrchestrator orchestrator;

    public ChatController(ChatOrchestrator orchestrator) {
        this.orchestrator = orchestrator;
    }

    @PostMapping(value = "/message", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ChatResponse chat(@RequestBody ChatRequest req) {
        if (req.sessionId == null || req.sessionId.isBlank()) {
            throw new IllegalArgumentException("sessionId is required");
        }
        if (req.message == null || req.message.isBlank()) {
            throw new IllegalArgumentException("message is required");
        }
        return orchestrator.handleUserMessage(req.sessionId, req.message);
    }
}
