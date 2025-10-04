package com.example.backend_spring.dto;

import java.util.List;

public class LawnDtos {
    // User/LLM structured spec
    public static class LawnSpec {
        // shape: rectangle | rounded_rectangle | circle | l_shape (we’ll support rectangle & rounded_rectangle directly)
        public String shape;
        public Double width_cm;     // required
        public Double height_cm;    // required (ignored for circle if radius provided later)
        public Double range_cm;     // required
        public Integer sprinkler_count;    // optional if positions provided or optimizer will compute
        public List<Sprinkler> sprinklers; // optional explicit positions in cm

        // In case user supplies circle
        public Double radius_cm;    // optional for circle

        public static class Sprinkler {
            public Double x_cm;
            public Double y_cm;
            public Double range_cm; // if omitted, default to LawnSpec.range_cm
        }
    }

    // State we keep per session
    public static class ConversationState {
        public LawnSpec collected = new LawnSpec(); // progressively filled
        public boolean userApprovedProceedWithoutOptional = false;
    }
}
