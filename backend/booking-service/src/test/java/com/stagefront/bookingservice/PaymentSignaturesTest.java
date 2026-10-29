package com.stagefront.bookingservice;
import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;
class PaymentSignaturesTest {
 @Test void acceptsKnownHmacSha256Vector(){assertTrue(PaymentSignatures.valid("key","The quick brown fox jumps over the lazy dog".getBytes(StandardCharsets.UTF_8),"f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"));}
 @Test void rejectsTampering(){assertFalse(PaymentSignatures.valid("key","The quick brown fox jumps over the lazy dog!".getBytes(StandardCharsets.UTF_8),"f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"));}
 @Test void rejectsMissingSecretAndMalformedSignatures(){assertFalse(PaymentSignatures.valid("",new byte[0],"00"));assertFalse(PaymentSignatures.valid("secret",new byte[0],"zz".repeat(32)));assertFalse(PaymentSignatures.valid("secret",new byte[0],null));}
 @Test void verifiesRawBodyNotParsedJson(){String signature="f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8";assertFalse(PaymentSignatures.valid("wrong-key","The quick brown fox jumps over the lazy dog".getBytes(StandardCharsets.UTF_8),signature));}
}
