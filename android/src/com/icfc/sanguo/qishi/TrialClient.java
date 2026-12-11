package com.icfc.sanguo.qishi;

import android.content.SharedPreferences;
import org.json.*;
import javax.net.ssl.HttpsURLConnection;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Only structured game commands cross the network. All screens are installed in the APK. */
final class TrialClient {
    private static final String ENDPOINT="https://temperatures-pitch-bureau-male.trycloudflare.com/api/trial";
    private final SharedPreferences prefs;
    static final class SessionExpired extends IOException {SessionExpired(){super("设备登录已失效，请用找回码登录");}}
    private long revision;
    private String role="";
    TrialClient(SharedPreferences prefs){this.prefs=prefs;}

    JSONObject request(JSONObject input) throws Exception {
        String op=input.getString("op");
        boolean identity=op.startsWith("role");
        boolean mutation=!identity&&!op.equals("start")&&!op.equals("sync")&&!op.equals("wildView");
        // Resolve an interrupted command using its original receipt before accepting another.
        String outstanding=prefs.getString("pending","");
        if(!outstanding.isEmpty()){
            try{
                JSONObject result=post(new JSONObject(outstanding));
                prefs.edit().remove("pending").commit();
                if(!identity)return result;
            }catch(SessionExpired expired){
                // A fresh login can continue after the stale device's pending request has been cleared.
                if(!op.equals("roleLogin"))throw expired;
            }
        }
        if(!role.isEmpty()&&(mutation||identity))input.put("role",role);
        if(identity)input.put("revision",revision);
        if(mutation){
            input.put("id",UUID.randomUUID().toString()).put("revision",revision);
            if(!prefs.edit().putString("pending",input.toString()).commit())throw new IOException("无法保存待确认指令");
        }
        JSONObject result=post(input);
        if(mutation)prefs.edit().remove("pending").commit();
        return result;
    }

    private JSONObject post(JSONObject payload) throws Exception {
        HttpsURLConnection c=(HttpsURLConnection)new URL(ENDPOINT).openConnection();
        try {
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(6000);c.setReadTimeout(8000);
            c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
            c.setRequestProperty("X-Sanguo-Trial","1");
            String cookie=prefs.getString("session","");
            if(!cookie.isEmpty())c.setRequestProperty("Cookie",cookie);
            byte[] bytes=payload.toString().getBytes(StandardCharsets.UTF_8);c.setFixedLengthStreamingMode(bytes.length);
            try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            int status=c.getResponseCode();
            if(status==401){prefs.edit().remove("session").remove("resumeRole").remove("pending").commit();throw new SessionExpired();}
            if(status>=400&&status<500&&status!=408&&status!=409&&status!=429)prefs.edit().remove("pending").commit();
            if(status!=200&&status!=409){
                if(status==403&&payload.optString("op").equals("roleLogin"))throw new IOException("找回码无效，请核对后重试");
                if(status==429)throw new IOException("尝试次数过多，请稍后再试");
                if(status>=500)throw new IOException("云端暂时不可用");
                throw new IOException("云端响应 "+status);
            }
            String issued=c.getHeaderField("Set-Cookie");
            if(issued!=null&&issued.split(";",2)[0].matches("sanguo_trial=[a-f0-9]{64}"))
                if(!prefs.edit().putString("session",issued.split(";",2)[0]).commit())throw new IOException("无法保存云端会话");
            try(InputStream stream=status==409?c.getErrorStream():c.getInputStream();ByteArrayOutputStream buffer=new ByteArrayOutputStream()){
                byte[] chunk=new byte[8192];int n;
                while((n=stream.read(chunk))!=-1){buffer.write(chunk,0,n);if(buffer.size()>8388608)throw new IOException("军情数据过大");}
                JSONObject reply=new JSONObject(buffer.toString("UTF-8"));
                if(!reply.has("state"))throw new IOException(reply.optString("error","云端响应异常"));
                if(payload.optString("op").equals("roleLogout"))prefs.edit().remove("session").remove("resumeRole").commit();
                JSONObject identity=reply.optJSONObject("identity");role=identity==null?"":identity.optString("id");
                if(!payload.optString("op").equals("roleLogout"))prefs.edit().putBoolean("resumeRole",identity!=null&&identity.optBoolean("bound")).apply();
                revision=reply.getLong("revision");return reply;
            }
        }finally{c.disconnect();}
    }
}
