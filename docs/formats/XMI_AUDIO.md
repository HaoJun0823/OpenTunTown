# XMI 音乐与本地 WebAudio（Batch 130）

## 资源证据

同一 CHS 安装的 `XMI/XMI.LSK` 是普通 LSK 偏移表，
第一偏移0x190、99个块，现有LSK/YJ解压器全部可读。
解压块是大端IFF FORM:XDIR/INFO + CAT:XMID /
FORM:XMID/TIMB/EVNT 结构；99个块均恰含一个EVNT。
实际块包含note-on、CC、program、pitch bend、
meta事件，另有一个SysEx。共87460 note-on、
96299个保留通道事件。所有99目录项均解码成功；
部分目录项内容重复，不能理解为99首不同曲目，
也不是99首完整试听。附加m0001.xmi不用于替代
原LSK目录编号。

通用事件格式参考 Miles AIL XMIDI 规格及公开文档：
- https://github.com/Mindwerks/wildmidi/blob/master/docs/formats/XMIFileFormat-AIL.txt
- https://moddingwiki.shikadi.net/wiki/XMI_Format

解析按IFF边界及偶数padding，EVNT延时为连续
低7位字节相加，note-on之后附普通VLQ时长；
120 interval/s。meta长度为VLQ，FF2F00终止。
实际所有块无110..120扩展CC，未知branch/loop
控制器明确拒绝。保留program、note、duration、
CC、bend等，不把SysEx送给硬件；meta仅计数。
投影音符使用开始时的program/volume/expression/
pan/bend和持续踏板事件，动态长音变化仅近似。

## 原调用路径与边界

2CB32比较首零之前的五个音乐ID及当前加载ID，
2CC18未flag的音乐编号DEC ESI再加载LSK块。
2CCE2/2CD5F检查完成、递减重复次数并顺序取下一
项。十word配置源为MAPA及CHNA2A/40/restore，
前五ID后五repeat。原高位0x8000外部/数字音乐
及0x4000特殊分支未迁移，不清除flag伪装XMI。
Web预览对相同ID列表不重启；正repeat按次数播放，
0 repeat采用一次有界预览。2C按明确release请求
停止音乐；原AIL条件、fade及driver内部时序尚未复刻。

20A19读取ID/loop参数，自动扫描6个通道从5往0；
20A7D减一加载原WAV，20AA9转发loop参数。
201E4读取缓冲、ID、通道、loop；2025E释放通道；
2103C从0开始找到第一个matching ID再停止。
Web按请求复用六路AudioBufferSource，原PCM8/16
直接转换为float。循环0=持续、正值=次数，满槽
自动请求不覆盖正在播放样本；指定通道替换。
原AIL内存buffer alias、具体驱动音量/停止细节仍
是preview，不声称完整音频driver闭合。

OriginalGameSession选择性捕获presentation事件，
按当前CHNA history cursor、每次成功field调用和
native battle GF journal cursor增量交付，避免在
事务提交时重复播放。加载至标题的快速原callback
不重放此前的splash音效；使用原标题当前配置。
正常开场真实音乐配置8→28→20→34→35→29→23→30
（含下一项95）→41→2；原开场29个sample-play、
9个sample-release、2个music-release，含实际
[124,20]循环与[3,253,3,1]指定通道请求。

## 浏览器播放范围

`src/player/OriginalAudioPlayer.ts` 使用原始WAV
PCM与自研的程序乐器合成（波形、包络、滤波、合成
鼓声），50ms调度/250ms前瞻，主音量、限幅、六通道
混音、浏览器autoplay授权、静音、暂停。没有SoundFont、
外部音频或网络依赖；音符来自用户本地文件。不等同于
DOS AIL/OPL/MIDI设备音色。未实现外部CD音轨、
动态持续音CC/bend、精确bank/乐器、全战斗声音和
硬件/动画帧同步。用户调快剧情时不拉伸背景音乐节拍。
