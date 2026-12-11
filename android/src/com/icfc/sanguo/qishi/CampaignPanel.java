package com.icfc.sanguo.qishi;

import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import org.json.*;

/** Selected building, mission intelligence and after-action detail share the same card. */
final class CampaignPanel extends LinearLayout {
    private final GameActivity app;
    private final OfficerHall h;
    private final TextView title,eyebrow,detail,metric,note;
    private final ImageView icon;
    private final ProgressBar progress;
    private final LinearLayout actions;
    private String art="",buttons="";

    CampaignPanel(GameActivity app,OfficerHall h,JSONObject data){
        super(app);this.app=app;this.h=h;setOrientation(VERTICAL);h.pad(this,0,4,0,5);
        LinearLayout panel=h.column();panel.setBackground(h.surface(OfficerHall.PANEL,OfficerHall.LINE,8));panel.setClipToOutline(true);addView(panel);
        LinearLayout head=h.line();h.pad(head,12,10,10,8);panel.addView(head);
        LinearLayout copy=h.column();head.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
        eyebrow=h.text("",12,OfficerHall.GOLD,false);copy.addView(eyebrow);
        title=h.text("",22,OfficerHall.PAPER,true);h.pad(title,0,3,0,3);copy.addView(title);
        detail=h.text("",14,OfficerHall.PAPER,false);copy.addView(detail);
        icon=new ImageView(app);LinearLayout.LayoutParams size=new LinearLayout.LayoutParams(h.dp(77),h.dp(64));size.leftMargin=h.dp(6);head.addView(icon,size);
        LinearLayout body=h.column();h.pad(body,12,0,12,8);panel.addView(body);
        metric=h.text("",13,OfficerHall.GOLD,false);body.addView(metric);
        progress=new ProgressBar(app,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(OfficerHall.GOLD));body.addView(progress,-1,h.dp(6));
        note=h.text("",13,OfficerHall.MUTE,false);h.pad(note,0,5,0,2);body.addView(note);
        actions=h.line();h.pad(actions,0,6,0,0);body.addView(actions);
        update(data);
    }
    private void optional(TextView v,String value){v.setText(value);v.setVisibility(value.isEmpty()?GONE:VISIBLE);}
    void update(JSONObject n){
        title.setText(n.optString("title"));eyebrow.setText(n.optString("eyebrow"));detail.setText(n.optString("detail"));
        optional(metric,n.optString("metric"));optional(note,n.optString("note"));
        String nextArt=n.optString("art");icon.setVisibility(nextArt.isEmpty()?GONE:VISIBLE);
        if(!art.equals(nextArt)){
            art=nextArt;icon.setImageBitmap(art.isEmpty()?null:app.bitmap(art));
            icon.setScaleType(n.optBoolean("wideArt")?ImageView.ScaleType.CENTER_CROP:ImageView.ScaleType.FIT_CENTER);
            icon.setBackground(h.surface(OfficerHall.INSET,0,5));icon.setClipToOutline(true);
        }
        progress.setVisibility(n.has("fill")?VISIBLE:GONE);
        progress.setProgress((int)Math.round(100*Math.max(0,Math.min(1,n.optDouble("fill",0)))));
        JSONArray list=n.optJSONArray("actions");String ids=list==null?"":list.toString();
        if(!ids.equals(buttons)){
            buttons=ids;actions.removeAllViews();
            for(int i=0;list!=null&&i<list.length();i++){
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);if(i>0)lp.leftMargin=h.dp(7);
                actions.addView(app.action(list.optJSONObject(i)),lp);
            }
        }
        actions.setVisibility(actions.getChildCount()>0?VISIBLE:GONE);
    }
}

