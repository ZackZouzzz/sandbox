package com.icfc.sanguo.qishi;

import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import org.json.*;

/** The recruitment panel and illustrated roster, backed by the current campaign. */
final class OfficerHall {
    static final int INK=0xff131d22, PANEL=0xff203038, INSET=0xff18262b, LINE=0xff405052;
    static final int PAPER=0xfff7eed7, GOLD=0xffe7c187, MUTE=0xffb3c0ba, RED=0xff934431;
    private final GameActivity app;

    OfficerHall(GameActivity app){this.app=app;}
    int dp(float v){return Math.round(v*app.getResources().getDisplayMetrics().density);}
    LinearLayout column(){LinearLayout b=new LinearLayout(app);b.setOrientation(LinearLayout.VERTICAL);return b;}
    LinearLayout line(){LinearLayout b=new LinearLayout(app);b.setGravity(Gravity.CENTER_VERTICAL);return b;}
    void pad(View v,int l,int t,int r,int b){v.setPadding(dp(l),dp(t),dp(r),dp(b));}
    GradientDrawable surface(int fill,int edge,int radius){
        GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(radius));
        if(edge!=0)d.setStroke(dp(1),edge);return d;
    }
    void ripple(View v,int fill,int edge,int radius){v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x447d958f),surface(fill,edge,radius),null));}
    TextView text(String value,float size,int color,boolean strong){
        TextView t=new TextView(app);t.setText(value);t.setTextSize(size);t.setTextColor(color);
        t.setIncludeFontPadding(false);t.setGravity(Gravity.CENTER_VERTICAL);
        if(strong)t.setTypeface(Typeface.create("serif",Typeface.BOLD));return t;
    }
    private LinearLayout.LayoutParams share(){return new LinearLayout.LayoutParams(0,-2,1);}
    private void space(LinearLayout box,int h){box.addView(new View(app),new LinearLayout.LayoutParams(1,dp(h)));}
    private void rule(LinearLayout box){View v=new View(app);v.setBackgroundColor(LINE);box.addView(v,-1,dp(1));}
    private void send(String op,Object... args){
        JSONArray a=new JSONArray();for(Object arg:args)a.put(arg);app.choose(op,a);
    }
    private TextView button(String title,boolean primary,boolean enabled,Runnable click){
        TextView v=text(title,14,enabled?(primary?INK:PAPER):0xffaab2ac,true);
        v.setGravity(Gravity.CENTER);pad(v,4,4,4,4);v.setMinHeight(dp(46));v.setFocusable(true);
        ripple(v,enabled?(primary?GOLD:PANEL):INSET,enabled?(primary?GOLD:LINE):LINE,5);
        v.setOnClickListener(w->click.run());v.setEnabled(enabled);return v;
    }
    private int res(String id){return app.getResources().getIdentifier(id,"drawable",app.getPackageName());}
    private ImageView image(int resource){
        ImageView img=new ImageView(app);img.setScaleType(ImageView.ScaleType.CENTER_CROP);
        if(resource!=0)img.setImageResource(resource);return img;
    }
    private FrameLayout.LayoutParams layer(int width,int height,int gravity){
        return new FrameLayout.LayoutParams(width<0?width:dp(width),height<0?height:dp(height),gravity);
    }
    private View shade(GradientDrawable.Orientation direction,int... colors){
        View v=new View(app);v.setBackground(new GradientDrawable(direction,colors));return v;
    }
    View recruit(JSONObject n){
        boolean elite=n.optString("pool").equals("elite");int normal=n.optInt("orders"),special=n.optInt("elite");
        int tickets=elite?special:normal,credit=n.optInt("credit");String pool=elite?"elite":"normal";
        LinearLayout wrap=column();pad(wrap,0,4,0,8);
        LinearLayout box=column();box.setBackground(surface(INSET,LINE,9));box.setClipToOutline(true);wrap.addView(box);
        FrameLayout hero=new FrameLayout(app);box.addView(hero,-1,dp(142));
        hero.addView(image(res("recruit_hall")),-1,-1);
        hero.addView(shade(GradientDrawable.Orientation.LEFT_RIGHT,0xe0131e24,0x751a2426,0x00101a1b),-1,-1);
        LinearLayout words=column();pad(words,16,0,8,13);
        TextView title=text("招贤馆",32,PAPER,true);title.setLetterSpacing(.08f);words.addView(title);
        space(words,4);words.addView(text(n.optString("chance"),13,PAPER,false));
        hero.addView(words,layer(-1,-2,Gravity.BOTTOM));
        LinearLayout controls=column();pad(controls,10,9,10,0);box.addView(controls);
        LinearLayout tabs=line();controls.addView(tabs);
        for(int i=0;i<2;i++){
            final boolean e=i==1,active=e==elite;String name=e?"精英招募":"普通招募";
            TextView t=text(name+"  ·  "+(e?special:normal)+"券",14,active?GOLD:MUTE,active);
            t.setMinHeight(dp(44));t.setGravity(Gravity.CENTER);t.setSelected(active);t.setFocusable(true);
            ripple(t,active?0xff354144:INSET,active?0xff8e7957:0,4);t.setOnClickListener(w->send("pool",e?"elite":"normal"));
            LinearLayout.LayoutParams lp=share();if(i>0)lp.leftMargin=dp(5);tabs.addView(t,lp);
        }
        space(controls,7);
        LinearLayout actions=line();controls.addView(actions);
        actions.addView(button("招募一次",true,tickets>=1,()->send("draw",pool,1)),share());
        LinearLayout.LayoutParams right=share();right.leftMargin=dp(6);
        actions.addView(button("招募十次",false,tickets>=10,()->send("draw",pool,10)),right);
        space(controls,9);rule(controls);
        TextView exchange=text("6 试玩点换 6 精英券　·　余 "+credit+" 点　›",13,credit>=6?GOLD:MUTE,false);
        pad(exchange,4,0,4,0);exchange.setMinHeight(dp(46));exchange.setFocusable(true);
        ripple(exchange,INSET,0,3);exchange.setOnClickListener(v->send("exchange","tickets",0,"credit"));exchange.setEnabled(credit>=6);controls.addView(exchange);
        return wrap;
    }
    private int factionColor(String faction){
        switch(faction){case "魏":return 0xff395d73;case "蜀":return 0xff43614b;case "吴":return 0xff97513b;default:return 0xff725775;}
    }
    private int rankColor(String grade){return grade.equals("名将")?0xffedc479:grade.equals("精英")?0xffa9c8d9:0xffc6c5a9;}
    private FrameLayout portrait(JSONObject h){
        FrameLayout frame=new FrameLayout(app);
        String name=h.optString("name"),faction=h.optString("faction");
        frame.setBackgroundColor(factionColor(faction));
        TextView initials=text(name.isEmpty()?faction:name.substring(0,1),36,PAPER,true);initials.setGravity(Gravity.CENTER);
        frame.addView(initials,-1,-1);
        int id=res("officer_"+h.optString("asset").replace('-','_'));
        if(id!=0){
            ImageView art=image(id);art.setContentDescription(name+"立绘");frame.addView(art,-1,-1);
        }
        return frame;
    }
    View drillTeam(JSONObject n){
        LinearLayout row=line(); JSONArray officers=n.optJSONArray("officers");
        String[] positions={"主将","副将一","副将二"};
        for(int i=0;i<officers.length();i++){
            final int slot=i;boolean active=i==n.optInt("active");
            JSONObject h=officers.optJSONObject(i);
            LinearLayout cell=column();cell.setBackground(surface(PANEL,active?GOLD:LINE,5));cell.setClipToOutline(true);
            LinearLayout.LayoutParams lp=share();lp.setMargins(dp(2),0,dp(2),0);row.addView(cell,lp);
            cell.addView(portrait(h),-1,dp(76));
            TextView tag=text(positions[i]+" · "+h.optString("name"),13,active?GOLD:PAPER,true);
            pad(tag,4,6,2,6);cell.addView(tag);cell.setFocusable(true);cell.setSelected(active);
            cell.setContentDescription(positions[i]+" "+h.optString("name")+"，更换武将");
            cell.setOnClickListener(v->send("drillEdit","slot",slot));
        }
        return row;
    }
    View roster(JSONObject n){
        JSONArray all=n.optJSONArray("officers");int count=all.length();
        LinearLayout box=column();pad(box,0,4,0,6);
        LinearLayout heading=line();pad(heading,1,3,1,9);box.addView(heading);
        heading.addView(text(n.optString("title"),21,PAPER,true),share());
        heading.addView(text(count+" / "+n.optInt("total"),14,GOLD,false));
        int width=app.getResources().getConfiguration().screenWidthDp;
        float font=app.getResources().getConfiguration().fontScale;
        int cols=Math.max(1,Math.min(5,(int)((width-22)/(100*Math.max(1,font)))));
        int artHeight=Math.min(157,Math.max(98,(width-28-(cols-1)*8)/cols));
        for(int first=0;first<count;first+=cols){
            LinearLayout row=line();row.setBaselineAligned(false);box.addView(row);
            for(int j=0;j<cols;j++){
                LinearLayout.LayoutParams lp=share();if(j>0)lp.leftMargin=dp(7);
                if(first+j>=count){row.addView(new View(app),lp);continue;}
                JSONObject h=all.optJSONObject(first+j);String name=h.optString("name"),grade=h.optString("grade"),faction=h.optString("faction");
                LinearLayout card=column();card.setBackground(surface(PANEL,LINE,6));card.setClipToOutline(true);row.addView(card,lp);
                FrameLayout frame=portrait(h);card.addView(frame,-1,dp(artHeight));
                frame.addView(shade(GradientDrawable.Orientation.TOP_BOTTOM,0x00000000,0x00000000,0xdf121c21),-1,-1);
                TextView nation=text(faction,12,PAPER,true);nation.setGravity(Gravity.CENTER);nation.setBackground(surface(factionColor(faction),0,3));
                FrameLayout.LayoutParams flag=layer(23,24,Gravity.TOP|Gravity.LEFT);flag.leftMargin=dp(5);frame.addView(nation,flag);
                TextView label=text(name,19,PAPER,true);pad(label,7,0,2,4);frame.addView(label,layer(-1,-2,Gravity.BOTTOM));
                LinearLayout foot=column();pad(foot,7,5,5,7);card.addView(foot);
                foot.addView(text(grade+"  ·  "+h.optInt("level")+"级",13,rankColor(grade),false));
                foot.addView(text(h.optInt("stars")+"星　"+h.optString("weapon"),12,MUTE,false));
                card.setFocusable(true);card.setContentDescription(name+"，"+faction+"，"+grade+"，查看武将");
                card.setOnClickListener(v->send("hero",h.optInt("id")));
            }
            space(box,8);
        }
        return box;
    }
    View officer(JSONObject n){
        LinearLayout wrap=column();pad(wrap,0,5,0,5);
        LinearLayout panel=line();panel.setBackground(surface(PANEL,LINE,8));panel.setClipToOutline(true);wrap.addView(panel);
        panel.addView(portrait(n),dp(113),dp(145));LinearLayout info=column();pad(info,12,5,6,5);panel.addView(info,share());
        info.addView(text(n.optString("faction")+"　"+n.optString("grade"),14,GOLD,true));
        space(info,3);info.addView(text(n.optString("name"),26,PAPER,true));space(info,6);
        info.addView(text(n.optInt("stars")+" 星  ·  "+n.optInt("level")+" 级  ·  "+n.optString("weapon"),14,PAPER,false));
        space(info,4);info.addView(text("战功 "+n.optInt("xp")+"　碎片 "+n.optInt("shards"),13,MUTE,false));
        return wrap;
    }
}

