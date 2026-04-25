package com.shrihari.ignitrix_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EscalateResponseDto {
    private Long escalationId;
    private Boolean callPlaced;
}