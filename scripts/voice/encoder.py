"""Intermediate Whisper Tiny encoder for short inputs. OpenAI Whisper, MIT."""
import hashlib, pathlib, urllib.request, time, math
import numpy as np
import torch, onnxruntime as ort
from torch import nn
from torch.nn import functional as F
from onnxruntime.quantization import quantize_dynamic, QuantType
out=pathlib.Path("assets/voice")
out.mkdir(exist_ok=True,parents=True)
def get(url, file, sha=None):
    for i in range(3):
        try:
            urllib.request.urlretrieve(url,file)
            if sha and hashlib.sha256(pathlib.Path(file).read_bytes()).hexdigest()!=sha:
                raise RuntimeError("checksum mismatch")
            return
        except Exception:
            if i==2: raise
            time.sleep(2**i)
sha="65147644a518d12f04e32d6f3b26facc3f8dd46e5390956a9424a650c0ce22b9"
get(f"https://openaipublic.azureedge.net/main/whisper/models/{sha}/tiny.pt","/tmp/tiny.pt",sha)
base="https://raw.githubusercontent.com/openai/whisper/v20250625/"
get(base+"whisper/assets/mel_filters.npz","/tmp/mel.npz")
get(base+"LICENSE",out/"whisper-LICENSE.txt")
state=torch.load("/tmp/tiny.pt",map_location="cpu",weights_only=True)["model_state_dict"]
def layer(key,layer):
    layer.load_state_dict({k[len(key)+1:]:v.float() for k,v in state.items() if k.startswith(key+".")})
    return layer
class Block(nn.Module):
    def __init__(self,i):
        super().__init__()
        base=f"encoder.blocks.{i}."
        self.ln=layer(base+"attn_ln",nn.LayerNorm(384))
        self.q=layer(base+"attn.query",nn.Linear(384,384))
        self.k=layer(base+"attn.key",nn.Linear(384,384,bias=False))
        self.v=layer(base+"attn.value",nn.Linear(384,384))
        self.proj=layer(base+"attn.out",nn.Linear(384,384))
        self.mln=layer(base+"mlp_ln",nn.LayerNorm(384))
        self.a=layer(base+"mlp.0",nn.Linear(384,1536))
        self.b=layer(base+"mlp.2",nn.Linear(1536,384))
    def forward(self,x):
        y=self.ln(x)
        q,k,v=[op(y).reshape(1,-1,6,64).transpose(1,2) for op in (self.q,self.k,self.v)]
        attn=torch.softmax((q @ k.transpose(-2,-1))*.125,dim=-1) @ v
        x=x+self.proj(attn.transpose(1,2).reshape(1,-1,384))
        return x+self.b(F.gelu(self.a(self.mln(x))))
class Features(nn.Module):
    def __init__(self):
        super().__init__()
        f=torch.fft.rfft(torch.eye(400)).T*torch.hann_window(400)
        self.register_buffer("fft",torch.cat([f.real,f.imag])[:,None,:].contiguous())
        self.register_buffer("mel",torch.from_numpy(np.load('/tmp/mel.npz')['mel_80'])[:,:,None])
        self.conv1=layer("encoder.conv1",nn.Conv1d(80,384,3,padding=1))
        self.conv2=layer("encoder.conv2",nn.Conv1d(384,384,3,padding=1,stride=2))
        self.blocks=nn.ModuleList([Block(i) for i in range(3)])
        self.register_buffer('pos',state["encoder.positional_embedding"].float())
    def forward(self,x):
        # DFT as convolution so ONNX Runtime Web needs no FFT extension.
        z=F.conv1d(F.pad(x,(200,200),mode='reflect'),self.fft,stride=160)[:,:,:-1]
        spec=F.conv1d(z[:,:201]**2+z[:,201:]**2,self.mel)
        log=torch.log(torch.clamp(spec,min=1e-10))/math.log(10)
        x=(torch.maximum(log,log.max()-8)+4)/4
        x=F.gelu(self.conv2(F.gelu(self.conv1(x)))).transpose(1,2)
        x=x+self.pos[:x.shape[1]]
        for b in self.blocks:x=b(x)
        return x
m=Features().eval()
torch.onnx.export(m,torch.randn(1,1,16000),"/tmp/features.onnx",input_names=["pcm"],output_names=["features"],
                  dynamic_axes={"pcm":{2:"samples"},"features":{1:"frames"}},opset_version=17,dynamo=False)
target=str(out/"features.onnx")
quantize_dynamic("/tmp/features.onnx",target,weight_type=QuantType.QInt8,op_types_to_quantize=['MatMul'])
s=ort.InferenceSession(target,providers=['CPUExecutionProvider'])
for n in [11200,36960,111000]:
    x=torch.randn(1,1,n)*.1
    a=m(x).detach().numpy()
    b=s.run(None,{'pcm':x.numpy()})[0]
    agreement=(a*b).sum()/np.linalg.norm(a)/np.linalg.norm(b)
    print("export",n,b.shape,agreement)
    assert agreement>.97 and b.shape[2]==384
