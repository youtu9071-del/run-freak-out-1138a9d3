package app.lovable.fd72eacd87214e81ae35b88b0d9f1a11;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FreakGpsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
