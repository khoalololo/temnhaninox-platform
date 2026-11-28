package com.temnhaninox.catalog.service;

import com.temnhaninox.catalog.dto.ChatMessageDto;

import java.util.List;
import java.util.function.Consumer;

public interface LlmStreamClient {

    void streamChatCompletion(
            String systemPrompt,
            List<ChatMessageDto> messages,
            Consumer<String> onToken
    );
}
