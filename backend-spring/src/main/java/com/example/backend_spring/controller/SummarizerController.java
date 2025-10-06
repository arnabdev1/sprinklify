package com.example.backend_spring.controller;

import com.example.backend_spring.dto.SummarizeDtos.SummarizeRequest;
import com.example.backend_spring.dto.SummarizeDtos.SummarizeResponse;
import com.example.backend_spring.service.SummarizerService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/summarize")
@CrossOrigin(origins = "*")
public class SummarizerController {

    private final SummarizerService summarizerService;

    public SummarizerController(SummarizerService summarizerService) {
        this.summarizerService = summarizerService;
    }

    @PostMapping(value = "/plan", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public SummarizeResponse summarize(@RequestBody SummarizeRequest req) {
        return summarizerService.summarizePlan(req);
    }
}
