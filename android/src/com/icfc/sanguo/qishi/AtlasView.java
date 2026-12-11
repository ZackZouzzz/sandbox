package com.icfc.sanguo.qishi;

import android.content.Context;
import android.graphics.*;
import android.view.*;
import org.json.*;

/** A native canvas for the city, regional map and event-driven replay. */
final class AtlasView extends View {
    interface Host { Bitmap bitmap(String path); void choose(String op, JSONArray args); void battleSound(JSONObject event); }
    private final Host host;
    private final BattlefieldPainter battlefield=new BattlefieldPainter(this);
    private final java.util.LinkedHashMap<String,RectF> nameplates=new java.util.LinkedHashMap<>();
    private JSONObject data;
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
    private final RectF dest=new RectF();
    private final ScaleGestureDetector pinch;
    private float zoom=1,dx,dy,lastX,lastY,startX,startY;
    private boolean moved;
    private static JSONObject grid;
    private long eventStart=android.os.SystemClock.uptimeMillis(),marchUpdated=eventStart;
    private final Path marchLine=new Path(),flag=new Path();
    private float heldPhase=1;
    private boolean sounded;
    private final Rect poseSource=new Rect();
    private String tile="";
    private float tileX,tileY;
    private void inspect(float x,float y){
        JSONArray bounds=data.optJSONArray("bounds");if(bounds==null)return;
        try{
            if(grid==null)try(java.io.BufferedReader r=new java.io.BufferedReader(new java.io.InputStreamReader(
                    getContext().getAssets().open("regions/world-tiles.json"),java.nio.charset.StandardCharsets.UTF_8))){
                grid=new JSONObject(r.readLine());
            }
            double fx=(x-dx)/(getWidth()*zoom),fy=(y-dy)/(getHeight()*zoom);
            double px=(bounds.getDouble(0)+fx*(bounds.getDouble(2)-bounds.getDouble(0))-101)*80;
            double py=(38-bounds.getDouble(3)+fy*(bounds.getDouble(3)-bounds.getDouble(1)))*80;
            double w=grid.getDouble("tileWidth"),h=grid.getDouble("tileHeight");
            int nearest=(int)Math.round(px/(w*.75));
            for(int col=Math.max(0,nearest-1);col<=nearest+1;col++){
                double off=(col%2)*.5-.5;int row=(int)Math.round(py/h-off);
                String codes=grid.getJSONArray("rows").optString(row,"");if(col>=codes.length())continue;
                double cx=col*w*.75,cy=(row+off)*h,ey=Math.abs(py-cy)/h;
                if(ey>.50001||Math.abs(px-cx)/w+ey*.5>.50001)continue;
                tile=grid.getJSONArray("names").getString(codes.charAt(col)-'0')+"　"+(col+1)+" · "+(row+1);
                tileX=(float)((cx/80+101-bounds.getDouble(0))/(bounds.getDouble(2)-bounds.getDouble(0)));
                tileY=(float)((bounds.getDouble(3)-38+cy/80)/(bounds.getDouble(3)-bounds.getDouble(1)));
                announceForAccessibility(tile);invalidate();return;
            }
        }catch(Exception ignored){tile="";}
    }
    private final float density;
    AtlasView(Context context,JSONObject node,Host host){
        super(context);this.host=host;data=node;density=getResources().getDisplayMetrics().density;
        android.graphics.drawable.GradientDrawable frame=new android.graphics.drawable.GradientDrawable();
        frame.setColor(0xff273732);frame.setCornerRadius(8*density);setBackground(frame);setClipToOutline(true);
        setContentDescription(node.optString("kind").equals("battle")?"战斗演出":"沙盘地图，可在下方列表选择目标");
        pinch=new ScaleGestureDetector(context,new ScaleGestureDetector.SimpleOnScaleGestureListener(){
            @Override public boolean onScale(ScaleGestureDetector d){
                float next=Math.max(1,Math.min(4,zoom*d.getScaleFactor())),k=next/zoom;
                dx=d.getFocusX()-(d.getFocusX()-dx)*k;dy=d.getFocusY()-(d.getFocusY()-dy)*k;
                zoom=next;clamp();moved=true;invalidate();return true;
            }
        });
    }
    @Override protected void onSizeChanged(int w,int h,int oldw,int oldh){
        super.onSizeChanged(w,h,oldw,oldh);
        if(!data.optString("kind").equals("map")||data.optString("select").equals("atlasRegion")||w==0||h==0)return;
        if(oldw>0&&oldh>0){dx*=w/(float)oldw;dy*=h/(float)oldh;clamp();return;}
        JSONArray pins=data.optJSONArray("pins");if(pins==null||pins.length()==0)return;
        double left=1,right=0,top=1,bottom=0;
        for(int i=0;i<pins.length();i++){
            JSONObject pin=pins.optJSONObject(i);double x=pin.optDouble("px"),y=pin.optDouble("py");
            left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
        }
        JSONArray origin=data.optJSONArray("origin");if(origin!=null){
            left=Math.min(left,origin.optDouble(0));right=Math.max(right,origin.optDouble(0));
            top=Math.min(top,origin.optDouble(1));bottom=Math.max(bottom,origin.optDouble(1));
        }
        zoom=(float)Math.max(1,Math.min(2.1,Math.min(.75/Math.max(.1,right-left),.53/Math.max(.1,bottom-top))));
        dx=(float)(.5-(left+right)*.5*zoom)*w;dy=(float)(.49-(top+bottom)*.5*zoom)*h;clamp();
    }
    void zoomMap(int direction){
        float next=direction==0?1:Math.max(1,Math.min(4,zoom*(direction>0?1.3f:1/1.3f)));
        float ratio=next/zoom;dx=getWidth()/2f+(dx-getWidth()/2f)*ratio;dy=getHeight()/2f+(dy-getHeight()/2f)*ratio;
        zoom=next;clamp();invalidate();
    }
    private void clamp(){dx=Math.min(0,Math.max(dx,getWidth()*(1-zoom)));dy=Math.min(0,Math.max(dy,getHeight()*(1-zoom)));}
    boolean hasArt(String path){return host.bitmap(path)!=null;}
    void image(Canvas c,String path,float x,float y,float w,float h,boolean contain){
        Bitmap b=host.bitmap(path);if(b==null)return;
        if(contain){float f=Math.min(w/b.getWidth(),h/b.getHeight());float bw=b.getWidth()*f,bh=b.getHeight()*f;x+=(w-bw)/2;y+=h-bh;w=bw;h=bh;}
        p.setColor(Color.WHITE);if(path.equals("effects/battle-cloud.webp"))p.setAlpha(150);
        dest.set(x,y,x+w,y+h);c.drawBitmap(b,null,dest,p);
    }
    boolean pose(Canvas c,String path,int frame,float x,float feet,float height,boolean mirror){
        return pose(c,path,frame,4,x,feet,height,mirror);
    }
    boolean pose(Canvas c,String path,int frame,int columns,float x,float feet,float height,boolean mirror){
        Bitmap b=host.bitmap(path);if(b==null)return false;
        int cell=b.getWidth()/columns;float width=height*cell/b.getHeight();
        poseSource.set(cell*frame,0,cell*(frame+1),b.getHeight());
        dest.set(-width/2,-height,width/2,0);p.setColor(Color.WHITE);
        c.save();c.translate(x,feet);if(mirror)c.scale(-1,1);
        c.drawBitmap(b,poseSource,dest,p);c.restore();return true;
    }
    void skillSheet(Canvas c,String key,int frame,float x,float y,float width,boolean mirror){
        Bitmap b=host.bitmap("effects/spell-"+key+".webp");if(b==null)return;
        int cw=b.getWidth()/4,ch=b.getHeight()/2,sx=(frame%4)*cw,sy=(frame/4)*ch;
        float height=width*ch/cw;
        poseSource.set(sx,sy,sx+cw,sy+ch);dest.set(-width/2,-height/2,width/2,height/2);
        p.setColor(Color.WHITE);c.save();c.translate(x,y);if(mirror)c.scale(-1,1);
        c.drawBitmap(b,poseSource,dest,p);c.restore();
    }
    void cover(Canvas c,String path,float w,float h){
        Bitmap b=host.bitmap(path);if(b==null)return;
        float scale=Math.max(w/b.getWidth(),h/b.getHeight()),bw=b.getWidth()*scale,bh=b.getHeight()*scale;
        p.setColor(Color.WHITE);dest.set((w-bw)/2,(h-bh)/2,(w+bw)/2,(h+bh)/2);c.drawBitmap(b,null,dest,p);
    }
    void fade(Canvas c,float w,float h,float top,int... colors){
        p.setColor(Color.WHITE);p.setShader(new LinearGradient(0,top,0,h,colors,null,Shader.TileMode.CLAMP));
        c.drawRect(0,top,w,h,p);p.setShader(null);
    }
    private void letters(Canvas c,String value,float x,float y,float size,int color,boolean bold){
        p.setTypeface(Typeface.create(bold?"serif":"sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));p.setTextSize(size);
        p.setColor(color);p.setTextAlign(Paint.Align.LEFT);c.drawText(value,x,y,p);
    }
    private RectF plate(String name,float x,float y,float w,float h){
        p.setTextSize(12);p.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));float width=p.measureText(name)+14;
        float left=Math.max(2,Math.min(x-width/2,w-width-2));
        float top=Math.max(36,Math.min(y+3,h-28));RectF box=new RectF(left,top,left+width,top+24);
        for(int i=0;i<12;i++){
            boolean available=true;for(RectF other:nameplates.values())if(RectF.intersects(other,box)){available=false;break;}
            if(available)break;
            float offset=(i/2+1)*26*(i%2==0?1:-1);box.offsetTo(left,Math.max(36,Math.min(top+offset,h-28)));
        }
        return box;
    }
    private float px(JSONObject p,float w){return (float)p.optDouble("px")*w*zoom+dx/density;}
    private float py(JSONObject p,float h){return (float)p.optDouble("py")*h*zoom+dy/density;}
    private void scene(Canvas c,float w,float h,boolean town){
        c.save();c.translate(dx/density,dy/density);c.scale(zoom,zoom);
        image(c,data.optString("art"),0,0,w,h,false);c.restore();
        fade(c,w,h,0,0xa6101b20,0x00101b20,0x00101b20,0x38101b20);
        JSONArray pins=data.optJSONArray("pins");if(pins==null)return;
        JSONArray origin=data.optJSONArray("origin");nameplates.clear();
        for(int i=0;i<pins.length();i++){
            JSONObject pin=pins.optJSONObject(i);float x=px(pin,w),y=py(pin,h);
            if(pin.optBoolean("active")){
                if(origin!=null){
                    float ox=(float)origin.optDouble(0)*w*zoom+dx/density,oy=(float)origin.optDouble(1)*h*zoom+dy/density;
                    p.setStrokeWidth(3.5f);p.setColor(0xa32b342a);c.drawLine(ox,oy,x,y,p);
                    p.setPathEffect(new DashPathEffect(new float[]{5,4},0));p.setStrokeWidth(1.6f);p.setColor(0xffffdf91);
                    c.drawLine(ox,oy,x,y,p);p.setPathEffect(null);c.drawCircle(ox,oy,3,p);
                }
                p.setColor(0x6ca08748);c.drawOval(x-22,y-8,x+22,y+6,p);p.setColor(0xffffdc8a);p.setStrokeWidth(1.5f);
                p.setStyle(Paint.Style.STROKE);c.drawOval(x-22,y-8,x+22,y+6,p);p.setStyle(Paint.Style.FILL);
            }
        }
        for(int i=0;i<pins.length();i++){
            JSONObject pin=pins.optJSONObject(i);float x=px(pin,w),y=py(pin,h);
            float size=town?(pin.optString("id").equals("town")?85:62):38;
            image(c,pin.optString("art"),x-size/2,y-size*.80f,size,size*.84f,true);
        }
        JSONObject freight=data.optJSONObject("freight");
        if(freight!=null)image(c,"effects/fire-skiff.webp",px(freight,w)-17,py(freight,h)-8,34,17,true);
        JSONObject march=data.optJSONObject("march");
        if(march!=null&&march.optJSONArray("points")!=null)drawMarch(c,w,h,march);
        else if(march!=null&&origin!=null){
            for(int i=0;i<pins.length();i++){
                JSONObject pin=pins.optJSONObject(i);if(!march.optString("id").equals(pin.optString("id")))continue;
                float ox=(float)origin.optDouble(0)*w*zoom+dx/density,oy=(float)origin.optDouble(1)*h*zoom+dy/density;
                float ex=px(pin,w),ey=py(pin,h),f=(float)march.optDouble("fraction",0);
                p.setStrokeWidth(3);p.setColor(0xff7c422f);c.drawLine(ox,oy,ex,ey,p);
                p.setStrokeWidth(1.5f);p.setColor(0xffffda8a);c.drawLine(ox,oy,ex,ey,p);
                float mx=ox+(ex-ox)*f,my=oy+(ey-oy)*f;
                p.setColor(0xff833f32);c.drawRoundRect(mx-15,my-20,mx+15,my,3,3,p);
                String phase=march.optString("phase");letters(c,phase.equals("fight")?"交战":phase.equals("return")?"回营":"出征",mx-12,my-6,11,0xffffe7b9,true);
            }
        }
        for(int pass=0;pass<2;pass++)for(int i=0;i<pins.length();i++){
            JSONObject pin=pins.optJSONObject(i);boolean active=pin.optBoolean("active");if(active!=(pass==0))continue;
            float x=px(pin,w),y=py(pin,h);if(x<0||x>w||y<0||y>h)continue;
            boolean held=pin.optBoolean("held");
            String title=(held?"✓ ":"")+pin.optString("title");RectF box=plate(title,x,y,w,h);
            nameplates.put(pin.optString("id"),box);
            p.setColor(active?0xfff5ce88:0xffded3ae);p.setStrokeWidth(1);c.drawLine(x,y,box.centerX(),box.centerY(),p);
            p.setColor(active?0xffe8c384:held?0xf2275145:0xee233b39);c.drawRoundRect(box,4,4,p);
            letters(c,title,box.left+7,box.bottom-6,12,active?0xff222724:0xfff4ebcd,true);
            if(pin.optBoolean("ready")){p.setColor(0xfff6d183);c.drawCircle(box.right-1,box.top+1,3,p);}
        }
        String heading=data.optString("title");letters(c,heading,11,25,21,0xffffefd1,true);
        if(!tile.isEmpty()){
            float x=tileX*w*zoom+dx/density,y=tileY*h*zoom+dy/density;p.setColor(0xfff8d994);p.setStrokeWidth(2);
            p.setStyle(Paint.Style.STROKE);c.drawCircle(x,y,8,p);p.setStyle(Paint.Style.FILL);
            p.setColor(0xe91b2a2e);p.setTextSize(12);float len=p.measureText(tile)+21;c.drawRoundRect(6,h-26,6+len,h-5,4,4,p);
            letters(c,tile,14,h-11,12,0xffffeaca,true);
        }
        String tag=data.optString("subtitle");
        p.setTypeface(Typeface.DEFAULT);p.setTextSize(12);float sw=p.measureText(tag)+14;
        p.setColor(0xdc223034);c.drawRoundRect(w-sw-8,7,w-8,30,4,4,p);letters(c,tag,w-sw-1,23,12,0xfff2d49a,false);
    }
    private float routeX(JSONArray point,float w){return (float)point.optDouble(0)*w*zoom+dx/density;}
    private float routeY(JSONArray point,float h){return (float)point.optDouble(1)*h*zoom+dy/density;}
    private void drawMarch(Canvas c,float w,float h,JSONObject march){
        JSONArray points=march.optJSONArray("points");if(points.length()<2)return;
        marchLine.rewind();
        for(int i=0;i<points.length();i++){
            JSONArray point=points.optJSONArray(i);float x=routeX(point,w),y=routeY(point,h);
            if(i==0)marchLine.moveTo(x,y);else marchLine.lineTo(x,y);
        }
        String phase=march.optString("phase");
        boolean animate=android.animation.ValueAnimator.areAnimatorsEnabled()&&(phase.equals("march")||phase.equals("return"));
        long elapsed=android.os.SystemClock.uptimeMillis()-marchUpdated;
        float fraction=(float)march.optDouble("fraction");
        int duration=march.optInt("duration");
        if(animate&&duration>0)fraction=Math.max(0,Math.min(1,fraction+(phase.equals("return")?-1:1)*elapsed/(float)duration));
        p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(4.5f);p.setColor(0xd41f2c24);c.drawPath(marchLine,p);
        p.setStrokeWidth(1.8f);p.setColor(0xffffdc89);
        p.setPathEffect(new DashPathEffect(new float[]{5,5},animate?-(android.os.SystemClock.uptimeMillis()%1000)/100f:0));
        c.drawPath(marchLine,p);p.setPathEffect(null);p.setStyle(Paint.Style.FILL);
        float route=fraction*(points.length()-1);
        int index=Math.min((int)route,points.length()-2);
        JSONArray from=points.optJSONArray(index),to=points.optJSONArray(index+1);
        float x0=routeX(from,w),y0=routeY(from,h),x=x0+(routeX(to,w)-x0)*(route-index),y=y0+(routeY(to,h)-y0)*(route-index);
        if(march.optBoolean("cart")&&hasArt("effects/shudao-convoy.webp")){
            image(c,"effects/shudao-convoy.webp",x-20,y-25,40,24,true);
        }else{
            p.setColor(0xffffe1a0);p.setStrokeWidth(2);c.drawLine(x,y,x,y-21,p);
            flag.rewind();flag.moveTo(x,y-21);flag.lineTo(x+19,y-19);flag.lineTo(x+13,y-14);flag.lineTo(x+19,y-10);flag.lineTo(x,y-11);flag.close();
            p.setColor(0xff9d4a36);c.drawPath(flag,p);
            p.setColor(0xffffd78a);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.7f);c.drawPath(flag,p);p.setStyle(Paint.Style.FILL);
        }
        if(animate&&fraction>0&&fraction<1)postInvalidateOnAnimation();
    }
    @Override protected void onDraw(Canvas c){
        super.onDraw(c);float w=getWidth()/density,h=getHeight()/density;c.save();c.scale(density,density);
        if(data.optString("kind").equals("battle")){
            boolean motion=android.animation.ValueAnimator.areAnimatorsEnabled();
            float phase=motion?currentPhase():1;
            battlefield.draw(c,data,w,h,phase,motion);
            double beat=data.optDouble(data.optString("event").equals("skill")?"release":"impact",.5);
            if(data.optBoolean("playing")&&!sounded&&phase>=beat){
                sounded=true;if(!data.optString("sound").isEmpty())host.battleSound(data);
            }
            if(motion&&data.optBoolean("playing")&&phase<1)postInvalidateOnAnimation();
        }else scene(c,w,h,data.optString("kind").equals("town"));
        c.restore();
    }
    @Override public boolean performClick(){super.performClick();return true;}
    @Override public boolean onTouchEvent(MotionEvent e){
        if(data.optString("kind").equals("battle"))return false;
        pinch.onTouchEvent(e);float x=e.getX(),y=e.getY();
        switch(e.getActionMasked()){
          case MotionEvent.ACTION_DOWN:lastX=startX=x;lastY=startY=y;moved=false;break;
          case MotionEvent.ACTION_POINTER_DOWN:moved=true;getParent().requestDisallowInterceptTouchEvent(true);break;
          case MotionEvent.ACTION_MOVE:
            if(Math.hypot(x-startX,y-startY)>7*density)moved=true;
            if(zoom>1&&!pinch.isInProgress()){getParent().requestDisallowInterceptTouchEvent(true);dx+=x-lastX;dy+=y-lastY;clamp();invalidate();}
            lastX=x;lastY=y;break;
          case MotionEvent.ACTION_POINTER_UP:
            int keep=e.getActionIndex()==0?1:0;lastX=e.getX(keep);lastY=e.getY(keep);break;
          case MotionEvent.ACTION_UP:
            getParent().requestDisallowInterceptTouchEvent(false);if(!moved){performClick();JSONArray pins=data.optJSONArray("pins");double best=32*density;String id=null;
                for(int i=0;pins!=null&&i<pins.length();i++){JSONObject pin=pins.optJSONObject(i);
                    double distance=Math.hypot(x-(pin.optDouble("px")*getWidth()*zoom+dx),y+5*density-(pin.optDouble("py")*getHeight()*zoom+dy));
                    if(distance<best){best=distance;id=pin.optString("id");}}
                for(java.util.Map.Entry<String,RectF> plate:nameplates.entrySet()){
                    if(plate.getValue().contains(x/density,y/density)){id=plate.getKey();break;}
                }
                if(id!=null){tile="";host.choose(data.optString("kind").equals("town")?"facility":data.optString("select","target"),new JSONArray().put(id));}else inspect(x,y);
            }break;
          case MotionEvent.ACTION_CANCEL:getParent().requestDisallowInterceptTouchEvent(false);break;
        }
        return true;
    }
    boolean sameScene(JSONObject v){return data.optString("kind").equals(v.optString("kind"))&&data.optString("art").equals(v.optString("art"));}
    private float currentPhase(){
        if(!data.optBoolean("playing"))return heldPhase;
        return Math.min(1,(android.os.SystemClock.uptimeMillis()-eventStart)*data.optInt("rate",1)/(float)data.optInt("frameMs",950));
    }
    void update(JSONObject value){
        long now=android.os.SystemClock.uptimeMillis();
        boolean changed=!value.optString("cursor").equals(data.optString("cursor"));
        if(changed){eventStart=now;heldPhase=1;sounded=!value.optBoolean("playing");}
        else if(data.optBoolean("playing")!=value.optBoolean("playing")||data.optInt("rate")!=value.optInt("rate")){
            heldPhase=currentPhase();eventStart=now-(long)(heldPhase*value.optInt("frameMs",950)/value.optInt("rate",1));
        }
        if(!data.optString("kind").equals("battle")&&value.optJSONObject("march")!=null)marchUpdated=now;
        data=value;invalidate();
    }
}

