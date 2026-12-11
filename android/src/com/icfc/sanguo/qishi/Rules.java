package com.icfc.sanguo.qishi;

import java.io.Closeable;
import java.io.IOException;
import java.io.Reader;
import org.mozilla.javascript.Context;
import org.mozilla.javascript.Function;
import org.mozilla.javascript.Scriptable;
import org.mozilla.javascript.ScriptableObject;

/** Executes the same battle and economy rules as the web game, using only packaged code. */
public final class Rules implements Closeable {
    private final Context cx;
    private final Scriptable scope;
    private final Scriptable api;

    public Rules(Reader prelude, Reader rules) throws IOException {
        cx = Context.enter();
        try {
            cx.setOptimizationLevel(-1);
            cx.setLanguageVersion(Context.VERSION_ES6);
            scope = cx.initSafeStandardObjects();
            cx.evaluateReader(scope, prelude, "platform", 1, null);
            cx.evaluateReader(scope, rules, "game", 1, null);
            api = (Scriptable) ScriptableObject.getProperty(scope, "NativeGame");
        } catch (RuntimeException | IOException e) {
            Context.exit();
            throw e;
        }
    }

    public String call(String name, Object... args) {
        Function fn = (Function) ScriptableObject.getProperty(api, name);
        return Context.toString(fn.call(cx, scope, api, args));
    }

    @Override public void close() { Context.exit(); }
}

