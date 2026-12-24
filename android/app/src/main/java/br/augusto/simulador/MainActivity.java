package br.augusto.simulador;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle b) {
        registerPlugin(PortaUsb.class);
        super.onCreate(b);
    }
}
