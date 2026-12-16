package com.vedantaicompanyn.veda;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Stores the recent WhatsApp notification list encrypted with an AES-256-GCM key that lives in the
 * Android Keystore (the key never leaves the device's secure storage). Older plain-text data from
 * previous app versions is migrated on first read and then deleted.
 */
final class WhatsAppStore {
    private static final String PREFS = "wa_notifications";
    private static final String KEY_ENCRYPTED = "items_enc";
    private static final String KEY_LEGACY_PLAIN = "items";
    private static final String KEY_ALIAS = "veda_wa_notifications_key";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int IV_BYTES = 12;
    private static final Object LOCK = new Object();

    private WhatsAppStore() { }

    private static SecretKey secretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
        keyStore.load(null);
        KeyStore.Entry entry = keyStore.containsAlias(KEY_ALIAS) ? keyStore.getEntry(KEY_ALIAS, null) : null;
        if (entry instanceof KeyStore.SecretKeyEntry) return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return generator.generateKey();
    }

    private static String encrypt(String plain) throws Exception {
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, secretKey());
        byte[] iv = cipher.getIV();
        byte[] cipherText = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        byte[] out = new byte[iv.length + cipherText.length];
        System.arraycopy(iv, 0, out, 0, iv.length);
        System.arraycopy(cipherText, 0, out, iv.length, cipherText.length);
        return Base64.encodeToString(out, Base64.NO_WRAP);
    }

    private static String decrypt(String encoded) throws Exception {
        byte[] all = Base64.decode(encoded, Base64.NO_WRAP);
        if (all.length <= IV_BYTES) throw new IllegalArgumentException("Corrupt data");
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, all, 0, IV_BYTES));
        return new String(cipher.doFinal(all, IV_BYTES, all.length - IV_BYTES), StandardCharsets.UTF_8);
    }

    /** Returns the stored JSON array text, or "[]" when nothing (or nothing readable) is stored. */
    static String read(Context context) {
        synchronized (LOCK) {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String encrypted = prefs.getString(KEY_ENCRYPTED, null);
            if (encrypted != null) {
                try { return decrypt(encrypted); }
                catch (Exception e) {
                    // Key lost or data corrupt: drop it rather than crash or leak partial data.
                    prefs.edit().remove(KEY_ENCRYPTED).apply();
                    return "[]";
                }
            }
            String legacy = prefs.getString(KEY_LEGACY_PLAIN, null);
            if (legacy != null) {
                SharedPreferences.Editor editor = prefs.edit().remove(KEY_LEGACY_PLAIN);
                try { editor.putString(KEY_ENCRYPTED, encrypt(legacy)); } catch (Exception ignored) { }
                editor.apply();
                return legacy;
            }
            return "[]";
        }
    }

    /** Encrypts and saves the JSON array text, removing any old plain-text copy. */
    static void write(Context context, String json) {
        synchronized (LOCK) {
            SharedPreferences.Editor editor = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .remove(KEY_LEGACY_PLAIN);
            try { editor.putString(KEY_ENCRYPTED, encrypt(json)); }
            catch (Exception e) { editor.remove(KEY_ENCRYPTED); }
            editor.apply();
        }
    }
}
