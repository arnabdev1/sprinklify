package com.example.backend_spring.service;

import com.example.backend_spring.dto.LawnDtos;
import com.example.backend_spring.dto.LawnDtos.LawnSpec;
import com.example.backend_spring.dto.LawnDtos.LawnSpec.Sprinkler;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class OptimizerService {

    /**
     * Very simple hexagonal packing to cover a rectangle of width_cm x height_cm
     * with sprinklers of radius 'range_cm'. If sprinkler_count is given, we cut the list.
     */
    public List<Sprinkler> computeSprinklers(LawnSpec spec) {
        double W = spec.width_cm;
        double H = spec.height_cm;
        double R = spec.range_cm;

        double spacingX = Math.sqrt(3) * R; // hex grid
        double spacingY = 1.5 * R;

        double margin = R;
        List<Sprinkler> out = new ArrayList<>();
        boolean offset = false;

        for (double y = margin; y <= H - margin; y += spacingY) {
            double xStart = margin + (offset ? spacingX / 2.0 : 0.0);
            for (double x = xStart; x <= W - margin; x += spacingX) {
                Sprinkler s = new Sprinkler();
                s.x_cm = x;
                s.y_cm = y;
                s.range_cm = spec.range_cm;
                out.add(s);
            }
            offset = !offset;
        }

        // If user constrained count, trim (naive)
        if (spec.sprinkler_count != null && spec.sprinkler_count > 0 && out.size() > spec.sprinkler_count) {
            return out.subList(0, spec.sprinkler_count);
        }
        return out;
    }
}
