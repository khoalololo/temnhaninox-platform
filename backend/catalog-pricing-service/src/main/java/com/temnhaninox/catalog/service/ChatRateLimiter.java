package com.temnhaninox.catalog.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class ChatRateLimiter {

    private final int maxRequests;
    private final Duration window;
    private final Clock clock;
    private final ConcurrentHashMap<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();

    @Autowired
    public ChatRateLimiter(
            @Value("${app.chat.rate-limit-max:20}") int maxRequests,
            @Value("${app.chat.rate-limit-window-minutes:10}") long windowMinutes) {
        this(maxRequests, Duration.ofMinutes(Math.max(1, windowMinutes)), Clock.systemUTC());
    }

    ChatRateLimiter(int maxRequests, Duration window, Clock clock) {
        this.maxRequests = Math.max(1, maxRequests);
        this.window = window;
        this.clock = clock;
    }

    public boolean tryAcquire(String key) {
        if (key == null || key.isBlank()) {
            return true;
        }
        Instant now = clock.instant();
        Instant cutoff = now.minus(window);
        Deque<Instant> timestamps = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && !timestamps.peekFirst().isAfter(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                return false;
            }
            timestamps.addLast(now);
            return true;
        }
    }
}
