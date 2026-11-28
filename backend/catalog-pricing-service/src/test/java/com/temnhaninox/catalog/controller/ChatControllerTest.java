package com.temnhaninox.catalog.controller;

import com.temnhaninox.catalog.dto.ChatConfigResponse;
import com.temnhaninox.catalog.exception.GlobalExceptionHandler;
import com.temnhaninox.catalog.service.ChatService;
import com.temnhaninox.common.exception.BusinessException;
import com.temnhaninox.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ChatController.class)
@Import(GlobalExceptionHandler.class)
class ChatControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ChatService chatService;

    @Test
    void getConfig_returnsFeatureFlag() throws Exception {
        when(chatService.getConfig()).thenReturn(new ChatConfigResponse(false));

        mockMvc.perform(get("/api/v1/chat/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.enabled").value(false));
    }

    @Test
    void postChat_emptyMessages_returns400ValidationError() throws Exception {
        mockMvc.perform(post("/api/v1/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"messages\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));
    }

    @Test
    void postChat_whenFlagOff_returns503() throws Exception {
        when(chatService.streamChat(any(), isNull(), isNull(), any()))
                .thenThrow(new BusinessException(ErrorCode.SERVICE_UNAVAILABLE, "Trợ lý AI hiện đang tắt."));

        mockMvc.perform(post("/api/v1/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"messages\":[{\"role\":\"user\",\"content\":\"Xin chào\"}]}"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.errorCode").value("SERVICE_UNAVAILABLE"));
    }

    @Test
    void postChat_whenRateLimited_returns429() throws Exception {
        when(chatService.streamChat(any(), any(), any(), any()))
                .thenThrow(new BusinessException(ErrorCode.RATE_LIMITED, "Quá nhiều yêu cầu"));

        mockMvc.perform(post("/api/v1/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"messages\":[{\"role\":\"user\",\"content\":\"Xin chào\"}]}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.errorCode").value("RATE_LIMITED"));
    }

    @Test
    void postChat_withVerifiedUserHeader_passesUserIdToService() throws Exception {
        UUID userId = UUID.randomUUID();
        when(chatService.streamChat(any(), eq(userId), eq("CUSTOMER"), any()))
                .thenReturn(new SseEmitter());

        mockMvc.perform(post("/api/v1/chat")
                        .header("X-User-Id", userId.toString())
                        .header("X-User-Role", "CUSTOMER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"messages\":[{\"role\":\"user\",\"content\":\"Đơn hàng của tôi\"}]}"))
                .andExpect(status().isOk());

        verify(chatService).streamChat(any(), eq(userId), eq("CUSTOMER"), any());
    }
}
