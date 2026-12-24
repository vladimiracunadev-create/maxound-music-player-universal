import Foundation
import Capacitor
import AVFoundation
import MediaPlayer
import UniformTypeIdentifiers
import UIKit

@objc(MaxoundNativePlugin)
public class MaxoundNativePlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate, AVAudioPlayerDelegate {
    public let identifier = "MaxoundNativePlugin"
    public let jsName = "MaxoundNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name:"importFiles", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"load", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"play", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"seek", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"setVolume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"artwork", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"playablePath", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name:"keepScreenOn", returnType: CAPPluginReturnPromise)
    ]
    private var player: AVAudioPlayer?
    private var screenRequested = false
    private var pickerCall: CAPPluginCall?
    private var timer: Timer?
    private var nowInfo: [String:Any] = [:]
    private var volume: Float = 0.8
    private var resumeAfterInterruption = false
    private var root: URL { FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("MaxoundMedia",isDirectory:true) }

    public override func load() {
        DispatchQueue.main.async {
            self.configureRemote()
            NotificationCenter.default.addObserver(self,selector:#selector(self.screenBackground),name:UIApplication.willResignActiveNotification,object:nil)
            NotificationCenter.default.addObserver(self,selector:#selector(self.screenForeground),name:UIApplication.didBecomeActiveNotification,object:nil)
            self.timer = Timer.scheduledTimer(withTimeInterval:0.5,repeats:true){ [weak self] _ in self?.publish() }
            NotificationCenter.default.addObserver(self,selector:#selector(self.interruption(_:)),name:AVAudioSession.interruptionNotification,object:nil)
        }
    }
    deinit { timer?.invalidate(); NotificationCenter.default.removeObserver(self); DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled=false } }
    @objc private func screenBackground(){ UIApplication.shared.isIdleTimerDisabled=false }
    @objc private func screenForeground(){ UIApplication.shared.isIdleTimerDisabled=screenRequested }
    @objc public func keepScreenOn(_ call: CAPPluginCall){
        DispatchQueue.main.async {
            self.screenRequested=call.getBool("enabled") ?? false
            UIApplication.shared.isIdleTimerDisabled=self.screenRequested && UIApplication.shared.applicationState == .active
            call.resolve(["active":UIApplication.shared.isIdleTimerDisabled])
        }
    }
    @objc public func importFiles(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pickerCall == nil else { call.reject("Ya existe una importación."); return }
            self.pickerCall=call
            let picker=UIDocumentPickerViewController(forOpeningContentTypes:[.audio],asCopy:false)
            picker.allowsMultipleSelection=true;picker.delegate=self
            guard let vc=self.bridge?.viewController else {self.pickerCall=nil;call.reject("Interfaz no disponible.");return}
            vc.present(picker,animated:true)
        }
    }
    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { pickerCall?.resolve(["tracks":[]]);pickerCall=nil }
    public func documentPicker(_ controller: UIDocumentPickerViewController,didPickDocumentsAt urls:[URL]) {
        guard let call=pickerCall else{return};pickerCall=nil
        DispatchQueue.global(qos:.userInitiated).async{
            var result:[[String:Any]]=[];var errors:[String]=[]
            for url in urls{
                let access=url.startAccessingSecurityScopedResource()
                defer { if access {url.stopAccessingSecurityScopedResource()} }
                do{
                    try FileManager.default.createDirectory(at:self.root,withIntermediateDirectories:true)
                    let identifier=UUID().uuidString
                    let output=self.root.appendingPathComponent(identifier).appendingPathExtension(url.pathExtension)
                    try FileManager.default.copyItem(at:url,to:output)
                    let asset=AVURLAsset(url:output)
                    let common=asset.commonMetadata
                    func tag(_ key:AVMetadataKey)->String { AVMetadataItem.metadataItems(from:common,filteredByIdentifier:AVMetadataIdentifier(rawValue:"common/"+key.rawValue)).first?.stringValue ?? "" }
                    let player=try? AVAudioPlayer(contentsOf:output)
                    let title=tag(.commonKeyTitle)
                    result.append(["id":"ios:"+identifier,"uri":output.lastPathComponent,"title":title.isEmpty ? url.deletingPathExtension().lastPathComponent:title,"artist":tag(.commonKeyArtist),"album":tag(.commonKeyAlbumName),"duration":player?.duration ?? 0,"folder":"Archivos","size":(try? output.resourceValues(forKeys:[.fileSizeKey]).fileSize) ?? 0,"modified":Int(Date().timeIntervalSince1970)])
                }catch{errors.append(url.lastPathComponent)}
            }
            call.resolve(["tracks":result,"errors":errors])
        }
    }
    private func localURL(_ name:String)throws->URL{guard !name.isEmpty,!name.contains("/"),!name.contains("\\"),name != ".",name != ".." else {throw NSError(domain:"Maxound",code:1,userInfo:[NSLocalizedDescriptionKey:"Ruta no válida."])};return root.appendingPathComponent(name)}
    @objc public func load(_ call:CAPPluginCall){
        DispatchQueue.main.async{
            do{guard let name=call.getString("uri") else {call.reject("Falta archivo");return}
                self.player?.stop()
                try AVAudioSession.sharedInstance().setCategory(.playback,mode:.default)
                self.player=try AVAudioPlayer(contentsOf:self.localURL(name))
                self.player?.delegate=self;self.player?.volume=self.volume;self.player?.prepareToPlay()
                self.nowInfo=[MPMediaItemPropertyTitle:call.getString("title") ?? "",MPMediaItemPropertyArtist:call.getString("artist") ?? "",MPMediaItemPropertyAlbumTitle:call.getString("album") ?? ""]
                self.publish();call.resolve()
            }catch{call.reject(error.localizedDescription)}
        }
    }
    @objc public func play(_ call:CAPPluginCall){DispatchQueue.main.async{do{try self.begin();call.resolve()}catch{call.reject(error.localizedDescription)}}}
    private func begin()throws{try AVAudioSession.sharedInstance().setActive(true);guard let p=player,p.play() else{throw NSError(domain:"Maxound",code:2,userInfo:[NSLocalizedDescriptionKey:"No se pudo iniciar audio."])};publish()}
    @objc public func pause(_ call:CAPPluginCall){DispatchQueue.main.async{self.resumeAfterInterruption=false;self.player?.pause();self.publish();call.resolve()}}
    @objc public func stop(_ call:CAPPluginCall){DispatchQueue.main.async{self.player?.stop();self.player=nil;MPNowPlayingInfoCenter.default().nowPlayingInfo=nil;try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation);call.resolve()}}
    @objc public func seek(_ call:CAPPluginCall){DispatchQueue.main.async{if let p=self.player{p.currentTime=max(0,min(p.duration,call.getDouble("seconds") ?? 0))};self.publish();call.resolve()}}
    @objc public func setVolume(_ call:CAPPluginCall){DispatchQueue.main.async{self.volume=Float(max(0,min(1,call.getDouble("volume") ?? 0.8)));self.player?.volume=self.volume;call.resolve()}}
    @objc public func playablePath(_ call:CAPPluginCall){
        do{
            let url=try localURL(call.getString("uri") ?? "")
            guard FileManager.default.fileExists(atPath:url.path) else{call.reject("Archivo no disponible.");return}
            call.resolve(["uri":url.absoluteString])
        }catch{call.reject(error.localizedDescription)}
    }
    @objc public func artwork(_ call:CAPPluginCall){do{let asset=AVURLAsset(url:try localURL(call.getString("uri") ?? ""));let art=AVMetadataItem.metadataItems(from:asset.commonMetadata,filteredByIdentifier:.commonIdentifierArtwork).first?.dataValue;if let data=art,data.count<=5*1024*1024{call.resolve(["base64":data.base64EncodedString(),"mime":data.starts(with:[137,80]) ? "image/png":"image/jpeg"])}else{call.resolve()}}catch{call.resolve()}}
    private func publish(){guard let p=player else{return};nowInfo[MPMediaItemPropertyPlaybackDuration]=p.duration;nowInfo[MPNowPlayingInfoPropertyElapsedPlaybackTime]=p.currentTime;nowInfo[MPNowPlayingInfoPropertyPlaybackRate]=p.isPlaying ? 1.0:0.0;MPNowPlayingInfoCenter.default().nowPlayingInfo=nowInfo;notifyListeners("playback",data:["position":p.currentTime,"duration":p.duration,"playing":p.isPlaying])}
    public func audioPlayerDidFinishPlaying(_ player:AVAudioPlayer,successfully flag:Bool){publish();notifyListeners("ended",data:[:],retainUntilConsumed:true)}
    // AVAudioSession may post this off the main thread; the player and timer state are main-thread only.
    @objc private func interruption(_ note:Notification){
        guard let raw=note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,let type=AVAudioSession.InterruptionType(rawValue:raw) else{return}
        let options=AVAudioSession.InterruptionOptions(rawValue:(note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt) ?? 0)
        DispatchQueue.main.async{
            switch type{
            case .began:
                self.resumeAfterInterruption=self.player?.isPlaying ?? false
                self.player?.pause();self.publish()
            case .ended:
                // Resume only what the interruption stopped, and only when the system allows it (e.g. after a call).
                if self.resumeAfterInterruption && options.contains(.shouldResume){try? self.begin()}
                self.resumeAfterInterruption=false
            @unknown default: break
            }
        }
    }
    private func configureRemote(){let center=MPRemoteCommandCenter.shared();center.playCommand.addTarget{[weak self] _ in do{try self?.begin();return .success}catch{return .commandFailed}};center.pauseCommand.addTarget{[weak self] _ in self?.player?.pause();self?.publish();return .success};center.togglePlayPauseCommand.addTarget{[weak self] _ in guard let self=self,let p=self.player else{return .noActionableNowPlayingItem};if p.isPlaying{p.pause();self.publish();return .success};do{try self.begin();return .success}catch{return .commandFailed}};center.nextTrackCommand.addTarget{[weak self] _ in self?.notifyListeners("command",data:["action":"next"],retainUntilConsumed:true);return .success};center.previousTrackCommand.addTarget{[weak self] _ in self?.notifyListeners("command",data:["action":"previous"],retainUntilConsumed:true);return .success};center.changePlaybackPositionCommand.addTarget{[weak self] event in guard let e=event as? MPChangePlaybackPositionCommandEvent,let p=self?.player else{return .commandFailed};p.currentTime=max(0,min(p.duration,e.positionTime));self?.publish();return .success}}
}
