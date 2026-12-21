package ch.duartesantos.opengym;

import java.util.*;
import org.json.*;
import org.junit.Test;
import static org.junit.Assert.*;

public class WeeklyResearchTest {
    private static JSONObject paper(String journal, String date, String id) throws Exception {
        StringBuilder text = new StringBuilder("Prospective cohort study. ");
        for (int i=0;i<12;i++) text.append("Participants were followed for two years. ");
        return new JSONObject().put("firstPublicationDate",date).put("id",id).put("doi","10.1001/trial."+id)
                .put("abstractText",text.toString()).put("title","Walking and physical activity in adults")
                .put("journalInfo",new JSONObject().put("journal",new JSONObject().put("medlineAbbreviation",journal)));
    }
    private static JSONObject pick(JSONArray items,Set<String> blocked) throws Exception {
        return WeeklyResearch.select(new JSONObject().put("resultList",new JSONObject().put("result",items)),
                0,"2026-12-20",blocked);
    }
    @Test public void favorsRecentThenPreferredJournalsAndSkipsDuplicates() throws Exception {
        JSONArray hits = new JSONArray().put(paper("Nature","2026-12-13","11111111"))
                .put(paper("BMJ","2026-12-20","22222222"))
                .put(paper("Lancet","2026-12-14","33333333"));
        assertEquals("33333333",pick(hits,Collections.emptySet()).getString("pmid"));
        assertEquals("22222222",pick(hits,Collections.singleton("10.1001/trial.33333333")).getString("pmid"));
    }
    @Test public void excludesInvalidOrUnsafeEntriesWithoutMakingUpResults() throws Exception {
        JSONArray hits = new JSONArray().put(paper("Nature","2026-12-21","11111111"))
                .put(paper("BMJ","2026-10-01","11111121")).put(paper("Unlisted","2026-12-20","22222222"))
                .put(paper("Lancet","2026-12-20","33333333").put("title","Retraction: an exercise study"))
                .put(paper("Nature","2026-12-20","44444444").put("title","Walking in mice"))
                .put(paper("BMJ","2026-12-20","55555555").put("doi","https://example.org"))
                .put(paper("BMJ","2026-12-20","66666666").put("abstractText",""));
        assertNull(pick(hits,Collections.emptySet()));
    }
    @Test public void inputWhitelistAndImmutableCitation() throws Exception {
        JSONObject record = pick(new JSONArray().put(paper("BMJ","2026-12-18","11111111")),Collections.emptySet());
        record.put("health","private");
        JSONArray papers=new JSONArray().put(record);
        String request=WeeklyAnalysis.payload(papers).toString();
        assertFalse(request.contains("private"));
        JSONObject input=new JSONObject().put("heading","步行研究").put("finding","示例结果")
            .put("action","谨慎理解").put("caution","适用范围有限").put("doi","10.9999/fake");
        JSONObject result=WeeklyAnalysis.combine(papers,new JSONObject().put("11111111",input)).getJSONObject(0);
        assertEquals(record.getString("doi"),result.getString("doi"));
        assertFalse(result.has("abstract"));
        assertFalse(result.has("health"));
        assertThrows(JSONException.class,()->WeeklyAnalysis.combine(papers,new JSONObject().put("22222222",input)));
        input.put("action","阅读链接 https://example.org");
        assertThrows(JSONException.class,()->WeeklyAnalysis.combine(papers,new JSONObject().put("11111111",input)));
    }
}

