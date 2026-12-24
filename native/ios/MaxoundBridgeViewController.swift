import Capacitor
class MaxoundBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MaxoundNativePlugin())
    }
}
