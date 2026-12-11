package com.icfc.sanguo.qishi;

import android.app.Activity;
import android.os.*;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.util.LruCache;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import org.json.*;

public final class GameActivity extends Activity implements AtlasView.Host {
    private static final int BG=OfficerHall.INK,CARD=OfficerHall.PANEL,CREAM=OfficerHall.PAPER,GOLD=OfficerHall.GOLD,MUTED=OfficerHall.MUTE;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final HandlerThread thread=new HandlerThread("三国游戏规则");
    private Handler worker;
    private Rules rules;
    private TrialClient network;
    private SharedPreferences prefs;
    private LinearLayout column,items,nav;
    private OfficerHall hall;
    private UltimateCinema cinema;
    private TextView header,mode,log,sound;
    private JSONObject currentIdentity,currentBrief;
    private String roleTotals="";
    private boolean reconnectAvailable;
    final RoleCardFiles roleCards=new RoleCardFiles(this);
    String roleId(){return currentIdentity==null?"":currentIdentity.optString("id");}
    private final TextView[] balances=new TextView[4];
    private final String[] walletKeys={"food","wood","stone","troops"};
    private ScrollView scroll;
    private int rosterScroll,tickDelay=850;
    private String viewKey="",page="",scene="",lastSound="",lastModel="";
    private boolean foreground,working,online,audible;
    private long lastSync;
    private MediaPlayer music;
    private final android.media.SoundPool effects=new android.media.SoundPool.Builder().setMaxStreams(3)
        .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_GAME)
        .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
    private final java.util.HashMap<String,Integer> samples=new java.util.HashMap<>();
    private final ArrayList<String> signatures=new ArrayList<>();
    private final LruCache<String,Bitmap> pictures=new LruCache<String,Bitmap>(20*1024*1024){
        @Override protected int sizeOf(String k,Bitmap v){return v.getByteCount();}
    };
    private final Runnable timer=new Runnable(){public void run(){
        if(!foreground)return;
        if(!working&&rules!=null&&!cinema.isOpen()){
            if(online&&SystemClock.elapsedRealtime()-lastSync>6000){
                lastSync=SystemClock.elapsedRealtime();choose(page.equals("wild")?"wildView":"sync",new JSONArray());
            }else choose("tick",new JSONArray());
        }
        ui.postDelayed(this,tickDelay);
    }};

    @Override public void onCreate(Bundle bundle){
        super.onCreate(bundle);prefs=getSharedPreferences("campaign",MODE_PRIVATE);audible=prefs.getBoolean("sound",false);
        try{for(String file:getAssets().list("audio")){
            if(!file.matches("(cast-.*|skill-.*|critical|strike)\\.mp3"))continue;
            try(AssetFileDescriptor fd=getAssets().openFd("audio/"+file)){
                samples.put(file.substring(0,file.length()-4),effects.load(fd,1));
            }
        }}catch(IOException ignored){}
        network=new TrialClient(prefs);thread.start();worker=new Handler(thread.getLooper());
        hall=new OfficerHall(this);cinema=new UltimateCinema(this,prefs,hall);
        getWindow().setStatusBarColor(BG);getWindow().setNavigationBarColor(BG);
        column=vertical();column.setBackgroundColor(BG);setContentView(column);
        if(Build.VERSION.SDK_INT>=35)column.setOnApplyWindowInsetsListener((v,in)->{
            android.graphics.Insets s=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
        });
        LinearLayout top=row();top.setPadding(dp(12),dp(4),dp(10),0);column.addView(top);
        TextView seal=hall.text("勢",18,CREAM,true);seal.setGravity(Gravity.CENTER);seal.setBackground(hall.surface(OfficerHall.RED,0xffa56849,4));top.addView(seal,dp(27),dp(30));
        header=hall.text("三国 · 起势",20,CREAM,true);header.setPadding(dp(8),0,dp(7),0);top.addView(header);
        mode=hall.text("",12,MUTED,false);mode.setGravity(Gravity.CENTER);mode.setMinHeight(dp(44));mode.setFocusable(true);
        mode.setContentDescription("存档与云端角色");mode.setOnClickListener(v->openRoleMenu());top.addView(mode,weight());
        sound=smallButton(audible?"声音 开":"声音 关",()->{audible=!audible;prefs.edit().putBoolean("sound",audible).apply();sound.setText(audible?"声音 开":"声音 关");switchMusic();});
        sound.setBackground(hall.surface(BG,0,0));sound.setTextSize(13);top.addView(sound);
        LinearLayout resources=row();resources.setPadding(dp(12),dp(3),dp(10),dp(8));column.addView(resources);
        String[] walletTitles={"粮","木","石","兵"};
        for(int i=0;i<walletTitles.length;i++){
            LinearLayout cell=row();resources.addView(cell,weight());cell.addView(hall.text(walletTitles[i],13,MUTED,false));
            balances[i]=hall.text("–",16,GOLD,true);balances[i].setPadding(dp(5),0,0,0);cell.addView(balances[i]);
        }
        View divider=new View(this);divider.setBackgroundColor(OfficerHall.LINE);column.addView(divider,-1,dp(1));
        scroll=new ScrollView(this);scroll.setFillViewport(true);items=vertical();items.setPadding(dp(12),dp(5),dp(12),dp(8));scroll.addView(items);
        column.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        log=label("",12,MUTED);log.setMaxLines(2);log.setEllipsize(android.text.TextUtils.TruncateAt.END);log.setPadding(dp(12),dp(4),dp(12),dp(4));column.addView(log);
        nav=row();nav.setBackgroundColor(OfficerHall.INSET);nav.setPadding(dp(6),dp(2),dp(6),dp(3));column.addView(nav);
        String[] ids={"city","heroes","map","reports"},titles={"主城","武将","沙盘","战报"};
        for(int i=0;i<ids.length;i++){
            final String id=ids[i];TextView v=hall.text(titles[i],12,MUTED,false);v.setGravity(Gravity.CENTER);v.setMinHeight(dp(48));v.setFocusable(true);
            v.setCompoundDrawablesWithIntrinsicBounds(null,getDrawable(getResources().getIdentifier("nav_"+id,"drawable",getPackageName())),null,null);
            v.setCompoundDrawablePadding(dp(2));v.setPadding(0,dp(5),0,dp(3));v.setTag(id);hall.ripple(v,OfficerHall.INSET,0,5);
            v.setOnClickListener(w->choose("page",new JSONArray().put(id)));nav.addView(v,weight());
        }
        working=true;
        worker.post(()->{
            try(Reader shim=reader("platform.js");Reader game=reader("rules.js")){
                rules=new Rules(shim,game);
                String model=rules.call("boot",prefs.getString("save",""));
                if(prefs.getBoolean("resumeRole",false)&&!prefs.getString("session","").isEmpty()){
                    persist(new JSONObject(model));
                    try{model=rules.call("receive",network.request(new JSONObject().put("op","start")).toString());}
                    catch(Exception unavailable){
                        JSONObject local=new JSONObject(model);
                        boolean canReconnect=!(unavailable instanceof TrialClient.SessionExpired);
                        local.put("cloudPaused",canReconnect);
                        local.put("log",canReconnect?"当前显示本机进度。网络恢复后点顶部「重连」继续上次的云端角色。":"设备登录已失效，请在存档中用找回码登录。");
                        model=local.toString();
                    }
                }
                publish(model);
            }catch(Exception e){failed(e);}
        });
    }
    private java.util.function.Consumer<String> roleResult;
    void confirmRole(String op,JSONArray args,java.util.function.Consumer<String> completion){
        if(roleResult!=null)return;
        roleResult=completion;choose(op,args);
    }
    private void finishRole(String error){
        ui.post(()->{
            java.util.function.Consumer<String> callback=roleResult;roleResult=null;
            if(callback!=null&&!isDestroyed())callback.accept(error);
        });
    }
    boolean hasUnboundRole(){return online&&currentIdentity!=null&&!currentIdentity.optBoolean("bound");}
    private void openRoleMenu(){
        if(rules==null){Toast.makeText(this,"正在读取角色",Toast.LENGTH_SHORT).show();return;}
        boolean bound=online&&currentIdentity!=null&&currentIdentity.optBoolean("bound");
        String[] items=online?(bound?new String[]{"用找回码登录","更换角色找回码","退出此设备","返回本机进度"}:
            new String[]{"绑定当前云端角色","用找回码登录","返回本机进度"}):new String[]{"进入 X5 云端试玩","用找回码登录"};
        String[] ops=online?(bound?new String[]{"showRoleLogin","showRoleRotate","showRoleLogout","offline"}:
            new String[]{"showRoleBind","showRoleLogin","offline"}):new String[]{"connect","showRoleLogin"};
        String title=currentIdentity==null?"本机存档":"云端角色 "+currentIdentity.optString("id")+(bound?" · 已绑定":" · 未绑定");
        java.util.ArrayList<String> labels=new java.util.ArrayList<>(java.util.Arrays.asList(items));
        java.util.ArrayList<String> actions=new java.util.ArrayList<>(java.util.Arrays.asList(ops));
        if(reconnectAvailable&&!online){
            title="当前为本机进度 · 云端连接已暂停";
            labels.set(0,"重连上次云端角色");
            labels.add("继续本机进度");actions.add("stayLocal");
        }
        if(online&&!roleTotals.isEmpty())title+="\n"+roleTotals;
        if(online&&currentBrief!=null){
            labels.add(0,currentBrief.optString("action")+" · "+currentBrief.optString("detail"));
            actions.add(0,"resumeRolePlay");
        }
        new android.app.AlertDialog.Builder(this).setTitle(title).setItems(labels.toArray(new String[0]),
            (d,i)->choose(actions.get(i),new JSONArray())).show();
    }
    private Reader reader(String path)throws IOException{return new InputStreamReader(getAssets().open(path),StandardCharsets.UTF_8);}
    @Override public void choose(String op,JSONArray args){
        if(op.equals("stayLocal")){
            reconnectAvailable=false;prefs.edit().remove("resumeRole").apply();
            mode.setText("本机 ▾");log.setText("已继续本机进度");return;
        }
        if(op.startsWith("showRole")){
            String action="role"+op.substring(8);
            CloudRoleDialog.show(this,action);return;
        }
        if(op.startsWith("role")&&working){ui.postDelayed(()->{if(!isFinishing()&&!isDestroyed())choose(op,args);},150);return;}
        if(op.equals("previewUltimate")){cinema.preview(args);return;}
        if(op.equals("enterRallyCode")){
            EditText input=new EditText(this);input.setSingleLine(true);input.setHint("6 位约战码");input.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
            input.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(6)});
            new android.app.AlertDialog.Builder(this).setTitle("查找好友约战").setView(input).setNegativeButton("取消",null)
                .setPositiveButton("查找",(dialog,which)->{String code=input.getText().toString().trim();
                    if(code.matches("[0-9]{6}"))choose("wildLocate",new JSONArray().put(code));
                    else Toast.makeText(this,"请输入 6 位约战码",Toast.LENGTH_SHORT).show();}).show();return;
        }
        if(op.equals("copyRallyCode")){
            android.content.ClipboardManager cb=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
            cb.setPrimaryClip(android.content.ClipData.newPlainText("双军约战",args.optString(0)));return;
        }
        if(op.equals("ultimateLibrary")){cinema.library(args.optJSONArray(0),args.optString(1));return;}
        if(working||rules==null||isFinishing())return;
        working=true;
        worker.post(()->{try{
            if(op.startsWith("role")){
                JSONObject request=new JSONObject().put("op",op);
                if(args.length()>0)request.put("key",args.getString(0));
                if(args.length()>1)request.put("expectedRole",args.getString(1));
                JSONObject reply=network.request(request);
                publish(op.equals("roleLogout")?rules.call("offline",prefs.getString("save","")):rules.call("receive",reply.toString()));
                finishRole(null);return;
            }
            if(op.equals("offline"))prefs.edit().remove("resumeRole").apply();
            String value=op.equals("offline")?rules.call("offline",prefs.getString("save","")):rules.call("action",op,args.toString());
            JSONObject view=new JSONObject(value);
            JSONObject request=view.optJSONObject("request");
            if(request!=null){
                persist(view);
                final boolean background=op.equals("sync")||op.equals("wildView");
                if(!background)ui.post(()->log.setText("正在向 X5 确认…"));
                value=rules.call("receive",network.request(request).toString());
            }
            publish(value);
        }catch(TrialClient.SessionExpired expired){
            if(op.startsWith("role"))finishRole(expired.getMessage());
            try{JSONObject model=new JSONObject(rules.call("offline",prefs.getString("save","")));model.put("log",expired.getMessage());publish(model.toString());}
            catch(Exception e){failed(e);}
        }catch(Exception e){failed(e);if(op.startsWith("role")){finishRole(e instanceof java.net.SocketException||e instanceof java.net.UnknownHostException||e instanceof java.net.SocketTimeoutException?"无法连接 X5，请检查网络":e.getMessage()==null?"云端未确认，请重试":e.getMessage());ui.post(()->Toast.makeText(this,"云端未确认",Toast.LENGTH_SHORT).show());}}});
    }
    private void persist(JSONObject view) throws Exception{
        if(view.has("save")&&!prefs.edit().putString("save",view.getString("save")).commit())throw new IOException("本机存储空间不足");
        view.remove("save");
    }
    private void publish(String raw)throws Exception{
        JSONObject model=new JSONObject(raw);persist(model);
        ui.post(()->{if(isDestroyed())return;working=false;render(model);});
    }
    private void failed(Exception e){
        android.util.Log.e("SanguoNative","Game operation",e);
        ui.post(()->{if(isDestroyed())return;working=false;log.setText("操作未确认 · "+e.getMessage());});
    }
    private void render(JSONObject model){
        String next=model.optString("page"),nextKey=model.optString("viewKey",next);
        boolean change=!nextKey.equals(viewKey);
        boolean returning=viewKey.startsWith("officer-")&&nextKey.equals("heroes");
        if(change&&viewKey.equals("heroes"))rosterScroll=scroll.getScrollY();
        viewKey=nextKey;page=next;online=model.optBoolean("online");currentIdentity=model.optJSONObject("identity");
        currentBrief=model.optJSONObject("brief");roleTotals=model.optString("roleTotals");
        if(model.has("cloudPaused"))reconnectAvailable=model.optBoolean("cloudPaused");
        if(online)reconnectAvailable=false;
        tickDelay=model.optInt("delay",850);mode.setText(online?"云端 ▾":reconnectAvailable?"重连 ▾":"本机 ▾");
        JSONObject wallet=model.optJSONObject("wallet");
        if(wallet!=null)for(int i=0;i<balances.length;i++)balances[i].setText(String.valueOf(wallet.optInt(walletKeys[i])));
        String message=model.optString("log");if(!message.isEmpty())log.setText(message);
        String tab=page.startsWith("drill")||page.equals("expeditions")?"heroes":page.equals("replay")?"reports":page.equals("muster")||page.equals("wild")||page.equals("atlas")||page.equals("agreement")||page.equals("corridor")?"map":page.equals("news")?(model.optString("newsScope").equals("town")?"city":"map"):page;
        for(int i=0;i<nav.getChildCount();i++){TextView v=(TextView)nav.getChildAt(i);boolean active=tab.equals(v.getTag());int tint=active?GOLD:MUTED;
            v.setTextColor(tint);v.setSelected(active);v.setCompoundDrawableTintList(android.content.res.ColorStateList.valueOf(tint));}
        JSONArray nodes=model.optJSONArray("nodes");if(nodes==null)return;
        String sig=nodes.toString();if(!change&&sig.equals(lastModel))return;lastModel=sig;
        if(change){lastSound="";items.removeAllViews();signatures.clear();scroll.scrollTo(0,0);switchMusic();}
        for(int i=0;i<nodes.length();i++){
            JSONObject n=nodes.optJSONObject(i);String signature=n.toString();
            if(i<signatures.size()&&signature.equals(signatures.get(i)))continue;
            if(i<signatures.size()&&items.getChildAt(i) instanceof AtlasView&&((AtlasView)items.getChildAt(i)).sameScene(n)){
                ((AtlasView)items.getChildAt(i)).update(n);signatures.set(i,signature);
            }else if(i<signatures.size()&&items.getChildAt(i) instanceof MapViewport&&((MapViewport)items.getChildAt(i)).atlas.sameScene(n)){
                ((MapViewport)items.getChildAt(i)).atlas.update(n);signatures.set(i,signature);
            }else if(i<signatures.size()&&items.getChildAt(i) instanceof CampaignPanel&&n.optString("kind").equals("folio")){
                ((CampaignPanel)items.getChildAt(i)).update(n);signatures.set(i,signature);
            }else{
                View widget=widget(n);if(i<signatures.size()){items.removeViewAt(i);signatures.set(i,signature);}else signatures.add(signature);
                items.addView(widget,i);
            }
            if(n.optString("kind").equals("battle")){
                String cursor=n.optString("cursor");
                boolean entered=!cursor.equals(lastSound);
                lastSound=cursor;
                if(foreground&&entered&&!n.optString("ultimate").isEmpty()&&
                   (!n.optBoolean("playing")||prefs.contains("clip."+n.optString("ultimate"))))cinema.cast(n);
                if(foreground&&n.optBoolean("playing")){
                    ui.removeCallbacks(timer);ui.postDelayed(timer,tickDelay+16);
                }
            }
        }
        while(items.getChildCount()>nodes.length()){items.removeViewAt(nodes.length());signatures.remove(nodes.length());}
        if(returning){final int offset=rosterScroll;scroll.post(()->{if(viewKey.equals("heroes"))scroll.scrollTo(0,offset);});}
    }
    private int dp(float x){return Math.round(x*getResources().getDisplayMetrics().density);}
    private LinearLayout vertical(){LinearLayout v=new LinearLayout(this);v.setOrientation(LinearLayout.VERTICAL);return v;}
    private LinearLayout row(){LinearLayout v=new LinearLayout(this);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
    private LinearLayout.LayoutParams weight(){return new LinearLayout.LayoutParams(0,-2,1);}
    private GradientDrawable bg(int color){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(7));return d;}
    private TextView label(String value,int size,int color){TextView v=new TextView(this);v.setText(value);v.setTextSize(size);v.setTextColor(color);v.setGravity(Gravity.CENTER_VERTICAL);return v;}
    private TextView smallButton(String title,Runnable action){
        Button b=new Button(this);b.setAllCaps(false);b.setTextSize(14);b.setTextColor(CREAM);b.setText(title);hall.ripple(b,CARD,OfficerHall.LINE,5);b.setStateListAnimator(null);
        b.setMinWidth(0);b.setMinimumWidth(0);b.setMinHeight(dp(44));b.setMinimumHeight(dp(44));b.setPadding(dp(5),dp(4),dp(5),dp(4));if(action!=null)b.setOnClickListener(v->action.run());return b;
    }
    TextView action(JSONObject n){
        TextView b=smallButton(n.optString("title"),()->choose(n.optString("op"),n.optJSONArray("args")));
        boolean enabled=n.optBoolean("enabled",true);b.setEnabled(enabled);
        if(n.optBoolean("primary")&&enabled){hall.ripple(b,GOLD,GOLD,5);b.setTextColor(BG);b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);}
        else if(!enabled){hall.ripple(b,OfficerHall.INSET,OfficerHall.LINE,5);b.setTextColor(MUTED);}
        return b;
    }
    private View musterTeam(JSONArray seats,String operation){
        LinearLayout line=row();
        for(int i=0;i<seats.length();i++){
            JSONObject seat=seats.optJSONObject(i);
            String label=seat.optString("label")+"\n"+seat.optString("name");
            TextView anchor=smallButton(label,null);
            boolean enabled=seat.optBoolean("enabled");
            anchor.setEnabled(enabled);
            anchor.setTextColor(enabled?CREAM:MUTED);
            anchor.setOnClickListener(view->{
                PopupMenu menu=new PopupMenu(this,anchor);
                JSONArray entries=seat.optJSONArray("entries");
                for(int j=0;j<entries.length();j++)menu.getMenu().add(0,j,j,entries.optJSONObject(j).optString("title"));
                menu.setOnMenuItemClickListener(item->{
                    int officer=entries.optJSONObject(item.getItemId()).optInt("id");
                    choose(operation,new JSONArray().put(seat.optInt("slot")).put(officer));
                    return true;
                });
                menu.show();
            });
            LinearLayout.LayoutParams lp=weight();lp.setMargins(dp(2),0,dp(2),0);line.addView(anchor,lp);
        }
        return line;
    }
    private View widget(JSONObject n){
        String kind=n.optString("kind"),title=n.optString("title"),detail=n.optString("detail");
        if(kind.equals("folio"))return new CampaignPanel(this,hall,n);
        if(kind.equals("siteIndex")){
            LinearLayout box=vertical();JSONArray sites=n.optJSONArray("sites");
            for(int i=0;i<sites.length();i+=2){
                LinearLayout line=row();box.addView(line);
                for(int j=i;j<i+2;j++){
                    LinearLayout.LayoutParams lp=weight();lp.setMargins(dp(2),dp(2),dp(2),dp(2));
                    if(j>=sites.length()){line.addView(new View(this),lp);continue;}
                    JSONObject site=sites.optJSONObject(j);boolean active=site.optBoolean("active");
                    LinearLayout cell=vertical();hall.pad(cell,9,7,5,7);
                    hall.ripple(cell,active?0xff344347:CARD,active?0xff9b845d:OfficerHall.LINE,5);
                    cell.addView(hall.text(site.optString("title"),15,active?GOLD:CREAM,true));
                    cell.addView(hall.text(site.optString("detail"),12,MUTED,false));cell.setMinimumHeight(dp(48));
                    cell.setFocusable(true);cell.setOnClickListener(v->choose(site.optString("op"),new JSONArray().put(site.optString("id"))));
                    line.addView(cell,lp);
                }
            }
            return box;
        }
        if(kind.equals("recruit"))return hall.recruit(n);
        if(kind.equals("drillTeam"))return hall.drillTeam(n);
        if(kind.equals("roster"))return hall.roster(n);
        if(kind.equals("musterTeam"))return musterTeam(n.optJSONArray("seats"),n.optString("op","musterSeat"));
        if(kind.equals("officer"))return hall.officer(n);
        if(kind.equals("map")||kind.equals("town")||kind.equals("battle")){
            View canvas=kind.equals("map")?new MapViewport(this,hall,n):new AtlasView(this,n,this);
            int height=n.optInt("height");
            if(getResources().getConfiguration().screenHeightDp<700)
                height=Math.min(height,kind.equals("town")?184:kind.equals("map")?210:246);
            canvas.setLayoutParams(new LinearLayout.LayoutParams(-1,dp(height)));return canvas;
        }
        LinearLayout box=vertical();box.setPadding(0,dp(3),0,dp(3));
        if(kind.equals("button"))box.addView(action(n));
        else if(kind.equals("group")||kind.equals("stepper")||kind.equals("choices")||kind.equals("playback")){
            if(kind.equals("playback")){
                int step=n.optInt("step"),total=n.optInt("total");TextView counter=hall.text((n.optBoolean("live")?"交战实况":"战斗回放")+"　"+(step+1)+" / "+total,14,GOLD,true);
                hall.pad(counter,0,4,0,3);box.addView(counter);
                ProgressBar bar=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);bar.setMax(Math.max(1,total-1));bar.setProgress(step);box.addView(bar,-1,dp(7));
            }
            LinearLayout line=row();box.addView(line);
            if(kind.equals("stepper"))line.addView(label(title+"　"+detail,15,CREAM),new LinearLayout.LayoutParams(0,-2,2.6f));
            JSONArray list=n.optJSONArray(kind.equals("playback")?"actions":"buttons");for(int i=0;i<list.length();i++){
                JSONObject spec=list.optJSONObject(i);TextView v=action(spec);
                if(spec.optString("op").equals("armQuick"))v.setContentDescription(title+" "+spec.optString("title"));
                if(kind.equals("choices")&&spec.optJSONArray("args").optString(0).equals(n.optString("active"))){
                    hall.ripple(v,0xff384348,0xffa28a62,5);v.setTextColor(GOLD);v.setSelected(true);
                }
                String edge=spec.optString("edge");
                if(!edge.isEmpty()){
                    boolean advantage=edge.equals("advantage");
                    int tint=advantage?0xffb9e5b7:0xffffc6b1;
                    int border=v.isSelected()?GOLD:advantage?0xff587c62:0xffa76151;
                    hall.ripple(v,advantage?0xff2b4739:0xff52302d,border,5);v.setTextColor(tint);
                }
                LinearLayout.LayoutParams lp=weight();lp.setMargins(dp(2),0,dp(2),0);line.addView(v,lp);
            }
        }else if(kind.equals("section")){TextView t=label(title,19,GOLD);t.setPadding(0,dp(8),0,dp(2));box.addView(t);}
        else{
            LinearLayout card=row();card.setPadding(dp(10),dp(9),dp(10),dp(9));card.setBackground(bg(CARD));box.addView(card);
            String art=n.optString("art");if(!art.isEmpty()){ImageView img=new ImageView(this);img.setImageBitmap(bitmap(art));img.setScaleType(ImageView.ScaleType.CENTER_CROP);card.addView(img,new LinearLayout.LayoutParams(dp(52),dp(58)));}
            LinearLayout texts=vertical();texts.setPadding(art.isEmpty()?0:dp(10),0,0,0);card.addView(texts,weight());
            texts.addView(label(title,16,CREAM));if(!detail.isEmpty())texts.addView(label(detail,14,MUTED));
            if(n.has("op")){card.setFocusable(true);card.setOnClickListener(v->choose(n.optString("op"),n.optJSONArray("args")));}
        }
        return box;
    }
    @Override public Bitmap bitmap(String path){
        Bitmap hit=pictures.get(path);if(hit!=null)return hit;
        String key=path.startsWith("portrait/")?"officer_"+path.substring(9):path.replace('/','_').replace(".webp","");
        int id=getResources().getIdentifier(key.replace('-','_'),"drawable",getPackageName());
        if(id==0)return null;
        Bitmap b=BitmapFactory.decodeResource(getResources(),id);
        if(b!=null)pictures.put(path,b);
        return b;
    }
    private MediaPlayer player(String file,boolean loop){
        try(AssetFileDescriptor fd=getAssets().openFd("audio/"+file+".mp3")){
            MediaPlayer m=new MediaPlayer();m.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());m.setLooping(loop);
            m.setVolume(loop?.25f:.55f,loop?.25f:.55f);m.prepare();m.start();return m;
        }catch(Exception ignored){return null;}
    }
    private void switchMusic(){
        String wanted=audible&&foreground?((page.equals("replay")||page.equals("drillReplay")||page.equals("comparisonReplay")||page.equals("redClip"))?"war-drums":page.equals("map")||page.equals("wild")?"cloud-pass":"jasmine-city"):"";
        if(wanted.equals(scene))return;scene=wanted;if(music!=null){music.release();music=null;}if(!wanted.isEmpty())music=player(wanted,true);
    }
    public void battleSound(JSONObject event){
        if(!audible||!foreground||cinema.isOpen()||prefs.contains("clip."+event.optString("ultimate")))return;
        Integer sample=samples.get(event.optString("sound"));if(sample==null)return;
        boolean left=event.optString("side").equals("ally")!=event.optString("event").equals("hit");
        effects.play(sample,left?.72f:.48f,left?.48f:.72f,1,0,1);
    }
    @Override protected void onResume(){super.onResume();foreground=true;ui.post(timer);switchMusic();}
    @Override protected void onActivityResult(int request,int result,android.content.Intent data){
        super.onActivityResult(request,result,data);
        if(!roleCards.result(request,result,data))cinema.result(request,result,data);
    }
    @Override protected void onPause(){foreground=false;cinema.close();ui.removeCallbacks(timer);switchMusic();effects.autoPause();super.onPause();}
    @Override public void onBackPressed(){if(!page.isEmpty()&&!page.equals("city"))choose("back",new JSONArray());else super.onBackPressed();}
    @Override protected void onDestroy(){worker.post(()->{if(rules!=null)rules.close();});thread.quitSafely();effects.release();pictures.evictAll();super.onDestroy();}
}

