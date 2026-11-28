package com.temnhaninox.catalog.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageDto {

    @NotBlank(message = "role is required")
    private String role;

    @NotBlank(message = "content is required")
    @Size(max = 1000, message = "Each message must be at most 1000 characters")
    private String content;
}
