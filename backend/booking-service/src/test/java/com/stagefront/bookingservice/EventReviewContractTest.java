package com.stagefront.bookingservice;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers=EventReviewController.class, properties="JWT_SECRET=local-contract-test-secret-with-32-characters")
class EventReviewContractTest {
    @Autowired MockMvc mvc;
    @MockitoBean JdbcTemplate db;

    @Test void rejectsOutOfRangeRatingsBeforeDatabaseAccess() throws Exception {
        mvc.perform(put("/api/events/test/reviews").with(jwt()).with(csrf())
            .contentType("application/json").content("{\"rating\":6,\"comment\":\"Great event\"}"))
            .andExpect(status().isBadRequest());
        verifyNoInteractions(db);
    }

    @Test void onlyConfirmedBookersMaySubmitReviews() throws Exception {
        when(db.queryForList(anyString(), eq(UUID.class), any(), any())).thenReturn(List.of());
        mvc.perform(put("/api/events/test/reviews")
            .with(jwt().jwt(token -> token.subject("00000000-0000-0000-0000-000000000001")))
            .with(csrf()).contentType("application/json")
            .content("{\"rating\":5,\"comment\":\"Great event\"}"))
            .andExpect(status().isForbidden());
        verify(db, never()).update(anyString(), any(), any(), any(), any(), any());
    }

    @Test void confirmedBookerCanCreateOrUpdateOneReview() throws Exception {
        when(db.queryForList(anyString(), eq(UUID.class), any(), any())).thenReturn(List.of(UUID.randomUUID()));
        mvc.perform(put("/api/events/test/reviews")
            .with(jwt().jwt(token -> token.subject("00000000-0000-0000-0000-000000000001")))
            .with(csrf()).contentType("application/json")
            .content("{\"rating\":4,\"comment\":\"  Great event  \"}"))
            .andExpect(status().isNoContent());
        verify(db).update(contains("ON CONFLICT(event_id,user_id)"), any(), any(), any(), eq(4), eq("Great event"));
    }
}
