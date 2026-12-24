package br.augusto.simulador;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;
import android.util.Base64;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.hoho.android.usbserial.driver.UsbSerialDriver;
import com.hoho.android.usbserial.driver.UsbSerialPort;
import com.hoho.android.usbserial.driver.UsbSerialProber;
import com.hoho.android.usbserial.util.SerialInputOutputManager;

/** Porta serial de uma placa ligada na USB. Só leva e traz bytes: a gravação é feita em src/gravador.ts. */
@CapacitorPlugin(name = "PortaUsb")
public class PortaUsb extends Plugin implements SerialInputOutputManager.Listener {
    private static final String PERMISSAO = "br.augusto.simulador.USB";
    private UsbSerialPort porta;
    private SerialInputOutputManager leitor;

    private UsbManager usb() { return (UsbManager) getContext().getSystemService(Context.USB_SERVICE); }

    /** Placas ligadas agora que o app sabe usar. */
    @PluginMethod
    public void listar(PluginCall call) {
        JSArray lista = new JSArray();
        for (UsbSerialDriver d : UsbSerialProber.getDefaultProber().findAllDrivers(usb())) {
            UsbDevice u = d.getDevice();
            JSObject o = new JSObject();
            o.put("id", u.getDeviceId());
            o.put("vid", u.getVendorId());
            o.put("pid", u.getProductId());
            String nome = u.getProductName();
            o.put("nome", nome == null ? "" : nome);
            lista.put(o);
        }
        call.resolve(new JSObject().put("placas", lista));
    }

    @PluginMethod
    public void abrir(PluginCall call) {
        int id = call.getInt("id", -1);
        for (UsbSerialDriver d : UsbSerialProber.getDefaultProber().findAllDrivers(usb())) {
            if (d.getDevice().getDeviceId() != id) continue;
            if (usb().hasPermission(d.getDevice())) execute(() -> abrir(call, d));
            else pedir(call, d);
            return;
        }
        call.reject("A placa saiu da USB.");
    }

    private void pedir(PluginCall call, UsbSerialDriver d) {
        Context c = getContext();
        ContextCompat.registerReceiver(c, new BroadcastReceiver() {
            @Override
            public void onReceive(Context x, Intent i) {
                c.unregisterReceiver(this);
                if (usb().hasPermission(d.getDevice())) execute(() -> abrir(call, d));
                else call.reject("O Android não recebeu a permissão para usar a placa.");
            }
        }, new IntentFilter(PERMISSAO), ContextCompat.RECEIVER_NOT_EXPORTED);
        // O sistema devolve o resultado dentro do próprio Intent, então ele precisa ser mutável; o pacote fixo impede outro app de recebê-lo.
        int modo = android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        usb().requestPermission(d.getDevice(), PendingIntent.getBroadcast(c, 0, new Intent(PERMISSAO).setPackage(c.getPackageName()), modo));
    }

    private synchronized void abrir(PluginCall call, UsbSerialDriver d) {
        fechar();
        try {
            UsbDeviceConnection con = usb().openDevice(d.getDevice());
            if (con == null) { call.reject("Não consegui abrir a placa. Desligue e ligue o cabo."); return; }
            porta = d.getPorts().get(0);
            porta.open(con);
            porta.setParameters(call.getInt("baud", 9600), 8, UsbSerialPort.STOPBITS_1, UsbSerialPort.PARITY_NONE);
            leitor = new SerialInputOutputManager(porta, this);
            leitor.start();
            call.resolve();
        } catch (Exception e) { fechar(); call.reject(texto(e)); }
    }

    @PluginMethod
    public void velocidade(PluginCall call) {
        fazer(call, () -> porta.setParameters(call.getInt("baud", 9600), 8, UsbSerialPort.STOPBITS_1, UsbSerialPort.PARITY_NONE));
    }

    /** DTR e RTS juntos ou, para o ESP32, um de cada vez. */
    @PluginMethod
    public void sinais(PluginCall call) {
        fazer(call, () -> {
            Boolean dtr = call.getBoolean("dtr"), rts = call.getBoolean("rts");
            if (dtr != null) porta.setDTR(dtr);
            if (rts != null) porta.setRTS(rts);
        });
    }

    @PluginMethod
    public void escrever(PluginCall call) {
        fazer(call, () -> porta.write(Base64.decode(call.getString("dados", ""), Base64.DEFAULT), 2000));
    }

    @PluginMethod
    public void fechar(PluginCall call) { execute(() -> { fechar(); call.resolve(); }); }

    @Override
    public void onNewData(byte[] b) { notifyListeners("dados", new JSObject().put("dados", Base64.encodeToString(b, Base64.NO_WRAP))); }

    @Override
    public void onRunError(Exception e) { notifyListeners("caiu", new JSObject().put("motivo", texto(e))); }

    @Override
    protected void handleOnDestroy() { fechar(); }

    private interface Acao { void ja() throws Exception; }

    private void fazer(PluginCall call, Acao a) {
        execute(() -> {
            synchronized (this) {
                if (porta == null) { call.reject("A placa não está aberta."); return; }
                try { a.ja(); call.resolve(); }
                catch (UnsupportedOperationException e) { call.resolve(); } // conversor sem esse sinal
                catch (Exception e) { call.reject(texto(e)); }
            }
        });
    }

    private synchronized void fechar() {
        if (leitor != null) { leitor.setListener(null); leitor.stop(); leitor = null; }
        if (porta != null) { try { porta.close(); } catch (Exception e) { /* já saiu da USB */ } porta = null; }
    }

    private static String texto(Exception e) { return e.getMessage() == null ? e.toString() : e.getMessage(); }
}
