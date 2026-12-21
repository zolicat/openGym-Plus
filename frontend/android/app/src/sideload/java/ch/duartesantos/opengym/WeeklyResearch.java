package ch.duartesantos.opengym;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

/** Public papers only. Model output never supplies the article identity or links. */
final class WeeklyResearch {
    static final String[] TOPICS = {"运动", "饮食", "健康"};
    static final String[][] TERMS = {
        {"exercise", "physical activity", "resistance training", "walking", "sedentary", "aerobic training", "cardiorespiratory fitness"},
        {"diet", "dietary", "nutrition", "whole grain", "ultra-processed", "plant-based", "food intake", "yogurt", "nuts"},
        {"sleep", "blood pressure", "hypertension", "lifestyle", "mental health", "healthy ageing", "healthy aging", "multimorbidity"}
    };
    static final String[][] JOURNALS = {
        {"Nature","Nat Med","Nat Metab","Nat Aging","Nat Food","Nat Hum Behav","Nat Commun","Commun Med (Lond)",
         "NPJ Digit Med","NPJ Sci Food","Lancet","Lancet Public Health","Lancet Healthy Longev","Lancet Digit Health",
         "Lancet Diabetes Endocrinol","Lancet Glob Health","Lancet Reg Health West Pac","Lancet Reg Health Eur",
         "EClinicalMedicine","Lancet Psychiatry"},
        {"BMJ","JAMA","JAMA Intern Med","JAMA Netw Open","N Engl J Med","Br J Sports Med","Am J Clin Nutr","Circulation","Diabetes Care"}
    };
    private static final long DAY = 86400000L;
    private static String join(List<String> parts) {
        StringBuilder result = new StringBuilder();
        for (String item : parts) {
            if (result.length()>0) result.append(" OR ");
            result.append(item);
        }
        return result.toString();
    }
    static String query(int index, String issue) throws Exception {
        SimpleDateFormat fmt = dateFormat();
        String since = fmt.format(new Date(fmt.parse(issue).getTime() - 55 * DAY));
        ArrayList<String> j = new ArrayList<>(), terms = new ArrayList<>();
        for (String[] tier : JOURNALS) for (String name : tier) j.add("JOURNAL:\"" + name + "\"");
        for (String t : TERMS[index]) terms.add("TITLE:\"" + t + "\"");
        String q = "SRC:MED AND HAS_ABSTRACT:Y AND FIRST_PDATE:[" + since + " TO " + issue + "] AND ("
            + join(j) + ") AND (" + join(terms) + ") sort_date:y";
        return "https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&pageSize=45&query="
            + URLEncoder.encode(q, "UTF-8");
    }

    static SimpleDateFormat dateFormat() {
        SimpleDateFormat df = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        df.setTimeZone(TimeZone.getTimeZone("UTC"));
        df.setLenient(false);
        return df;
    }

