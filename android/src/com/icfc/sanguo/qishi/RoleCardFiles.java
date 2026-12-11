package com.icfc.sanguo.qishi;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.widget.EditText;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

final class RoleCardFiles {
    private static final int OPEN=741, CREATE=742;
    private final GameActivity app;
    private EditText field;
    private String output;
    RoleCardFiles(GameActivity app){this.app=app;}

    void choose(EditText input,boolean login,String role){
        try{
            int request=login?OPEN:CREATE;
            Intent intent=new Intent(login?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(login?"*/*":"application/json");
            field=input;
            if(!login){
                output=new JSONObject().put("format","sanguo-role-card").put("version",1).put("role",role)
                    .put("key",input.getText().toString()).put("说明","持卡者可以登录此角色，请私人保存。完成绑定后生效。").toString(2);
                intent.putExtra(Intent.EXTRA_TITLE,"三国起势-角色-"+role+".json");
            }
            app.startActivityForResult(intent,request);
        }catch(Exception e){clear();notice("无法打开系统文件选择器");}
    }
    private void notice(String message){Toast.makeText(app,message,Toast.LENGTH_LONG).show();}
    private void clear(){field=null;output=null;}
    void dismissed(EditText input){if(input==field)clear();}
    boolean result(int request,int result,Intent data){
        if(request!=OPEN&&request!=CREATE)return false;
        final EditText input=field;
        final String content=output;
        clear();
        if(result!=Activity.RESULT_OK||data==null||data.getData()==null)return true;
        if(input==null){notice("请重新打开找回卡窗口");return true;}
        final Uri uri=data.getData();
        if(!"content".equals(uri.getScheme())){notice("请选择系统文件");return true;}
        new Thread(()->{
            try{
                if(request==CREATE){
                    try(OutputStream out=app.getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        out.write(content.getBytes(StandardCharsets.UTF_8));
                    }
                    app.runOnUiThread(()->{if(input.isAttachedToWindow())notice("找回卡已保存，请完成绑定");});
                }else{
                    String text;
                    try(InputStream in=app.getContentResolver().openInputStream(uri);ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                        if(in==null)throw new IOException();
                        byte[] part=new byte[1024];int n;
                        while((n=in.read(part))!=-1){
                            if(bytes.size()+n>4096)throw new IOException();
                            bytes.write(part,0,n);
                        }
                        text=new String(bytes.toByteArray(),StandardCharsets.UTF_8);
                    }
                    JSONObject card=new JSONObject(text.startsWith("\uFEFF")?text.substring(1):text);
                    String role=card.getString("role"),key=card.getString("key");
                    if(!"sanguo-role-card".equals(card.optString("format"))||card.optInt("version")!=1||
                        !role.matches("[a-f0-9]{16}")||!key.matches("(?i)[a-f0-9]{4}(-[a-f0-9]{4}){7}"))throw new IOException();
                    app.runOnUiThread(()->{
                        if(!input.isAttachedToWindow())return;
                        input.setText(key);input.setTag(role);input.setError(null);
                        notice("将登录角色 "+role+"，请确认");
                    });
                }
            }catch(Exception error){
                app.runOnUiThread(()->{
                    if(!input.isAttachedToWindow())return;
                    if(request==OPEN){input.setText("");input.setTag(null);input.setError("文件不是可用的角色找回卡");}
                    else notice("文件保存失败，可以重新选择位置");
                });
            }
        },"角色找回卡文件").start();
        return true;
    }
}
