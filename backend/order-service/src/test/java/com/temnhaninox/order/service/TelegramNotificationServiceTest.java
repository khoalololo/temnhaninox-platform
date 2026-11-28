package com.temnhaninox.order.service;

import com.temnhaninox.common.enums.OrderStatus;
import com.temnhaninox.common.enums.OrderType;
import com.temnhaninox.common.enums.PaymentMethod;
import com.temnhaninox.common.enums.PaymentPhase;
import com.temnhaninox.order.entity.Order;
import com.temnhaninox.order.entity.OrderItem;
import com.temnhaninox.order.entity.PaymentTransaction;
import com.temnhaninox.order.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TelegramNotificationServiceTest {

    private static final String BOT_TOKEN = "123456:ABC_SECRET_TOKEN_XYZ";
    private static final String CHAT_ID = "-100987654321";
    private static final String FRONTEND_URL = "https://shop.temnhaninox.vn/";

    @Mock
    private RestClient.Builder restClientBuilder;

    @Mock
    private RestClient restClient;

    @Mock
    private RestClient.RequestBodyUriSpec requestBodyUriSpec;

    @Mock
    private RestClient.RequestBodySpec requestBodySpec;

    @Mock
    private RestClient.ResponseSpec responseSpec;

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    private UUID orderId;

    @BeforeEach
    void setUp() {
        orderId = UUID.randomUUID();
        when(restClientBuilder.build()).thenReturn(restClient);
        lenient().when(restClient.post()).thenReturn(requestBodyUriSpec);
        lenient().when(requestBodyUriSpec.uri(anyString(), any(Object[].class))).thenReturn(requestBodySpec);
        lenient().when(requestBodySpec.contentType(MediaType.APPLICATION_JSON)).thenReturn(requestBodySpec);
        lenient().when(requestBodySpec.body(any(Map.class))).thenReturn(requestBodySpec);
        lenient().when(requestBodySpec.retrieve()).thenReturn(responseSpec);
        lenient().when(responseSpec.toBodilessEntity()).thenReturn(ResponseEntity.ok().build());
    }

    private TelegramNotificationService configuredService() {
        return new TelegramNotificationService(
                restClientBuilder, orderRepository, BOT_TOKEN, CHAT_ID, FRONTEND_URL, true, 3);
    }

    private Order sampleOrder(OrderType type, OrderStatus status) {
        return Order.builder()
                .id(orderId)
                .orderCode("TNI-20261128-0001")
                .orderType(type)
                .status(status)
                .recipientName("Nguyễn <Văn> & A")
                .recipientPhone("0901234567")
                .totalAmount(new BigDecimal("1250000.00"))
                .paidAmount(new BigDecimal("625000.00"))
                .updatedAt(Instant.now().minus(5, ChronoUnit.DAYS))
                .items(List.of(OrderItem.builder().id(UUID.randomUUID()).itemName("Tem Inox").build()))
                .build();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> captureSentBody() {
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(requestBodySpec).body(captor.capture());
        return captor.getValue();
    }

    @Test
    void whenNotConfigured_noOpsWithoutCallingTelegram() {
        TelegramNotificationService blankToken = new TelegramNotificationService(
                restClientBuilder, orderRepository, "", CHAT_ID, FRONTEND_URL, true, 3);
        TelegramNotificationService blankChat = new TelegramNotificationService(
                restClientBuilder, orderRepository, BOT_TOKEN, "   ", FRONTEND_URL, true, 3);

        Order order = sampleOrder(OrderType.DIRECT_STORE_ORDER, OrderStatus.AWAITING_DEPOSIT);
        blankToken.notifyNewStandardOrder(order);
        blankChat.notifyOrderCancelledByCustomer(order);
        blankToken.sendDailyStaleOrdersDigest();

        verifyNoInteractions(restClient, orderRepository);
    }

    @Test
    void notifyNewStandardOrder_formatsVietnameseHtmlAmountAndDeepLinkWithoutPhone() {
        TelegramNotificationService service = configuredService();
        Order order = sampleOrder(OrderType.DIRECT_STORE_ORDER, OrderStatus.AWAITING_DEPOSIT);

        service.notifyNewStandardOrder(order);

        Map<String, Object> body = captureSentBody();
        assertThat(body.get("chat_id")).isEqualTo(CHAT_ID);
        assertThat(body.get("parse_mode")).isEqualTo("HTML");
        String text = (String) body.get("text");
        assertThat(text).contains("ĐƠN HÀNG CÓ SẴN MỚI");
        assertThat(text).contains("TNI-20261128-0001");
        assertThat(text).contains("Nguyễn &lt;Văn&gt; &amp; A");
        assertThat(text).contains("1.250.000 đ");
        assertThat(text).contains("https://shop.temnhaninox.vn/admin?order=" + orderId);
        assertThat(text).doesNotContain("0901234567");
    }

    @Test
    void notifyOrderCancelledAndReadyForDelivery_containRequiredDetailsAndNoPhone() {
        TelegramNotificationService service = configuredService();
        Order cancelled = sampleOrder(OrderType.CUSTOM_QUOTE_ORDER, OrderStatus.CANCELLED);
        Order ready = sampleOrder(OrderType.CUSTOM_QUOTE_ORDER, OrderStatus.READY_FOR_DELIVERY);

        service.notifyOrderCancelledByCustomer(cancelled);
        service.notifyOrderReadyForDelivery(ready);

        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(requestBodySpec, times(2)).body(captor.capture());

        String cancelText = (String) captor.getAllValues().get(0).get("text");
        assertThat(cancelText).contains("KHÁCH HÀNG ĐÃ HỦY ĐƠN");
        assertThat(cancelText).contains("TNI-20261128-0001");
        assertThat(cancelText).contains("1.250.000 đ");
        assertThat(cancelText).contains("https://shop.temnhaninox.vn/admin?order=" + orderId);
        assertThat(cancelText).doesNotContain("0901234567");

        String readyText = (String) captor.getAllValues().get(1).get("text");
        assertThat(readyText).contains("SẴN SÀNG GIAO");
        assertThat(readyText).contains("1.250.000 đ");
        assertThat(readyText).contains("625.000 đ");
        assertThat(readyText).contains("https://shop.temnhaninox.vn/admin?order=" + orderId);
        assertThat(readyText).doesNotContain("0901234567");
    }

    @Test
    void notifyPaymentConfirmed_formatsVietnameseAndDeepLink() {
        TelegramNotificationService service = configuredService();
        Order order = sampleOrder(OrderType.CUSTOM_QUOTE_ORDER, OrderStatus.IN_PRODUCTION);
        PaymentTransaction tx = PaymentTransaction.builder()
                .paymentMethod(PaymentMethod.VNPAY_SANDBOX)
                .paymentPhase(PaymentPhase.DEPOSIT_50)
                .amount(new BigDecimal("625000.00"))
                .build();

        service.notifyPaymentConfirmed(order, tx);

        String text = (String) captureSentBody().get("text");
        assertThat(text).contains("ĐÃ NHẬN THANH TOÁN");
        assertThat(text).contains("625.000 đ");
        assertThat(text).contains("1.250.000 đ");
        assertThat(text).contains("Đang sản xuất");
        assertThat(text).contains("https://shop.temnhaninox.vn/admin?order=" + orderId);
        assertThat(text).doesNotContain("0901234567");
    }

    @Test
    void sendDailyStaleOrdersDigest_skipsWhenEmptyOrDisabled_sendsOneDigestWhenNonEmpty() {
        TelegramNotificationService service = configuredService();
        when(orderRepository.findStaleOrders(any(), any())).thenReturn(List.of());
        service.sendDailyStaleOrdersDigest();
        verify(restClient, never()).post();

        Order o1 = sampleOrder(OrderType.CUSTOM_QUOTE_ORDER, OrderStatus.QUOTE_PENDING);
        UUID o2Id = UUID.randomUUID();
        Order o2 = Order.builder()
                .id(o2Id)
                .orderCode("TNI-20261124-0009")
                .orderType(OrderType.DIRECT_STORE_ORDER)
                .status(OrderStatus.AWAITING_DEPOSIT)
                .recipientName("Trần Thị B")
                .recipientPhone("0909998888")
                .totalAmount(new BigDecimal("2500000.00"))
                .updatedAt(Instant.now().minus(4, ChronoUnit.DAYS))
                .build();
        when(orderRepository.findStaleOrders(
                eq(List.of(OrderStatus.QUOTE_PENDING, OrderStatus.AWAITING_DEPOSIT, OrderStatus.PROTOTYPING)),
                any(Instant.class)))
                .thenReturn(List.of(o1, o2));

        service.sendDailyStaleOrdersDigest();

        verify(restClient, times(1)).post();
        String text = (String) captureSentBody().get("text");
        assertThat(text).contains("BÁO CÁO ĐƠN HÀNG TỒN ĐỌNG");
        assertThat(text).contains("Tổng cộng: 2 đơn");
        assertThat(text).contains("TNI-20261128-0001");
        assertThat(text).contains("TNI-20261124-0009");
        assertThat(text).contains("2.500.000 đ");
        assertThat(text).contains("https://shop.temnhaninox.vn/admin?order=" + orderId);
        assertThat(text).contains("https://shop.temnhaninox.vn/admin?order=" + o2Id);
        assertThat(text).doesNotContain("0901234567");
        assertThat(text).doesNotContain("0909998888");

        TelegramNotificationService disabled = new TelegramNotificationService(
                restClientBuilder, orderRepository, BOT_TOKEN, CHAT_ID, FRONTEND_URL, false, 3);
        disabled.sendDailyStaleOrdersDigest();
        verify(restClient, times(1)).post();
    }

    @Test
    void whenTelegramFails_exceptionIsSwallowedWithoutBreakingCaller() {
        TelegramNotificationService service = configuredService();
        when(responseSpec.toBodilessEntity()).thenThrow(
                new RuntimeException("I/O error on POST https://api.telegram.org/bot" + BOT_TOKEN + "/sendMessage"));

        Order order = sampleOrder(OrderType.DIRECT_STORE_ORDER, OrderStatus.AWAITING_DEPOSIT);
        assertThatCode(() -> service.notifyNewStandardOrder(order)).doesNotThrowAnyException();
        assertThatCode(() -> service.sendMessageNow("hello")).doesNotThrowAnyException();
    }

    @Test
    void whenEventPublisherIsPresent_publishesEventAndDispatcherSendsAfterCommit() {
        TelegramNotificationService service = new TelegramNotificationService(
                restClientBuilder, orderRepository, eventPublisher, BOT_TOKEN, CHAT_ID, FRONTEND_URL, true, 3);
        Order order = sampleOrder(OrderType.DIRECT_STORE_ORDER, OrderStatus.AWAITING_DEPOSIT);

        service.notifyNewStandardOrder(order);

        verify(restClient, never()).post();
        ArgumentCaptor<TelegramMessageDispatcher.TelegramDispatchEvent> eventCaptor =
                ArgumentCaptor.forClass(TelegramMessageDispatcher.TelegramDispatchEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        TelegramMessageDispatcher dispatcher = new TelegramMessageDispatcher(service);
        dispatcher.onTelegramDispatch(eventCaptor.getValue());

        verify(restClient, times(1)).post();
    }
}
