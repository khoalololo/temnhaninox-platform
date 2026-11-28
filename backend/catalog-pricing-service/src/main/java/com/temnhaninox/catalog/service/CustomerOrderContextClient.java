package com.temnhaninox.catalog.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.temnhaninox.common.dto.ApiResponse;
import com.temnhaninox.common.dto.PageResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
public class CustomerOrderContextClient {

    private static final int MAX_ORDERS = 3;

    private final RestClient restClient;

    public CustomerOrderContextClient(
            RestClient.Builder restClientBuilder,
            @Value("${app.services.order-url:http://localhost:8083}") String orderServiceUrl) {
        this.restClient = restClientBuilder
                .baseUrl(orderServiceUrl)
                .build();
    }

    /**
     * Fetches ONLY the authenticated caller's own orders using their verified user ID,
     * returning strictly non-internal fields (status, total, paid, ETA, customerProgressNote).
     */
    public List<CustomerOrderSummary> fetchRecentOrders(UUID customerId) {
        if (customerId == null) {
            return Collections.emptyList();
        }
        try {
            ApiResponse<PageResponse<OrderSummaryPayload>> listResp = restClient.get()
                    .uri("/api/v1/orders?page=0&size=" + MAX_ORDERS)
                    .header("X-User-Id", customerId.toString())
                    .header("X-User-Role", "CUSTOMER")
                    .retrieve()
                    .body(new ParameterizedTypeReference<ApiResponse<PageResponse<OrderSummaryPayload>>>() {});

            if (listResp == null || !listResp.isSuccess() || listResp.getData() == null
                    || listResp.getData().getContent() == null) {
                return Collections.emptyList();
            }

            List<CustomerOrderSummary> result = new ArrayList<>();
            for (OrderSummaryPayload summary : listResp.getData().getContent()) {
                if (summary == null || summary.id() == null) {
                    continue;
                }
                CustomerOrderSummary item = fetchOrderDetail(customerId, summary);
                result.add(item);
            }
            return result;
        } catch (Exception ex) {
            log.warn("Unable to fetch customer order context: {}", ex.getClass().getSimpleName());
            return Collections.emptyList();
        }
    }

    private CustomerOrderSummary fetchOrderDetail(UUID customerId, OrderSummaryPayload summary) {
        try {
            ApiResponse<OrderDetailPayload> detailResp = restClient.get()
                    .uri("/api/v1/orders/{id}", summary.id())
                    .header("X-User-Id", customerId.toString())
                    .header("X-User-Role", "CUSTOMER")
                    .retrieve()
                    .body(new ParameterizedTypeReference<ApiResponse<OrderDetailPayload>>() {});

            if (detailResp != null && detailResp.isSuccess() && detailResp.getData() != null) {
                OrderDetailPayload d = detailResp.getData();
                return new CustomerOrderSummary(
                        d.orderCode(),
                        d.status(),
                        d.totalAmount(),
                        d.paidAmount(),
                        d.estimatedCompletionDate(),
                        d.customerProgressNote()
                );
            }
        } catch (Exception ex) {
            log.warn("Unable to fetch detail for order {}: {}", summary.id(), ex.getClass().getSimpleName());
        }
        return new CustomerOrderSummary(
                summary.orderCode(),
                summary.status(),
                summary.totalAmount(),
                summary.paidAmount(),
                null,
                null
        );
    }

    public record CustomerOrderSummary(
            String orderCode,
            String status,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            LocalDate estimatedCompletionDate,
            String customerProgressNote
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record OrderSummaryPayload(
            UUID id,
            String orderCode,
            String status,
            BigDecimal totalAmount,
            BigDecimal paidAmount
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record OrderDetailPayload(
            String orderCode,
            String status,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            LocalDate estimatedCompletionDate,
            String customerProgressNote
    ) {
    }
}
