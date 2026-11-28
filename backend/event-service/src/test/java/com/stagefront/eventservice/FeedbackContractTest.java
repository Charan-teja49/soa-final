package com.stagefront.eventservice;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers=FeedbackController.class, properties="JWT_SECRET=local-contract-test-secret-with-32-characters")
class FeedbackContractTest {
    @Autowired MockMvc mvc;
    @MockitoBean JdbcTemplate db;

    @Test void rejectsOutOfRangeRating() throws Exception {
        mvc.perform(put("/api/feedback").with(jwt()).with(csrf()).contentType("application/json")
            .content("{\"rating\":6,\"comment\":\"Clear checkout\"}"))
            .andExpect(status().isBadRequest());
        verifyNoInteractions(db);
    }

    @Test void acceptsAuthenticatedFeedback() throws Exception {
        mvc.perform(put("/api/feedback").with(jwt().jwt(token -> token.subject("00000000-0000-0000-0000-000000000001")))
            .with(csrf()).contentType("application/json").content("{\"rating\":5,\"comment\":\"Clear checkout\"}"))
            .andExpect(status().isNoContent());
    }
}

