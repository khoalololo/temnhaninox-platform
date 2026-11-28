package com.temnhaninox.order.service;

import com.temnhaninox.common.enums.OrderStatus;
import com.temnhaninox.common.enums.PaymentPhase;
import com.temnhaninox.order.entity.Order;
import com.temnhaninox.order.entity.PaymentTransaction;
import com.temnhaninox.order.repository.OrderRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
public class TelegramNotificationService {

    private static final String TELEGRAM_API_URL = "https://api.telegram.org/bot{token}/sendMessage";
    private static final List<OrderStatus> STALE_STATUSES = List.of(
            OrderStatus.QUOTE_PENDING,
            OrderStatus.AWAITING_DEPOSIT,
            OrderStatus.PROTOTYPING
    );
    private static final int MAX_DIGEST_ITEMS = 25;

    private final RestClient restClient;
    private final OrderRepository orderRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final String botToken;
    private final String chatId;
    private final String frontendBaseUrl;
    private final boolean digestEnabled;
    private final long staleDays;

    public TelegramNotificationService(
            RestClient.Builder restClientBuilder,
            OrderRepository orderRepository,
            String botToken,
            String chatId,
            String frontendUrl,
            boolean digestEnabled,
            long staleDays) {
        this(restClientBuilder, orderRepository, null, botToken, chatId, frontendUrl, digestEnabled, staleDays);
    }

    @Autowired
    public TelegramNotificationService(
            RestClient.Builder restClientBuilder,
            OrderRepository orderRepository,
            ApplicationEventPublisher eventPublisher,
            @Value("${app.telegram.bot-token:}") String botToken,
            @Value("${app.telegram.chat-id:}") String chatId,
            @Value("${app.frontend-url:http://localhost:4200}") String frontendUrl,
            @Value("${app.telegram.digest.enabled:true}") boolean digestEnabled,
            @Value("${app.telegram.digest.stale-days:3}") long staleDays) {
        this.restClient = restClientBuilder.build();
        this.orderRepository = orderRepository;
        this.eventPublisher = eventPublisher;
        this.botToken = botToken;
        this.chatId = chatId;
        this.frontendBaseUrl = normalizeBaseUrl(frontendUrl);
        this.digestEnabled = digestEnabled;
        this.staleDays = staleDays > 0 ? staleDays : 3;
    }

    public void notifyNewCustomQuote(Order order) {
        if (isNotConfigured() || order == null) {
            return;
        }
        String text = String.format(
                "<b>🆕 YÊU CẦU BÁO GIÁ MỚI</b>\n"
                        + "Mã đơn: <code>%s</code>\n"
                        + "Khách hàng: %s (%s)\n"
                        + "Tổng dự kiến: %s\n"
                        + "Số dòng sản phẩm: %d\n"
                        + "%s",
                escapeHtml(order.getOrderCode()),
                escapeHtml(order.getRecipientName()),
                escapeHtml(order.getRecipientPhone()),
                formatVnd(order.getTotalAmount()),
                order.getItems() != null ? order.getItems().size() : 0,
                adminOrderLink(order.getId())
        );
        publishOrSend(text);
    }

    public void notifyNewStandardOrder(Order order) {
        if (isNotConfigured() || order == null) {
            return;
        }
        String text = String.format(
                "<b>🛒 ĐƠN HÀNG CÓ SẴN MỚI</b>\n"
                        + "Mã đơn: <code>%s</code>\n"
                        + "Người nhận: %s\n"
                        + "Tổng tiền: %s\n"
                        + "Số dòng sản phẩm: %d\n"
                        + "%s",
                escapeHtml(order.getOrderCode()),
                escapeHtml(order.getRecipientName()),
                formatVnd(order.getTotalAmount()),
                order.getItems() != null ? order.getItems().size() : 0,
                adminOrderLink(order.getId())
        );
        publishOrSend(text);
    }

    public void notifyOrderCancelledByCustomer(Order order) {
        if (isNotConfigured() || order == null) {
            return;
        }
        String text = String.format(
                "<b>❌ KHÁCH HÀNG ĐÃ HỦY ĐƠN</b>\n"
                        + "Mã đơn: <code>%s</code>\n"
                        + "Người nhận: %s\n"
                        + "Giá trị đơn: %s\n"
                        + "%s",
                escapeHtml(order.getOrderCode()),
                escapeHtml(order.getRecipientName()),
                formatVnd(order.getTotalAmount()),
                adminOrderLink(order.getId())
        );
        publishOrSend(text);
    }

