package com.example.backend_spring.service;

import com.example.backend_spring.dto.LawnDtos.LawnSpec;
import com.example.backend_spring.dto.LawnDtos.LawnSpec.Sprinkler;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class GeoJsonService {

    public Map<String,Object> toGeoJson(LawnSpec spec, List<Sprinkler> sprinklers) {
        List<Map<String,Object>> features = new ArrayList<>();

        // Lawn polygon (rectangle or rounded_rectangle treated as rectangle outline)
        if ("circle".equalsIgnoreCase(spec.shape) && spec.radius_cm != null) {
            // Approximate circle as polygon
            features.add(circleFeature(spec));
        } else {
            // default rectangle
            features.add(rectFeature(spec));
        }

        // Sprinklers as points
        for (int i = 0; i < sprinklers.size(); i++) {
            Sprinkler s = sprinklers.get(i);
            Map<String,Object> f = new HashMap<>();
            f.put("type", "Feature");

            Map<String,Object> props = new HashMap<>();
            props.put("name", "sprinkler");
            props.put("range_cm", s.range_cm != null ? s.range_cm : spec.range_cm);
            props.put("id", "S" + (i + 1));
            f.put("properties", props);

            Map<String,Object> geom = new HashMap<>();
            geom.put("type", "Point");
            geom.put("coordinates", List.of(s.x_cm, s.y_cm));
            f.put("geometry", geom);

            features.add(f);
        }

        Map<String,Object> fc = new HashMap<>();
        fc.put("type", "FeatureCollection");
        fc.put("features", features);
        return fc;
    }

    private Map<String,Object> rectFeature(LawnSpec spec) {
        double W = spec.width_cm;
        double H = spec.height_cm;

        List<List<Double>> ring = List.of(
                List.of(0.0, 0.0),
                List.of(W, 0.0),
                List.of(W, H),
                List.of(0.0, H),
                List.of(0.0, 0.0)
        );

        Map<String,Object> f = new HashMap<>();
        f.put("type", "Feature");
        Map<String,Object> props = new HashMap<>();
        props.put("name", "lawn");
        props.put("shape", spec.shape);
        f.put("properties", props);

        Map<String,Object> geom = new HashMap<>();
        geom.put("type", "Polygon");
        geom.put("coordinates", List.of(ring));
        f.put("geometry", geom);

        return f;
    }

    private Map<String,Object> circleFeature(LawnSpec spec) {
        double cx = spec.width_cm / 2.0;
        double cy = spec.height_cm / 2.0;
        double r  = spec.radius_cm;

        int n = 64;
        List<List<Double>> ring = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            double t = 2 * Math.PI * i / n;
            ring.add(List.of(cx + r * Math.cos(t), cy + r * Math.sin(t)));
        }
        ring.add(ring.get(0)); // close

        Map<String,Object> f = new HashMap<>();
        f.put("type", "Feature");
        Map<String,Object> props = new HashMap<>();
        props.put("name", "lawn");
        props.put("shape", spec.shape);
        f.put("properties", props);

        Map<String,Object> geom = new HashMap<>();
        geom.put("type", "Polygon");
        geom.put("coordinates", List.of(ring));
        f.put("geometry", geom);
        return f;
    }
}
