package ch.duartesantos.opengym;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

final class WeeklyStore {
    private static final String ALIAS = "opengym.weekly.qwen";
    private final File dir;
    WeeklyStore(Context ctx) {
        dir = new File(ctx.getNoBackupFilesDir(), "weekly");
    }
    private static synchronized void write(File file, byte[] bytes) throws IOException {
        AtomicFile atomic = new AtomicFile(file);
        FileOutputStream out = atomic.startWrite();
        try {
            out.write(bytes);
            atomic.finishWrite(out);
        } catch (IOException e) { atomic.failWrite(out); throw e; }
    }
    private static synchronized byte[] read(File file) throws IOException {
        if (file.length() > 160000) throw new IOException();
        return new AtomicFile(file).readFully();
    }
    JSONObject issue(String date) {
        if (date == null || !date.matches("\\d{4}-\\d\\d-\\d\\d")) return null;
        try {
            JSONObject item = new JSONObject(new String(read(new File(dir, date+".json")), StandardCharsets.UTF_8));
            if (date.equals(item.getString("issue")) && item.getJSONArray("cards").length()>0) return item;
        } catch (Exception ignored) {}
        return null;
    }
    void save(JSONObject item) throws Exception {
        String date = item.getString("issue");
        if (!date.matches("\\d{4}-\\d\\d-\\d\\d")) throw new IOException();
        if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException();
        write(new File(dir, date+".json"), item.toString().getBytes(StandardCharsets.UTF_8));
    }
    List<String> dates(String through) {
        List<String> result = new ArrayList<>();
        String[] files = dir.list();
        if (files != null) for (String file : files) {
            if (file.matches("\\d{4}-\\d\\d-\\d\\d\\.json") && file.substring(0,10).compareTo(through)<=0)
                result.add(file.substring(0,10));
        }
        Collections.sort(result, Collections.reverseOrder());
        return result;
    }
    Set<String> prior(String through) throws Exception {
        Set<String> excluded = new HashSet<>();
        int weeks=0;
        for (String date : dates(through)) {
            if (++weeks > 10) break;
            JSONObject issue = issue(date);
            if (issue == null) continue;
            JSONArray cards = issue.getJSONArray("cards");
            for (int i=0; i<cards.length(); i++) excluded.add(cards.getJSONObject(i).getString("doi"));
        }
        return excluded;
    }
    private File credential() { return new File(dir,"provider.bin"); }
    boolean hasKey() { return credential().exists(); }
    private static KeyStore keys() throws Exception {
        KeyStore k=KeyStore.getInstance("AndroidKeyStore");
        k.load(null);
        return k;
    }
    void forget() throws Exception {
        new AtomicFile(credential()).delete();
        keys().deleteEntry(ALIAS);
    }
    void setKey(String value) throws Exception {
        KeyStore k=keys();
        SecretKey key=(SecretKey)k.getKey(ALIAS,null);
        if (key == null) {
            KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
            gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            key=gen.generateKey();
        }
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key);
        if (cipher.getIV().length != 12) throw new IOException();
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        out.write(cipher.getIV());
        out.write(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)));
        if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException();
        write(credential(),out.toByteArray());
    }
    String key() throws Exception {
        byte[] bytes=read(credential());
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,keys().getKey(ALIAS,null),new GCMParameterSpec(128,bytes,0,12));
        return new String(cipher.doFinal(bytes,12,bytes.length-12), StandardCharsets.UTF_8);
    }
}

