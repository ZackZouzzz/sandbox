package com.icfc.sanguo.qishi;

import android.graphics.*;
import org.json.JSONObject;
import org.json.JSONArray;

/** All geometry is in dp. The report supplies the numbers, actor and outcome of each event. */
final class BattlefieldPainter {
    private final AtlasView atlas;
    private final PointF castOrigin=new PointF();
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
    private static final int IVORY=0xfffcf0d0,GOLD=0xfff6c979,JADE=0xff8ed6ac,RED=0xffef9275;
    BattlefieldPainter(AtlasView atlas){this.atlas=atlas;}
    private void text(Canvas c,String s,float x,float y,float size,int color,Paint.Align align,boolean bold){
        p.setColor(color);p.setTextAlign(align);p.setTextSize(size);p.setTypeface(bold?Typeface.create("serif",Typeface.BOLD):Typeface.DEFAULT);
        c.drawText(s,x,y,p);
    }
    private void line(Canvas c,float x,float y,float ex,float ey,int color,float width){
        p.setColor(color);p.setStrokeWidth(width);c.drawLine(x,y,ex,ey,p);
    }
    private static final String[] TYPES={"horse","spear","engineer","bow"};
    private final float[][] arrows=new float[4][4];
    private int arrowCount;
    private final PointF contact=new PointF();
    private final PointF target=new PointF();
    private static float ramp(float phase,float from,float to){
        float k=Math.max(0,Math.min(1,(phase-from)/(to-from)));return k*k*(3-2*k);
    }
    private static float rankX(int rank,boolean ally,float w){
        float x=.07f+(rank%5)*.052f+(rank/5)*.01f;
        return w*(ally?x+.06f:1-x-.05f);
    }
    private static float rankFeet(int rank,float h){return h*(.55f+(rank/5)*.06f);}
    // Match the same rank anchors used by unitLine, including losses within a represented squad.
    private boolean findTarget(JSONObject n,boolean attacker,float fromX,float feet,float w,float h){
        JSONObject base=n.optJSONObject(attacker?"baseFoes":"baseAllies"),before=n.optJSONObject(attacker?"beforeFoes":"beforeAllies"),after=n.optJSONObject(attacker?"foes":"allies");
        if(before==null||after==null)return false;
        float best=Float.MAX_VALUE;int slot=0;
        for(String type:TYPES){
            int old=before.optInt(type),start=base==null?old:Math.max(old,base.optInt(type)),slots=Math.min(4,start);
            int visible=start==0?0:(int)Math.ceil(slots*(double)old/start);
            for(int i=0;i<visible;i++){
                float x=rankX(slot+i,!attacker,w),y=rankFeet(slot+i,h);
                float score=(old>after.optInt(type)?0:4)+3*Math.abs(y-feet)/h+.3f*Math.abs(x-fromX)/w;
                if(score<best){
                    best=score;target.set(x+(attacker?-1:1)*h*.02f,y-h*(type.equals("horse")?.185f:.155f)*.58f);
                }
            }
            slot+=slots;
        }
        return best<Float.MAX_VALUE;
    }
    private static float beat(JSONObject timing,String name,float fallback){
        return timing==null?fallback:(float)timing.optDouble(name,fallback);
    }
    private void volley(Canvas c,float phase,float loose,float impact,float h){
        if(phase<loose||phase>=impact+.045f)return;
        float t=Math.min(1,(phase-loose)/(impact-loose)),arc=h*.12f;
        for(int i=0;i<arrowCount;i++){
            float[] a=arrows[i];float dx=a[2]-a[0],dy=a[3]-a[1];
            float x=a[0]+dx*t,y=a[1]+dy*t-arc*(float)Math.sin(Math.PI*t);
            c.save();c.translate(x,y);c.rotate((float)Math.toDegrees(Math.atan2(dy-arc*Math.PI*Math.cos(Math.PI*t),dx)));
            line(c,-12,0,0,0,0xff513c26,1.8f);line(c,-12,-2,-9,0,IVORY,1.4f);
            Path tip=new Path();tip.moveTo(2,0);tip.lineTo(-3,-2);tip.lineTo(-3,2);tip.close();
            p.setColor(IVORY);c.drawPath(tip,p);c.restore();
        }
    }
    private void unitLine(Canvas c,JSONObject n,boolean ally,float w,float h,float phase,boolean motion){
        JSONObject units=n.optJSONObject(ally?"allies":"foes"),base=n.optJSONObject(ally?"baseAllies":"baseFoes");
        if(units==null)return;
        boolean acting=n.optString("event").equals("hit")&&ally==n.optString("side").equals("ally");
        float wave=(float)Math.sin(Math.PI*phase),sign=ally?1:-1;
        String cue=n.optString("cue");
        JSONObject visual=n.optJSONObject("visual");
        JSONArray targets=visual!=null&&ally==n.optString("side").equals("ally")?visual.optJSONArray("recipients"):null;
        JSONObject before=n.optJSONObject(ally?"beforeAllies":"beforeFoes");
        boolean hit=n.optString("event").equals("hit")&&ally!=n.optString("side").equals("ally");
        float impact=(float)n.optDouble("impact",.5);
        boolean landed=phase>=impact;
        int slot=0;
        JSONObject timing=n.optJSONObject("troopBeats");
        float loose=beat(timing,"loose",.28f),draw=beat(timing,"bowDraw",.1f),brace=beat(timing,"brace",.16f);
        float recover=beat(timing,"recover",.62f),home=beat(timing,"home",.96f);
        for(String key:TYPES){
            int count=units.optInt(key),start=base==null?count:Math.max(count,base.optInt(key));
            int old=hit&&before!=null?before.optInt(key,count):count;
            int slots=Math.min(4,start),pieces=start==0?0:(int)Math.ceil(slots*(double)count/start);
            int prior=start==0?0:(int)Math.ceil(slots*(double)old/start);
            boolean hurt=hit&&n.optBoolean("critical")&&n.optInt("loss")>0&&old>count;
            int visible=(!landed||hurt)?Math.max(prior,pieces):pieces;
            boolean horse=key.equals("horse"),bow=key.equals("bow"),eng=key.equals("engineer");
            String art=horse?(ally?"allied-horse":"chengdu-horse"):bow?(ally?"chengdu-bow":"foe-bow"):(ally?"chengdu-spear":"chengdu-foe-spear");
            boolean lit=false;
            if(targets!=null)for(int j=0;j<targets.length();j++)if(key.equals(targets.optString(j)))lit=true;
            for(int i=0;i<visible;i++){
                int rank=slot+i,row=rank/5;float x=.07f+(rank%5)*.052f+row*.01f;
                float rush=acting&&motion?(horse?.17f:bow?.012f:.055f)*wave:0;
                if(horse&&cue.equals("brace"))rush*=.45f;
                if(horse&&cue.equals("rally"))rush=-wave*.045f;
                x=w*(ally?x:1-x-.11f)+sign*w*rush;
                float y=h*(.34f+row*.06f+(horse&&acting&&motion?(i%2==0?1:-1)*.045f*wave:0));
                boolean running=horse&&acting&&motion;
                boolean returning=running&&!cue.equals("rally")&&phase>=recover&&phase<home;
                float cycle=(phase*2+rank*.13f)%1;
                int pose=0;
                if(acting&&motion){
                    if(horse)pose=(int)(cycle*4);
                    else if(phase<home)pose=phase>=recover?3:phase>=(bow?loose:impact)?2:phase>=(bow?draw:brace)?1:0;
                }
                String sheet="effects/"+(ally?"ally":"enemy")+"-"+key+"-poses.webp";
                if(lit){
                    float cx=x+w*.06f,cy=y+h*.21f;
                    p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(1.3f);p.setColor(visual.optBoolean("guard")?JADE:GOLD);
                    c.drawOval(cx-w*.027f,cy-2,cx+w*.027f,cy+2,p);p.setStyle(Paint.Style.FILL);
                }
                float feet=y+h*.21f,size=h*(horse?.185f:.155f);
                float recoil=hurt&&landed&&motion?(float)Math.sin(Math.PI*Math.min(1,(phase-impact)/.25f)):0;
                float cx=x+w*.06f-sign*recoil*size*.13f;
                if(acting&&motion&&findTarget(n,ally,rankX(rank,ally,w),rankFeet(rank,h),w,h)){
                    if(Float.isNaN(contact.x))contact.set(target.x,target.y);
                    if(bow&&arrowCount<arrows.length){
                        float[] a=arrows[arrowCount++];a[0]=cx+sign*size*.32f;a[1]=feet-size*.65f;a[2]=target.x;a[3]=target.y;
                    }
                    if((horse||key.equals("spear"))&&!cue.equals("rally")){
                        float travel=horse?ramp(phase,0,impact):.68f*ramp(phase,.02f,.32f)+.32f*ramp(phase,.38f,impact);
                        travel*=1-ramp(phase,recover,home);
                        float origin=rankX(rank,ally,w),ground=rankFeet(rank,h);
                        cx=origin+(target.x-sign*size*(horse?.58f:.73f)-origin)*travel;
                        feet=ground+(target.y+size*(horse?.77f:.73f)-ground)*travel;
                    }
                }
                int fallFrame=motion?Math.min(3,(int)(Math.max(0,phase-impact)/.105f)):3;
                String reaction="effects/"+(ally?"ally":"enemy")+"-"+key+"-fall.webp";
                if(hurt&&landed&&i>=pieces){
                    if(!atlas.pose(c,reaction,fallFrame,cx,feet,size,!ally)){
                        c.save();c.rotate((ally?-1:1)*65,cx,feet);atlas.pose(c,sheet,0,cx,feet,size,!ally);c.restore();
                    }
                    continue;
                }
                if(hurt&&landed&&i==pieces-1&&pieces==prior)
                    atlas.pose(c,reaction,fallFrame,cx-sign*size*.24f,feet+size*.12f,size*.88f,!ally);
                if(running&&atlas.pose(c,"effects/"+(ally?"ally":"enemy")+"-horse-gallop.webp",(int)(cycle*8),8,cx,feet,size,!ally^returning))continue;
                if(!atlas.pose(c,sheet,pose,cx,feet,size,!ally))
                    atlas.image(c,eng?"units/engineer":"effects/"+art+".webp",cx-w*.065f,feet-size,w*(eng?.075f:.13f),size,true);
            }
            slot+=slots;
        }
    }
    private void party(Canvas c,JSONObject n,boolean ally,float w,float h,float pulse,float phase){
        JSONObject parties=n.optJSONObject("parties");if(parties==null)return;
        JSONArray team=parties.optJSONArray(ally?"ally":"enemy");if(team==null)return;
        JSONObject actor=n.optJSONObject("actor");
        JSONObject visual=n.optJSONObject("visual");
        boolean onTurn=actor!=null&&(visual==null||!visual.optBoolean("formation"))&&ally==n.optString("side").equals("ally"),found=false;
        for(int j=0;j<team.length();j++)if(onTurn&&team.optJSONObject(j).optString("name").equals(actor.optString("name")))found=true;
        for(int seat=team.length()-1;seat>=0;seat--){
            JSONObject hro=onTurn&&!found&&seat==0?actor:team.optJSONObject(seat);
            String name=hro.optString("name"),asset=hro.optString("asset"),figure=hro.optString("figure");
            boolean cast=onTurn&&name.equals(actor.optString("name"));
            String action=hro.optString("castFigure");
            if(cast&&phase>=n.optDouble("release",1.0/3)&&!action.isEmpty()&&atlas.hasArt("effects/"+action))figure=action;
            float x=(seat==0?.22f:seat==1?.09f:.32f),y=h*(seat==0?.81f:seat==1?.62f:.55f);
            x=w*(ally?x:1-x)+(cast?(ally?1:-1)*w*.07f*pulse:0);
            float size=Math.min(w*(seat==0?.17f:.115f),h*(seat==0?.26f:.18f));
            if(cast)castOrigin.set(x,y-size*.65f);
            p.setColor(0x6651442d);c.drawOval(x-size*.45f,y-4,x+size*.45f,y+2,p);
            if(!figure.isEmpty()&&atlas.hasArt("effects/"+figure)){
                c.save();if(!ally)c.scale(-1,1,x,y);
                if(cast)c.rotate(7*pulse,x,y);
                atlas.image(c,"effects/"+figure,x-size*.6f,y-size*1.25f,size*1.2f,size*1.25f,true);c.restore();
            }
            else{
                int tint=ally?0xff386451:0xff864b3c;
                Path badge=new Path();badge.moveTo(x-size*.5f,y-size);badge.lineTo(x+size*.5f,y-size);badge.lineTo(x+size*.5f,y-size*.23f);badge.lineTo(x,y);badge.lineTo(x-size*.5f,y-size*.23f);badge.close();
                p.setColor(tint);c.drawPath(badge,p);c.save();c.clipPath(badge);
                if(!asset.isEmpty()&&atlas.hasArt("portrait/"+asset))atlas.image(c,"portrait/"+asset,x-size*.5f,y-size,size,size,false);
                else text(c,name.substring(0,Math.min(1,name.length())),x,y-size*.4f,size*.36f,IVORY,Paint.Align.CENTER,true);
                c.restore();p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(cast?3:1.4f);p.setColor(cast?GOLD:0xffbb9e6e);c.drawPath(badge,p);p.setStyle(Paint.Style.FILL);
            }
            text(c,name,x,y+10,seat==0||cast?12:10,IVORY,Paint.Align.CENTER,true);
        }
    }
    private void signal(Canvas c,String cue,float w,float h,float phase){
        if(cue.isEmpty())return;
        if(cue.equals("brace")||cue.equals("rally")||cue.equals("charge")){
            boolean brace=cue.equals("brace");
            for(int i=0;i<4;i++){float x=w*((brace?.37f:.63f)+i*.018f);line(c,x,h*.71f+i*2,x+w*.075f,h*(brace?.59f:.67f)+i*2,GOLD,2);}
            return;
        }
        float travel=cue.equals("beacon")?0:cue.equals("volley")?.12f:cue.equals("cable")?.21f:.32f;
        float x=w*(.74f-travel*phase),y=h*(cue.equals("cable")?.68f+.06f*phase:.68f),size=Math.min(w*.16f,h*.2f);
        line(c,x-size*.36f,y+size*.16f,x+size*.45f,y+size*.09f,0x83c6dcd4,1.5f);
        c.save();c.rotate(cue.equals("cable")?phase*16:0,x,y);
        if(atlas.hasArt("effects/fire-skiff.webp"))atlas.image(c,"effects/fire-skiff.webp",x-size*.78f,y-size*.4f,size*1.55f,size*.77f,true);
        else {Path boat=new Path();boat.moveTo(x-size*.6f,y-size*.13f);boat.lineTo(x+size*.6f,y-size*.13f);boat.lineTo(x+size*.34f,y+size*.12f);boat.lineTo(x-size*.36f,y+size*.13f);boat.close();p.setColor(0xff71432b);c.drawPath(boat,p);}
        for(int i=-1;i<=1;i++){float fx=x+i*size*.18f,flame=size*(cue.equals("volley")&&phase>.72f?.15f:.49f);Path fire=new Path();fire.moveTo(fx-size*.11f,y-2);fire.quadTo(fx-size*.08f,y-flame*.5f,fx+2,y-flame);fire.quadTo(fx+size*.18f,y-flame*.3f,fx+size*.09f,y-2);p.setColor(0xffef7636);c.drawPath(fire,p);line(c,fx,y-1,fx+1,y-flame*.5f,GOLD,2);}
        c.restore();
        if(cue.equals("volley"))for(int i=0;i<3;i++)line(c,x-size*.68f,y-13-i*4,x-size*.36f,y-10-i*4,IVORY,2);
        if(cue.equals("cable"))line(c,w*.35f,h*.74f,x-size*.85f,y+6,IVORY,2);
    }
    private void side(Canvas c,JSONObject n,boolean ally,float x,float w,boolean before){
        String name=n.optString(ally?"left":"right"),form=n.optString(ally?"leftForm":"rightForm");
        int remaining=n.optInt(before?(ally?"beforeAlly":"beforeEnemy"):(ally?"ally":"enemy")),initial=n.optInt(ally?"allyMax":"enemyMax");int tint=ally?JADE:RED;
        p.setColor(0xdb172329);c.drawRoundRect(x,32,x+w,89,5,5,p);
        p.setColor(tint);c.drawRect(ally?x:x+w-2,36,ally?x+2:x+w,83,p);
        String id=ally?n.optString("commander"):n.optString("enemyCommander");
        if(id.isEmpty())id="garrison";
        float edge=ally?x+5:x+w-40;
        atlas.image(c,"portrait/"+id,edge,38,35,39,false);
        float tx=ally?x+45:x+w-45;Paint.Align align=ally?Paint.Align.LEFT:Paint.Align.RIGHT;
        text(c,name,tx,50,name.length()>7?12:14,IVORY,align,true);
        text(c,form+"  "+remaining+"/"+initial,tx,69,11,tint,align,false);
        float left=x+7,right=x+w-7,fill=(right-left)*remaining/Math.max(1,initial);
        p.setColor(0xff536060);c.drawRoundRect(left,80,right,84,2,2,p);p.setColor(tint);
        c.drawRoundRect(ally?left:right-fill,80,ally?left+fill:right,84,2,2,p);
    }
    private void strike(Canvas c,float x,float y,int direction,float t,boolean crit){
        c.save();c.translate(x,y);c.scale(direction,1);
        p.setColor(crit?0xffffcd70:0xfff4e8bb);
        Path trail=new Path();trail.moveTo(-50,20);trail.quadTo(-9,14,22,-25);trail.quadTo(7,6,-50,20);c.drawPath(trail,p);
        p.setStrokeWidth(crit?2.4f:1.4f);
        for(int i=0;i<(crit?10:5);i++){double a=i*2.4;float dx=(float)Math.cos(a),dy=(float)Math.sin(a),r=7+10*t;
            c.drawLine(dx*r,dy*r,dx*(r+6+i%4),dy*(r+6+i%4),p);}
        c.restore();
    }
    private void redCharge(Canvas c,JSONObject scene,float w,float h,float phase,boolean motion){
        final boolean held=scene.optBoolean("held");
        final float t=motion?phase:(phase<.5f?.37f:.67f),top=86,height=Math.max(60,h-top-44);
        float field=Math.min(w,height*1.7f),left=(w-field)/2;
        JSONArray cast=scene.optJSONArray("cast");boolean fell=false;
        // The alternating ranks leave the point of contact visible at phone width.
        for(int rank=0;rank<3;rank++)for(int i=0;i<cast.length();i++){
            JSONObject u=cast.optJSONObject(i);if(u.optInt("row")!=rank)continue;
            boolean rider=u.optString("role").equals("rider"),turn=rider&&held&&t>=.70f,stopped=held&&t>=.5f&&t<.67f;
            JSONArray keys=u.optJSONArray("keys");int j=0;
            while(j+1<keys.length()&&t>=keys.optJSONArray(j+1).optDouble(0))j++;
            JSONArray a=keys.optJSONArray(j),b=keys.optJSONArray(Math.min(j+1,keys.length()-1));
            float blend=ramp(t,(float)a.optDouble(0),(float)Math.max(a.optDouble(0)+.001,b.optDouble(0)));
            float x=left+field*(float)(a.optDouble(1)+(b.optDouble(1)-a.optDouble(1))*blend);
            float y=top+height*(float)(a.optDouble(2)+(b.optDouble(2)-a.optDouble(2))*blend);
            float size=height*(float)u.optDouble("height");String type=u.optString("type"),prefix="effects/"+(rider?"enemy-":"ally-")+type;
            p.setColor(0x5538291c);c.drawOval(x-size*.31f,y-size*.045f,x+size*.31f,y+size*.045f,p);
            c.save();if(rider&&stopped&&motion)c.rotate((float)(7*Math.sin(Math.PI*(t-.5)/.17)),x,y);
            int stride=!motion||stopped?3:(int)(((t*3.6+rank*.17)%1)*8);
            if(!rider||!atlas.pose(c,prefix+"-gallop.webp",stride,8,x,y,size,!turn))
                atlas.pose(c,prefix+"-poses.webp",rider?stride/2:a.optInt(3),x,y,size,rider&&!turn);
            c.restore();
            if(!rider&&!fell&&phase>=.5f&&type.equals(scene.optString("fallen"))){
                fell=true;atlas.pose(c,prefix+"-fall.webp",motion?Math.min(3,(int)((phase-.5f)/.105f)):3,x-size*.24f,y+size*.12f,size,false);
            }
        }
        String label=phase<.5f?"赤缨骑 · 回马冲锋":(held?"架矛截停":"骑队破阵")+"　−"+scene.optInt("loss");
        p.setColor(0xde28251d);c.drawRoundRect(w/2-67,top+7,w/2+67,top+30,4,4,p);
        text(c,label,w/2,top+24,13,phase<.5f?GOLD:held?JADE:RED,Paint.Align.CENTER,true);
    }
    private void fireSkiff(Canvas c,JSONObject scene,float w,float h,float phase,boolean motion){
        float top=87,height=h-top-44,scale=Math.min(w/360,height/210);
        float t=motion?phase:(phase<.5f?.24f:.70f);
        c.save();c.translate((w-360*scale)/2,top+(height-210*scale)*.55f);c.scale(scale,scale);
        JSONArray tracks=scene.optJSONArray("tracks");
        for(int i=0;i<tracks.length();i++){
            JSONObject track=tracks.optJSONObject(i);
            if(t<track.optDouble("from")||t>track.optDouble("to"))continue;
            JSONArray keys=track.optJSONArray("keys");int j=0;
            while(j+1<keys.length()&&t>=keys.optJSONArray(j+1).optDouble(0))j++;
            JSONArray a=keys.optJSONArray(j),b=keys.optJSONArray(Math.min(j+1,keys.length()-1));
            float blend=(float)Math.max(0,Math.min(1,(t-a.optDouble(0))/Math.max(.00001,b.optDouble(0)-a.optDouble(0))));
            float x=mix(a,b,1,blend),y=mix(a,b,2,blend),v=mix(a,b,3,blend),s=mix(a,b,4,blend);
            if(track.has("color")){
                float thickness=(float)track.optDouble("width");
                line(c,x,y,v,s,0xff493624,thickness+1.6f);
                line(c,x,y,v,s,Color.parseColor(track.optString("color")),thickness);continue;
            }
            String path="effects/"+track.optString("art")+".webp";
            float wide=(float)track.optDouble("w")*s,tall=(float)track.optDouble("h")*s;
            c.save();c.translate(x,y);c.rotate(v);
            if(wide==0)atlas.pose(c,path,a.optInt(5),0,0,tall,false);
            else if(atlas.hasArt(path))atlas.image(c,path,-wide/2,-tall,wide,tall,false);
            else if(track.optString("art").equals("fire-skiff")){
                p.setColor(0xff795136);c.drawOval(-wide*.4f,-tall*.4f,wide*.4f,0,p);
            }
            c.restore();
        }
        c.restore();
        String label=phase<.5f?"火船逼近渡口":scene.optString("label")+"　−"+scene.optInt("loss");
        p.setColor(0xe32b352f);c.drawRoundRect(w/2-66,top+3,w/2+66,top+26,4,4,p);
        text(c,label,w/2,top+20,13,IVORY,Paint.Align.CENTER,true);
    }
    private static float mix(JSONArray a,JSONArray b,int key,float t){
        return (float)(a.optDouble(key)+(b.optDouble(key)-a.optDouble(key))*t);
    }
    private void clouds(Canvas c,float w,float h,float time,float offset,float scale,float speed,float altitude){
        float x=((offset+time*speed+scale)%(1+scale)-scale)*w;
        atlas.image(c,"effects/battle-cloud.webp",x,h*altitude,w*scale,w*scale*.19f,true);
    }
    void draw(Canvas c,JSONObject n,float w,float h,float phase,boolean motion){
        atlas.cover(c,n.optString("art"),w,h);
        float time=motion?n.optInt("step")+phase:0;
        clouds(c,w,h,time,.09f,.45f,.008f,.009f);
        clouds(c,w,h,time,.71f,.32f,.014f,.038f);
        atlas.fade(c,w,h,0,0xba101b20,0x00111b20,0x00213227,0xdd131d22);
        boolean left=n.optString("side").equals("ally"),hit=n.optString("event").equals("hit"),skill=n.optString("event").equals("skill");
        boolean critical=n.optBoolean("critical");float pulse=(float)Math.sin(Math.PI*phase);
        arrowCount=0;contact.set(Float.NaN,Float.NaN);
        JSONObject charge=n.optJSONObject("redCharge"),fire=n.optJSONObject("fireScene");
        if(fire!=null)fireSkiff(c,fire,w,h,phase,motion);
        else if(charge!=null)redCharge(c,charge,w,h,phase,motion);
        else{
        unitLine(c,n,true,w,h,phase,motion);unitLine(c,n,false,w,h,phase,motion);
        if(arrowCount>0)volley(c,phase,beat(n.optJSONObject("troopBeats"),"loose",.28f),(float)n.optDouble("impact",.5),h);
        castOrigin.set(w*(left?.22f:.78f),h*.56f);
        party(c,n,true,w,h,pulse,phase);party(c,n,false,w,h,pulse,phase);
        }
        JSONObject visual=n.optJSONObject("visual");
        if(visual!=null){
            String key=visual.optString("signature");
            float t=!motion||phase>=1?.56f:phase;
            float progress=Math.max(0,Math.min(1,(t-(float)n.optDouble("release",1.0/3))/(.68f-(float)n.optDouble("release",1.0/3))));
            progress=progress*progress*(3-2*progress);
            boolean guard=visual.optBoolean("guard");
            float endX=w*(guard?(left?.33f:.67f):(left?.58f:.42f));
            float x=castOrigin.x+(endX-castOrigin.x)*progress;
            float endY=h*(guard?.64f:.56f),y=castOrigin.y+(endY-castOrigin.y)*progress;
            if(!key.isEmpty()&&atlas.hasArt("effects/spell-"+key+".webp"))
                atlas.skillSheet(c,key,(t<n.optDouble("release")?(int)(2*t/n.optDouble("release")):Math.min(7,3+(int)(5*(t-n.optDouble("release"))/(1-n.optDouble("release"))))),x,y,Math.min(w*.48f,h*.84f)*(visual.optBoolean("follow")?.66f:1),!left);
            else{
                p.setColor(guard?JADE:GOLD);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2);
                float span=w*.035f*(1+progress);c.drawArc(x-span,y-span,x+span,y+span,guard?0:210,guard?325:105,false,p);p.setStyle(Paint.Style.FILL);
            }
        }
        if(charge==null&&fire==null)signal(c,n.optString("cue"),w,h,phase);
        boolean beforeHit=hit&&phase<n.optDouble("impact",.5);
        if(hit&&!beforeHit&&charge==null&&fire==null){
            float x=Float.isNaN(contact.x)?w*(left?.67f:.33f):contact.x,y=Float.isNaN(contact.y)?h*.57f:contact.y;
            strike(c,x,y,left?1:-1,phase,critical);
            p.setShadowLayer(3,0,1,0xff302017);text(c,"−"+n.optInt("loss"),x,y-20-pulse*8,critical?29:22,critical?GOLD:IVORY,Paint.Align.CENTER,true);p.clearShadowLayer();
        }
        text(c,n.optString("title"),12,21,17,IVORY,Paint.Align.LEFT,true);
        text(c,"第 "+n.optInt("round")+" 回合",w-12,21,12,GOLD,Paint.Align.RIGHT,false);
        float panel=(w-28)/2;side(c,n,true,10,panel,beforeHit);side(c,n,false,w-panel-10,panel,beforeHit);
        String event=skill?(n.optString("caster").isEmpty()?"战法":n.optString("caster")):hit?(left?"我军出手":"敌军出手"):"两军";
        int accent=critical?0xffffbd72:skill?GOLD:IVORY;
        float indent=12;
        if(skill||critical){
            float width=Math.min(w-10,Math.max(160,n.optString("effect").length()*21+57));
            Path ribbon=new Path();ribbon.moveTo(4,h-49);ribbon.lineTo(width,h-49);ribbon.lineTo(width-15,h-5);ribbon.lineTo(4,h-5);ribbon.close();
            p.setColor(critical?0xe879342a:0xe9283b40);c.drawPath(ribbon,p);
            p.setColor(accent);c.drawRect(4,h-49,7,h-5,p);
            if(skill&&!n.optString("casterAsset").isEmpty()){
                atlas.image(c,"portrait/"+n.optString("casterAsset"),11,h-46,37,38,false);indent=53;
            }
        }
        text(c,event,indent,h-32,11,GOLD,Paint.Align.LEFT,false);
        text(c,beforeHit?"发起进攻":n.optString("effect"),indent,h-11,critical||skill?21:18,accent,Paint.Align.LEFT,true);

    }
}

