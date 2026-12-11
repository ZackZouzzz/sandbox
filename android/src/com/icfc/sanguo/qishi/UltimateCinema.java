package com.icfc.sanguo.qishi;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.widget.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Presentation-only. Dismissing or replacing a clip never issues a game command. */
final class UltimateCinema {
    private static final int PICK = 714;
    private final GameActivity app;
    private final OfficerHall style;
    private final SharedPreferences prefs;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private AlertDialog dialog;
    private VideoView player;
    private Runnable deadline;
    private String picking;

    UltimateCinema(GameActivity app,SharedPreferences prefs,OfficerHall style){
        this.app=app;this.prefs=prefs;this.style=style;
    }
    boolean isOpen(){return dialog!=null;}
    void close(){if(dialog!=null)dialog.dismiss();}
    private void cleanup(){
        cancelDeadline();
        if(player!=null){player.stopPlayback();player=null;}
        dialog=null;
    }
    private void cancelDeadline(){if(deadline!=null){handler.removeCallbacks(deadline);deadline=null;}}
    private void after(int ms,Runnable task){cancelDeadline();deadline=task;handler.postDelayed(task,ms);}
    private int resource(String key,String type){
        if(!key.matches("[a-z0-9-]+"))return 0;
        return app.getResources().getIdentifier("ultimate_"+key.replace('-','_'),type,app.getPackageName());
    }
    void library(JSONArray entries,String title){
        if(entries==null||isOpen())return;
        String[] labels=new String[entries.length()];
        for(int i=0;i<labels.length;i++){
            JSONArray e=entries.optJSONArray(i);labels[i]=e.optString(2)+"　·　"+e.optString(1);
        }
        int[] selected={-1};
        dialog=new AlertDialog.Builder(app).setTitle(title).setItems(labels,(d,i)->selected[0]=i)
            .setNegativeButton("返回",null).create();
        dialog.setOnDismissListener(d->{
            if(dialog==d)cleanup();
            if(selected[0]>=0&&!app.isFinishing()&&!app.isDestroyed())preview(entries.optJSONArray(selected[0]));
        });dialog.show();
    }
    void preview(JSONArray e){
        if(e!=null)show(e.optString(0),e.optString(1),e.optString(2),e.optString(3)+"\n"+e.optString(4),true);
    }
    void cast(JSONObject n){
        String side=n.optString("practiceSide");
        show(n.optString("ultimate"),n.optString("effect"),(side.isEmpty()?"":side+" · ")+n.optString("caster"),n.optString("castDetail"),false);
    }
    private void show(String key,String name,String caster,String detail,boolean preview){
        if(isOpen()||app.isFinishing()||!key.matches("[a-z0-9-]+"))return;
        LinearLayout box=style.column();box.setBackgroundColor(OfficerHall.INK);
        FrameLayout stage=new FrameLayout(app);int width=app.getResources().getConfiguration().screenWidthDp;
        box.addView(stage,-1,style.dp(Math.min(220,Math.max(126,(width-48)/2))));
        ImageView still=new ImageView(app);still.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int art=resource(key,"drawable");if(art!=0)still.setImageResource(art);stage.addView(still,-1,-1);
        TextView caption=style.text(detail,14,OfficerHall.PAPER,false);style.pad(caption,14,10,14,12);box.addView(caption);
        AlertDialog.Builder builder=new AlertDialog.Builder(app).setTitle(caster+" · "+name).setView(box)
            .setNegativeButton(preview?"返回":"跳过",null);
        if(preview){
            builder.setPositiveButton("替换视频",(d,w)->pick(key));
            if(prefs.contains("clip."+key))builder.setNeutralButton("恢复内置",(d,w)->{forget(key);toast("已恢复内置演出");});
        }
        AlertDialog owner=builder.create();dialog=owner;
        owner.setOnDismissListener(d->{if(dialog==owner)cleanup();});owner.show();
        if(!ValueAnimator.areAnimatorsEnabled()){if(!preview)after(1200,owner::dismiss);return;}
        int id=resource(key,"raw");
        Uri bundled=id==0?null:Uri.parse("android.resource://"+app.getPackageName()+"/"+id);
        String chosen=prefs.getString("clip."+key,null);
        play(owner,stage,chosen==null?bundled:Uri.parse(chosen),chosen==null?null:bundled,preview);
    }
    private void play(AlertDialog owner,FrameLayout stage,Uri uri,Uri fallback,boolean preview){
        if(dialog!=owner)return;
        if(uri==null){if(!preview)after(1200,owner::dismiss);return;}
        VideoView video=new VideoView(app);player=video;
        stage.addView(video,new FrameLayout.LayoutParams(-1,-2,Gravity.CENTER));
        Runnable failed=()->{
            if(dialog!=owner||player!=video)return;
            cancelDeadline();video.stopPlayback();stage.removeView(video);player=null;
            if(fallback!=null)play(owner,stage,fallback,null,preview);
            else if(!preview)after(1200,owner::dismiss);
        };
        video.setOnErrorListener((m,w,e)->{handler.post(failed);return true;});
        video.setOnPreparedListener(m->{
            if(dialog!=owner||player!=video)return;
            cancelDeadline();float volume=prefs.getBoolean("sound",false)?.7f:0f;
            m.setVolume(volume,volume);video.start();
        });
        video.setOnCompletionListener(m->{
            if(dialog!=owner||player!=video)return;
            if(preview){video.stopPlayback();stage.removeView(video);player=null;}
            else owner.dismiss();
        });
        after(4000,failed);
        try{video.setVideoURI(uri);}catch(RuntimeException ex){failed.run();}
    }
    private void pick(String key){
        picking=key;
        Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("video/mp4").addCategory(Intent.CATEGORY_OPENABLE);
        try{app.startActivityForResult(pick,PICK);}catch(android.content.ActivityNotFoundException e){toast("未找到文件选择器");}
    }
    void result(int request,int result,Intent data){
        if(request!=PICK)return;
        String key=picking;picking=null;
        if(result!=Activity.RESULT_OK||data==null||data.getData()==null||key==null)return;
        Uri uri=data.getData();
        new Thread(()->{
            MediaMetadataRetriever reader=new MediaMetadataRetriever();
            try{
                reader.setDataSource(app,uri);
                if(!"yes".equals(reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO)))
                    throw new IllegalArgumentException();
                app.getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);
                handler.post(()->{
                    String old=prefs.getString("clip."+key,null);
                    prefs.edit().putString("clip."+key,uri.toString()).apply();
                    releaseUnused(old);toast("已替换，下次施放或预览时生效");
                });
            }catch(Exception e){handler.post(()->toast("无法读取该视频，请选择其他 MP4 文件"));}
            finally{try{reader.release();}catch(Exception ignored){}}
        },"技能视频校验").start();
    }
    private void forget(String key){
        String old=prefs.getString("clip."+key,null);
        prefs.edit().remove("clip."+key).apply();releaseUnused(old);
    }
    private void releaseUnused(String old){
        if(old==null||prefs.getAll().containsValue(old))return;
        try{app.getContentResolver().releasePersistableUriPermission(Uri.parse(old),Intent.FLAG_GRANT_READ_URI_PERMISSION);}
        catch(SecurityException ignored){}
    }
    private void toast(String s){Toast.makeText(app,s,Toast.LENGTH_SHORT).show();}
}