    public void notifyOrderReadyForDelivery(Order order) {
        if (isNotConfigured() || order == null) {
            return;
        }
        String text = String.format(
                "<b>📦 ĐƠN HÀNG SẴN SÀNG GIAO</b>\n"
                        + "Mã đơn: <code>%s</code>\n"
                        + "Người nhận: %s\n"
                        + "Tổng đơn: %s | Đã thu: %s\n"
                        + "%s",
                escapeHtml(order.getOrderCode()),
                escapeHtml(order.getRecipientName()),
                formatVnd(order.getTotalAmount()),
                formatVnd(order.getPaidAmount()),
                adminOrderLink(order.getId())
        );
        publishOrSend(text);
    }

    public void notifyPaymentProofSubmitted(Order order, PaymentTransaction tx) {
        if (isNotConfigured() || order == null || tx == null) {
            return;
        }
        String text = String.format(
                "<b>💳 KHÁCH HÀNG GỬI CHỨNG TỪ THANH TOÁN</b>\n"
                        + "Mã đơn: <code>%s</code>\n"
                        + "Người nhận: %s\n"
                        + "Đợt: %s | Phương thức: %s\n"
                        + "Số tiền: %s\n"
                        + "Mã GD: %s\n"
                        + "%s",
                escapeHtml(order.getOrderCode()),
                escapeHtml(order.getRecipientName()),
                escapeHtml(paymentPhaseLabel(tx.getPaymentPhase())),
                escapeHtml(String.valueOf(tx.getPaymentMethod())),
                formatVnd(tx.getAmount()),
                escapeHtml(tx.getTransactionRef() != null ? tx.getTransactionRef() : "(Không có)"),
                adminOrderLink(order.getId())
        );
        publishOrSend(text);
    }

    /** Sent when VNPAY confirms a payment automatically (no admin action needed). */
    public void notifyPaymentConfirmed(Order order, PaymentTransaction tx) {
        if (isNotConfigured() || order == null || tx == null) {
            return;
        }
        String text = String.format(
                "<b>✅ ĐÃ NHẬN THANH TOÁN (%s)</b>\n"
                        + "Mã đơn: <code>%s</code>\n"
                        + "Người nhận: %s\n"
                        + "Đợt: %s\n"
                        + "Số tiền: %s\n"
                        + "Đã thu: %s / %s\n"
                        + "Trạng thái đơn: %s\n"
                        + "%s",
                escapeHtml(String.valueOf(tx.getPaymentMethod())),
                escapeHtml(order.getOrderCode()),
                escapeHtml(order.getRecipientName()),
                escapeHtml(paymentPhaseLabel(tx.getPaymentPhase())),
                formatVnd(tx.getAmount()),
                formatVnd(order.getPaidAmount()),
                formatVnd(order.getTotalAmount()),
                escapeHtml(statusLabel(order.getStatus())),
                adminOrderLink(order.getId())
        );
        publishOrSend(text);
    }

    @Scheduled(
            cron = "${app.telegram.digest.cron:0 0 8 * * *}",
            zone = "${app.telegram.digest.zone:Asia/Ho_Chi_Minh}"
    )
    @Transactional(readOnly = true)
    public void sendDailyStaleOrdersDigest() {
        if (!digestEnabled || isNotConfigured()) {
            return;
        }
        Instant now = Instant.now();
        Instant cutoff = now.minus(staleDays, ChronoUnit.DAYS);
        List<Order> staleOrders = orderRepository.findStaleOrders(STALE_STATUSES, cutoff);
        if (staleOrders == null || staleOrders.isEmpty()) {
            return;
        }

        StringBuilder sb = new StringBuilder();
        sb.append(String.format(
                "<b>⏰ BÁO CÁO ĐƠN HÀNG TỒN ĐỌNG (&gt; %d NGÀY)</b>\nTổng cộng: %d đơn\n\n",
                staleDays,
                staleOrders.size()
        ));

        int limit = Math.min(staleOrders.size(), MAX_DIGEST_ITEMS);
        for (int i = 0; i < limit; i++) {
            Order order = staleOrders.get(i);
            long daysStuck = order.getUpdatedAt() != null
                    ? Math.max(staleDays, ChronoUnit.DAYS.between(order.getUpdatedAt(), now))
                    : staleDays;
            sb.append(String.format(
                    "• <code>%s</code> | %s | %s | %s | %d ngày | <a href=\"%s\">Mở đơn</a>\n",
                    escapeHtml(order.getOrderCode()),
                    escapeHtml(statusLabel(order.getStatus())),
                    escapeHtml(order.getRecipientName()),
                    formatVnd(order.getTotalAmount()),
                    daysStuck,
                    escapeHtml(buildAdminOrderUrl(order.getId()))
            ));
        }

        if (staleOrders.size() > MAX_DIGEST_ITEMS) {
            sb.append(String.format("\n... và %d đơn hàng khác.", staleOrders.size() - MAX_DIGEST_ITEMS));
        }

        sendMessageNow(sb.toString().trim());
    }

