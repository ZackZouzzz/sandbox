package com.icfc.sanguo.qishi;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.text.InputType;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import java.security.SecureRandom;
import java.util.Locale;

final class CloudRoleDialog {
    private CloudRoleDialog() {}
    private static void enableButtons(AlertDialog dialog,boolean enabled){
        for(int id:new int[]{AlertDialog.BUTTON_POSITIVE,AlertDialog.BUTTON_NEGATIVE,AlertDialog.BUTTON_NEUTRAL}){
            android.widget.Button button=dialog.getButton(id);if(button!=null)button.setEnabled(enabled);
        }
    }
    private static String makeKey(){
        byte[] bytes=new byte[16];new SecureRandom().nextBytes(bytes);
        StringBuilder out=new StringBuilder();
        for(int i=0;i<bytes.length;i++){
            if(i>0&&i%2==0)out.append('-');
            out.append(String.format(Locale.ROOT,"%02x",bytes[i]&255));
        }
        return out.toString();
    }
    static void show(GameActivity app,String op){
        boolean login=op.equals("roleLogin"),rotate=op.equals("roleRotate"),logout=op.equals("roleLogout");
        AlertDialog.Builder dialog=new AlertDialog.Builder(app).setNegativeButton("返回",null);
        if(logout){
            dialog.setTitle("退出此设备").setMessage("请确认已保存找回码。下次可以凭码重新登录。")
                .setPositiveButton("确认退出",(d,w)->app.choose("roleLogout",new JSONArray())).show();return;
        }
        LinearLayout box=new LinearLayout(app);box.setOrientation(LinearLayout.VERTICAL);int pad=Math.round(20*app.getResources().getDisplayMetrics().density);box.setPadding(pad,pad,pad,0);
        TextView note=new TextView(app);note.setText(login?"输入此前保存的找回码。若当前云端角色有进度，请先保存它的找回码。":
            "请将找回码保存到手机以外的安全位置。持码者可以登录此角色。"+(rotate?"完成后旧码和其他设备的登录都会失效。":""));
        box.addView(note);
        EditText input=new EditText(app);input.setSingleLine();input.setHint("角色找回码");input.setContentDescription("角色找回码");
        if(login)input.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        else{input.setText(makeKey());input.setKeyListener(null);input.setTextIsSelectable(true);}
        box.addView(input);
        if(login)input.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){input.setTag(null);}
            public void afterTextChanged(android.text.Editable s){}
        });
        android.widget.Button file=new android.widget.Button(app);
        file.setText(login?"从找回卡读取":"保存找回卡到文件");
        file.setOnClickListener(v->app.roleCards.choose(input,login,app.roleId()));
        box.addView(file);
        TextView status=new TextView(app);status.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);box.addView(status);
        android.widget.ScrollView scroll=new android.widget.ScrollView(app);scroll.addView(box);
        dialog.setTitle(login?"找回云端角色":rotate?"更换角色找回码":"绑定当前云端角色").setView(scroll)
            .setPositiveButton(login?"登录此角色":"我已保存，完成绑定",null);
        if(!login)dialog.setNeutralButton("复制找回码",null);
        else if(app.hasUnboundRole())dialog.setNeutralButton("先绑定当前角色",(d,w)->show(app,"roleBind"));
        AlertDialog owner=dialog.create();owner.setOnDismissListener(d->app.roleCards.dismissed(input));owner.show();
        owner.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String key=input.getText().toString().trim();
            if(!key.replaceAll("[-\\s]","").matches("[a-fA-F0-9]{32}")){input.setError("请填写完整的 32 位找回码");return;}
            JSONArray args=new JSONArray().put(key);
            if(login&&input.getTag() instanceof String)args.put(input.getTag());
            owner.setCancelable(false);
            enableButtons(owner,false);
            input.setEnabled(false);file.setEnabled(false);status.setText("正在等待云端确认…");
            app.confirmRole(op,args,error->{
                if(error==null){owner.dismiss();return;}
                owner.setCancelable(true);
                enableButtons(owner,true);
                input.setEnabled(true);file.setEnabled(true);status.setText("未确认 · "+error+"。可用本次找回码重试。");
            });
        });
        if(!login)owner.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{
            ClipboardManager clipboard=(ClipboardManager)app.getSystemService(Context.CLIPBOARD_SERVICE);
            ClipData clip=ClipData.newPlainText("角色找回码",input.getText().toString());
            android.os.PersistableBundle description=new android.os.PersistableBundle();
            description.putBoolean("android.content.extra.IS_SENSITIVE",true);clip.getDescription().setExtras(description);
            clipboard.setPrimaryClip(clip);
            Toast.makeText(app,"已复制，请妥善保存",Toast.LENGTH_SHORT).show();
        });
    }
}
