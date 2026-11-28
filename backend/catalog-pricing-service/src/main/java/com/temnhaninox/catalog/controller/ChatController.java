package com.temnhaninox.catalog.controller;

import com.temnhaninox.catalog.dto.ChatConfigResponse;
import com.temnhaninox.catalog.dto.ChatRequest;
import com.temnhaninox.catalog.service.ChatService;
import com.temnhaninox.common.dto.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @GetMapping("/config")
    public ResponseEntity<ApiResponse<ChatConfigResponse>> getConfig() {
        return ResponseEntity.ok(ApiResponse.ok(chatService.getConfig()));
    }

    @PostMapping
    public SseEmitter chat(
            @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
            @RequestHeader(value = "X-User-Role", required = false) String userRole,
            @Valid @RequestBody ChatRequest request,
            HttpServletRequest httpRequest) {
        UUID authenticatedUserId = parseUuidOrNull(userIdHeader);
        String clientIp = extractClientIp(httpRequest);
        return chatService.streamChat(request, authenticatedUserId, userRole, clientIp);
    }

    private static UUID parseUuidOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(raw.trim());
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }
}