    private void publishOrSend(String htmlText) {
        if (eventPublisher != null) {
            eventPublisher.publishEvent(new TelegramMessageDispatcher.TelegramDispatchEvent(htmlText));
        } else {
            sendMessageNow(htmlText);
        }
    }

    public void sendMessageNow(String htmlText) {
        if (isNotConfigured() || htmlText == null || htmlText.isBlank()) {
            return;
        }
        try {
            restClient.post()
                    .uri(TELEGRAM_API_URL, botToken.trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "chat_id", chatId.trim(),
                            "text", htmlText,
                            "parse_mode", "HTML",
                            "disable_web_page_preview", true
                    ))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.warn("Failed to send Telegram notification: {}", sanitizeLogMessage(ex.getMessage()));
        }
    }

    boolean isNotConfigured() {
        return botToken == null || botToken.isBlank() || chatId == null || chatId.isBlank();
    }

    private String adminOrderLink(UUID orderId) {
        return "<a href=\"" + escapeHtml(buildAdminOrderUrl(orderId)) + "\">Mở đơn trong Admin</a>";
    }

    String buildAdminOrderUrl(UUID orderId) {
        return frontendBaseUrl + "/admin?order=" + (orderId != null ? orderId : "");
    }

    private String sanitizeLogMessage(String message) {
        if (message == null || message.isBlank()) {
            return "unknown error";
        }
        String sanitized = message;
        if (botToken != null && !botToken.isBlank()) {
            sanitized = sanitized.replace(botToken.trim(), "[REDACTED]");
            sanitized = sanitized.replace(botToken, "[REDACTED]");
        }
        return sanitized.replaceAll("bot[^/\\s]+", "bot[REDACTED]");
    }

    private static String normalizeBaseUrl(String url) {
        if (url == null || url.isBlank()) {
            return "http://localhost:4200";
        }
        String trimmed = url.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    static String escapeHtml(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    static String formatVnd(BigDecimal amount) {
        if (amount == null) {
            return "0 đ";
        }
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.forLanguageTag("vi-VN"));
        symbols.setGroupingSeparator('.');
        DecimalFormat df = new DecimalFormat("#,##0", symbols);
        df.setRoundingMode(RoundingMode.HALF_UP);
        return df.format(amount) + " đ";
    }

    private static String statusLabel(OrderStatus status) {
        if (status == null) {
            return "";
        }
        return switch (status) {
            case QUOTE_PENDING -> "Chờ báo giá";
            case QUOTE_APPROVED -> "Đã duyệt báo giá";
            case PROTOTYPING -> "Đang làm mẫu";
            case AWAITING_DEPOSIT -> "Chờ thanh toán";
            case IN_PRODUCTION -> "Đang sản xuất";
            case READY_FOR_DELIVERY -> "Sẵn sàng giao";
            case COMPLETED -> "Hoàn tất";
            case CANCELLED -> "Đã hủy";
        };
    }

    private static String paymentPhaseLabel(PaymentPhase phase) {
        if (phase == null) {
            return "";
        }
        return switch (phase) {
            case DEPOSIT_50 -> "Đặt cọc 50%";
            case BALANCE_50 -> "Tất toán 50%";
            case FULL_100 -> "Thanh toán 100%";
        };
    }
}
