package com.stagefront.bookingservice;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
public final class PaymentSignatures {
 private PaymentSignatures(){}
 public static boolean valid(String secret,byte[] message,String signature){
  if(secret==null||secret.isBlank()||signature==null||!signature.matches("[a-fA-F0-9]{64}"))return false;
  try{var mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));return MessageDigest.isEqual(mac.doFinal(message),HexFormat.of().parseHex(signature));}catch(Exception invalid){return false;}
 }
}
