// Ten 128-sample blocks per message, channel 0 only. No microphone monitoring.
class SpeechInput extends AudioWorkletProcessor {
  constructor(){
    super();
    this.block=new Float32Array(1280);
    this.used=0;
    this.port.onmessage=()=>{this.port.postMessage(this.block.slice(0,this.used));this.port.postMessage(null);};
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(channel){
      if(this.used+channel.length>this.block.length){
        this.port.postMessage(this.block.slice(0,this.used));this.used=0;
      }
      this.block.set(channel,this.used);
      this.used+=channel.length;
    }
    return true;
  }
}
registerProcessor('tiktalk-input',SpeechInput);
