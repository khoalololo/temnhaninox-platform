package com.temnhaninox.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
public class TelegramMessageDispatcher {

    private final TelegramNotificationService telegramNotificationService;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onTelegramDispatch(TelegramDispatchEvent event) {
        if (event != null) {
            telegramNotificationService.sendMessageNow(event.htmlText());
        }
    }

    public record TelegramDispatchEvent(String htmlText) {
    }
}
