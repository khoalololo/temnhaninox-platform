package com.temnhaninox.catalog.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.temnhaninox.catalog.dto.ChatMessageDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.stream.Stream;

@Component
public class OpenAiCompatibleStreamClient implements LlmStreamClient {

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String baseUrl;
    private final String model;
    private final String apiKey;
    private final long timeoutSeconds;

    public OpenAiCompatibleStreamClient(
            ObjectMapper objectMapper,
            @Value("${app.chat.base-url:http://localhost:8088}") String baseUrl,
            @Value("${app.chat.model:qwen3.5-7b-instruct}") String model,
            @Value("${app.chat.api-key:}") String apiKey,
            @Value("${app.chat.timeout-seconds:30}") long timeoutSeconds) {
        this.objectMapper = objectMapper;
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.model = model;
        this.apiKey = apiKey;
        this.timeoutSeconds = Math.max(5L, timeoutSeconds);
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Override
    public void streamChatCompletion(
            String systemPrompt,
            List<ChatMessageDto> messages,
            Consumer<String> onToken) {
        try {
            List<Map<String, String>> payloadMessages = new ArrayList<>();
            payloadMessages.add(Map.of("role", "system", "content", systemPrompt));
            for (ChatMessageDto msg : messages) {
                payloadMessages.add(Map.of("role", msg.getRole(), "content", msg.getContent()));
            }

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", model);
            body.put("stream", true);
            body.put("temperature", 0.3);
            body.put("messages", payloadMessages);

            String jsonBody = objectMapper.writeValueAsString(body);

            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/v1/chat/completions"))
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .header("Content-Type", "application/json")
                    .header("Accept", "text/event-stream")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8));

            if (apiKey != null && !apiKey.isBlank()) {
                reqBuilder.header("Authorization", "Bearer " + apiKey.trim());
            }

            HttpResponse<Stream<String>> response = httpClient.send(
                    reqBuilder.build(),
                    HttpResponse.BodyHandlers.ofLines()
            );

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("LLM endpoint returned status " + response.statusCode());
            }

            try (Stream<String> lines = response.body()) {
                lines.forEach(rawLine -> {
                    if (rawLine == null) {
                        return;
                    }
                    String trimmed = rawLine.trim();
                    if (!trimmed.startsWith("data:")) {
                        return;
                    }
                    String data = trimmed.substring(5).trim();
                    if (data.isEmpty() || "[DONE]".equals(data)) {
                        return;
                    }
                    extractToken(data, onToken);
                });
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("LLM streaming interrupted", ex);
        } catch (Exception ex) {
            throw new IllegalStateException("LLM streaming failed: " + ex.getClass().getSimpleName(), ex);
        }
    }

    private void extractToken(String jsonData, Consumer<String> onToken) {
        try {
            JsonNode root = objectMapper.readTree(jsonData);
            JsonNode choices = root.path("choices");
            if (!choices.isArray() || choices.isEmpty()) {
                return;
            }
            JsonNode first = choices.get(0);
            String delta = first.path("delta").path("content").asText("");
            if (delta.isEmpty()) {
                delta = first.path("message").path("content").asText("");
            }
            if (!delta.isEmpty()) {
                onToken.accept(delta);
            }
        } catch (Exception ignored) {
            // Skip malformed partial JSON chunk from upstream
        }
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return "http://localhost:8088";
        }
        String trimmed = raw.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
