package com.icfc.sanguo.qishi;

import android.view.Gravity;
import android.widget.*;
import org.json.JSONObject;

final class MapViewport extends FrameLayout {
    final AtlasView atlas;
    MapViewport(GameActivity app,OfficerHall h,JSONObject node){
        super(app);
        atlas=new AtlasView(app,node,app);addView(atlas,-1,-1);
        LinearLayout controls=h.line();controls.setBackground(h.surface(0xea1e2b2e,OfficerHall.LINE,5));
        LayoutParams position=new LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.RIGHT);
        position.rightMargin=h.dp(6);position.bottomMargin=h.dp(5);addView(controls,position);
        for(int i=-1;i<=1;i++){
            final int direction=i;
            TextView v=h.text(i<0?"−":i>0?"＋":"全图",i==0?12:18,OfficerHall.PAPER,true);
            v.setGravity(Gravity.CENTER);v.setContentDescription(i<0?"缩小地图":i>0?"放大地图":"查看整个战区");v.setFocusable(true);
            h.ripple(v,0,0,5);v.setOnClickListener(w->atlas.zoomMap(direction));controls.addView(v,h.dp(42),h.dp(42));
        }
    }
}

