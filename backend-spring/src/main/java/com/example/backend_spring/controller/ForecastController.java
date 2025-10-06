package com.example.backend_spring.controller;

import com.example.backend_spring.dto.ForecastDtos.ForecastRequest;
import com.example.backend_spring.dto.ForecastDtos.ForecastResponse;
import com.example.backend_spring.service.ForecastService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/forecast")
@CrossOrigin(origins = "*")
public class ForecastController {

    private final ForecastService forecastService;

    public ForecastController(ForecastService forecastService) {
        this.forecastService = forecastService;
    }

    @PostMapping(value = "/report", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ForecastResponse report(@RequestBody ForecastRequest req) {
        return forecastService.generateForecast(req);
    }
}