    static JSONObject request(String url, String key, JSONObject body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(8500);
        c.setReadTimeout(body == null ? 25000 : 45000);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("User-Agent", "openGymPlus/1.4.7 (weekly research)");
        try {
            if (body != null) {
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                c.setRequestProperty("Authorization", "Bearer " + key);
                try (OutputStream out = c.getOutputStream()) { out.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            }
            int status = c.getResponseCode();
            if (status != 200) throw new IOException("HTTP " + status);
            try (InputStream in = c.getInputStream(); ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
                byte[] chunk = new byte[16384];
                int n;
                while ((n = in.read(chunk)) != -1) {
                    if (buffer.size() + n > 4000000 || Thread.currentThread().isInterrupted()) throw new IOException();
                    buffer.write(chunk, 0, n);
                }
                return new JSONObject(buffer.toString("UTF-8"));
            }
        } finally { c.disconnect(); }
    }

    private static String clean(String s) {
        return s.replaceAll("<[^>]{1,150}>", " ").replace("&amp;", "&").replace("&lt;", "<")
            .replace("&gt;", ">").replace("&nbsp;", " ").replaceAll("\\s+", " ").trim();
    }
    private static String design(String material) {
        if (material.matches(".*(systematic review|meta.analysis).*")) return "系统综述";
        if (material.matches(".*randomi[sz]ed (controlled |clinical )?trial.*")) return "随机试验";
        if (material.matches(".*(prospective|cohort|longitudinal|follow.up).*")) return "随访研究";
        if (material.matches(".*(cross.sectional|observational|survey|case.control).*")) return "观察研究";
        return "";
    }
    static JSONObject select(JSONObject response, int index, String issue, Set<String> excluded) throws Exception {
        JSONArray hits = response.getJSONObject("resultList").getJSONArray("result");
        JSONObject best = null;
        int max = -1;
        SimpleDateFormat df = dateFormat();
        long end = df.parse(issue).getTime();
        for (int i=0; i<hits.length(); i++) {
            JSONObject r = hits.optJSONObject(i);
            if (r == null) continue;
            JSONObject ji = r.optJSONObject("journalInfo");
            JSONObject j = ji == null ? null : ji.optJSONObject("journal");
            if (j == null) continue;
            String journal = j.optString("medlineAbbreviation", "");
            boolean preferred = Arrays.asList(JOURNALS[0]).contains(journal);
            if (!preferred && !Arrays.asList(JOURNALS[1]).contains(journal)) continue;
            String doi = r.optString("doi", "").toLowerCase(Locale.ROOT);
            String date = r.optString("firstPublicationDate", ""), id = r.optString("id", "");
            if (!doi.matches("10\\.\\d{4,9}/[-a-z0-9._();/:]{2,180}") || excluded.contains(doi)
                || !id.matches("\\d{5,10}") || !date.matches("\\d{4}-\\d\\d-\\d\\d")) continue;
            int age;
            try { age = (int)((end - df.parse(date).getTime()) / DAY); } catch (Exception invalid) { continue; }
            if (age < 0 || age > 55) continue;
            String title = clean(r.optString("title", "")), abs = clean(r.optString("abstractText", ""));
            String type = String.valueOf(r.optJSONObject("pubTypeList")).toLowerCase(Locale.ROOT);
            String subject = title.toLowerCase(Locale.ROOT);
            if (title.length() < 12 || title.length() > 420 || abs.length() < 250
                || (subject + " " + type).matches(".*\\b(retracted|retraction|withdrawn|correction|expression of concern|erratum|comment|protocol|editorial|letter|mice|murine|rats|in vitro|mouse|animal model|preprint)\\b.*")) continue;
            String design = design(type + " " + subject + " " + abs.toLowerCase(Locale.ROOT));
            if (design.isEmpty()) continue;
            int score = (age < 7 ? 200 : age < 28 ? 100 : 0) + (preferred ? 32 : 0)
                + (design.equals("随机试验") || design.equals("系统综述") ? 12 : 0) + 55 - age;
            if (score <= max) continue;
            max = score;
            best = new JSONObject().put("topic", TOPICS[index]).put("doi", doi).put("pmid", id)
                .put("date", date).put("title", title).put("journal", journal).put("design", design)
                .put("abstract", abs.substring(0, Math.min(6200, abs.length())));
        }
        return best;
    }

    static JSONArray reload(JSONArray cards) throws Exception {
        List<String> ids = new ArrayList<>();
        for (int i=0;i<cards.length();i++) {
            String pmid=cards.getJSONObject(i).getString("pmid");
            if (!pmid.matches("[0-9]{5,10}")) throw new IOException();
            ids.add("EXT_ID:"+pmid);
        }
        String url = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=core&query="
            + URLEncoder.encode("SRC:MED AND ("+join(ids)+")", "UTF-8");
        JSONArray results = request(url,null,null).getJSONObject("resultList").getJSONArray("result");
        for(int i=0;i<cards.length();i++) {
            JSONObject card=cards.getJSONObject(i);
            for(int n=0;n<results.length();n++) {
                JSONObject paper=results.getJSONObject(n);
                if (card.getString("pmid").equals(paper.optString("id"))
                    && card.getString("doi").equalsIgnoreCase(paper.optString("doi"))
                    && !paper.optString("pubTypeList").toLowerCase(Locale.ROOT).contains("retract")) {
                    String abs=clean(paper.getString("abstractText"));
                    if (abs.length()>250) card.put("abstract",abs.substring(0,Math.min(6200,abs.length())));
                }
            }
            if (!card.has("abstract")) throw new IOException();
        }
        return cards;
    }

    static JSONArray collect(String issue, Set<String> excluded) throws Exception {
        JSONArray cards = new JSONArray();
        for (int i=0; i<TOPICS.length; i++) {
            if (Thread.currentThread().isInterrupted()) throw new InterruptedException();
            JSONObject selected = select(request(query(i,issue), null, null), i, issue, excluded);
            if (selected != null) {
                excluded.add(selected.getString("doi"));
                cards.put(selected);
            }
        }
        return cards;
    }
}

